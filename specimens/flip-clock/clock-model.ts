/** The time the timer starts at, and goes back to on Reset: three minutes, in seconds. */
export const START_SECONDS = 180

/** The most the timer can hold: 99 minutes and 59 seconds, which four cards can show. */
export const MAX_SECONDS = 5999

/** How much "+1 minute" adds, in seconds. */
const MINUTE_SECONDS = 60

/** Where the timer stands. */
type ClockStatus = 'stopped' | 'running' | 'paused' | 'finished'

/** Everything the timer is: the seconds left, where it stands, and the sentence the live region says. */
export interface ClockState {
  /** The seconds left, from 0 to {@link MAX_SECONDS}. */
  readonly remaining: number
  /** Where the timer stands. */
  readonly status: ClockStatus
  /** The sentence for the live region: what the last press did. Empty until the reader presses something. */
  readonly message: string
}

/** What can happen to the timer. */
type ClockAction =
  | { readonly type: 'start' }
  | { readonly type: 'pause' }
  | { readonly type: 'reset' }
  | { readonly type: 'tick' }
  | { readonly type: 'add-minute' }

/**
 * Says a number of seconds as a person would say it aloud, which the live region and the timer's hidden text use
 * instead of the four digits of the cards.
 *
 * @param seconds - The seconds, from 0 to {@link MAX_SECONDS}.
 * @returns The words, such as `2 minutes 41 seconds`, `1 minute` or `0 seconds`.
 *
 * @example
 * ```ts
 * spokenTime(161) // => '2 minutes 41 seconds'
 * spokenTime(60) // => '1 minute'
 * ```
 */
export function spokenTime(seconds: number): string {
  const minutes = Math.floor(seconds / MINUTE_SECONDS)
  const rest = seconds % MINUTE_SECONDS
  const parts = [
    minutes > 0
      ? `${String(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`
      : '',
    rest > 0 || minutes === 0
      ? `${String(rest)} ${rest === 1 ? 'second' : 'seconds'}`
      : '',
  ]
  return parts.filter((part) => part !== '').join(' ')
}

/**
 * Splits a time into the four digits the cards show: two for the minutes and two for the seconds.
 *
 * @param seconds - The seconds, from 0 to {@link MAX_SECONDS}.
 * @returns The digits, as one character each.
 *
 * @example
 * ```ts
 * digitsOf(161) // => ['0', '2', '4', '1']
 * ```
 */
export function digitsOf(seconds: number): readonly string[] {
  const minutes = Math.floor(seconds / MINUTE_SECONDS)
  const rest = seconds % MINUTE_SECONDS
  return [
    ...`${String(minutes).padStart(2, '0')}${String(rest).padStart(2, '0')}`,
  ]
}

/**
 * Gives the timer as it is when the page opens: three minutes, stopped, and nothing said. The page never starts from
 * the clock of the machine, so that its still and its accessibility tree are the same at every opening.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialClockState() // => { remaining: 180, status: 'stopped', message: '' }
 * ```
 */
export function initialClockState(): ClockState {
  return { remaining: START_SECONDS, status: 'stopped', message: '' }
}

/**
 * Moves the timer by one action. The page's reducer is this function.
 *
 * - Start runs a timer that has time left; a finished or a running timer ignores it.
 * - Pause stops a running timer where it is and says where.
 * - Reset goes back to three minutes, stopped.
 * - A tick takes one second off a running timer, and ends it at zero.
 * - "+1 minute" adds a minute (up to {@link MAX_SECONDS}); on a finished timer it makes the timer ready to start again.
 *
 * @param state - The timer now.
 * @param action - What happened.
 * @returns The timer after it. The same object when the action changes nothing.
 *
 * @example
 * ```ts
 * clockReducer(initialClockState(), { type: 'start' }).status // => 'running'
 * ```
 */
export function clockReducer(
  state: ClockState,
  action: ClockAction,
): ClockState {
  // One case for each action; the compiler fails the build where a case is missing
  switch (action.type) {
    case 'start': {
      // Only a stopped or a paused timer with time left starts
      if (state.status === 'running' || state.remaining === 0) {
        return state
      }
      return { ...state, status: 'running', message: 'Timer started.' }
    }
    case 'pause': {
      // Only a running timer has anything to pause
      if (state.status !== 'running') {
        return state
      }
      return {
        ...state,
        status: 'paused',
        message: `Paused at ${spokenTime(state.remaining)}.`,
      }
    }
    case 'reset': {
      return {
        remaining: START_SECONDS,
        status: 'stopped',
        message: `Timer reset to ${spokenTime(START_SECONDS)}.`,
      }
    }
    case 'tick': {
      // A tick that arrives after the timer was paused or stopped changes nothing
      if (state.status !== 'running') {
        return state
      }
      const remaining = state.remaining - 1
      // The last second ends the timer, and says so once
      if (remaining <= 0) {
        return { remaining: 0, status: 'finished', message: 'Time is up.' }
      }
      return { ...state, remaining }
    }
    case 'add-minute': {
      const remaining = Math.min(MAX_SECONDS, state.remaining + MINUTE_SECONDS)
      return {
        remaining,
        // A finished timer that gets time is ready to start again; any other keeps running or waiting as it was
        status: state.status === 'finished' ? 'stopped' : state.status,
        message: `One minute added: ${spokenTime(remaining)}.`,
      }
    }
  }
}
