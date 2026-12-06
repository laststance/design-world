import { holdFigures } from '../shared/hold-figures.ts'

/** How long the clock waits between two small steps of the bar, in milliseconds. */
const TICK_MS = 300

/** The share of the work the bar already shows when the wait begins: a bar that starts part-filled looks started. */
export const START_SHARE = 33

/** The share the creeping bar comes near and never reaches by itself: only the end of the work fills the bar. */
const CEILING_SHARE = 96

/** How many ticks it takes the bar to cover about two thirds of the way from its start to its ceiling. */
const EASE_TICKS = 47

/** The tick at which the made-up job ends by itself: a little over half a minute of creeping. */
export const FINISH_TICK = 120

/** The three things the wait can be doing. */
export type WaitPhase = 'creeping' | 'done' | 'failed'

/** Where the wait is, and whether the bar keeps creeping. */
interface WaitState {
  /** How many small steps the bar has taken. */
  readonly tick: number
  /** Whether the job is creeping on, done or failed. */
  readonly phase: WaitPhase
  /** Whether the clock runs; a paused wait stands where it is. */
  readonly isPlaying: boolean
  /** Whether the reader's system asked for less motion, which starts the wait paused. */
  readonly isReducedMotion: boolean
}

/** What can happen to the wait. */
type WaitAction =
  /** The next small step is due. */
  | { readonly type: 'tick' }
  /** The reader pressed Pause or Play. */
  | { readonly type: 'toggle' }
  /** The reader ended the job at once. */
  | { readonly type: 'finish' }
  /** The reader made the job fail. */
  | { readonly type: 'fail' }
  /** The reader pressed Restart or Try again. */
  | { readonly type: 'restart' }
  /** The system's motion setting is now `isOn`. */
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/**
 * Gives the state the wait starts in: creeping from its first third, or, for a reader who asked for less motion, paused
 * there until they press Play.
 *
 * The setup wait specimen calls it once, when it first renders.
 *
 * @param isReducedMotion - Whether the reader's system asked for less motion.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialWaitState(true) // => { tick: 0, phase: 'creeping', isPlaying: false, isReducedMotion: true }
 * ```
 */
export function initialWaitState(isReducedMotion: boolean): WaitState {
  return {
    tick: 0,
    phase: 'creeping',
    isPlaying: !isReducedMotion,
    isReducedMotion,
  }
}

/**
 * Says how long until the next small step, counted from the moment the state was drawn.
 *
 * The setup wait specimen hands it to the clock that ticks the bar.
 *
 * @param state - The wait's state.
 * @returns The delay in milliseconds, or `null` while the wait is paused, done or failed.
 *
 * @example
 * ```ts
 * delayOf({ tick: 0, phase: 'creeping', isPlaying: true, isReducedMotion: false }) // => 300
 * ```
 */
export function delayOf(state: WaitState): number | null {
  return state.phase === 'creeping' && state.isPlaying ? TICK_MS : null
}

/**
 * Moves the wait on. A tick takes one small step, and the step at {@link FINISH_TICK} ends the job; Pause, Finish,
 * Fail and Restart change the phase; the system's setting only matters when it changes.
 *
 * The setup wait specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * waitReducer(initialWaitState(false), { type: 'tick' }).tick // => 1
 * ```
 */
export function waitReducer(state: WaitState, action: WaitAction): WaitState {
  // Each action is one kind of change
  switch (action.type) {
    case 'tick': {
      const tick = state.tick + 1
      // The last step ends the job
      return tick >= FINISH_TICK
        ? { ...state, tick, phase: 'done', isPlaying: false }
        : { ...state, tick }
    }
    case 'toggle':
      // Only a wait that is still creeping can be paused or played
      return state.phase === 'creeping'
        ? { ...state, isPlaying: !state.isPlaying }
        : state
    case 'finish':
      return state.phase === 'creeping'
        ? { ...state, phase: 'done', isPlaying: false }
        : state
    case 'fail':
      return state.phase === 'creeping'
        ? { ...state, phase: 'failed', isPlaying: false }
        : state
    case 'restart':
      return { ...state, tick: 0, phase: 'creeping', isPlaying: true }
    case 'reduced-motion':
      // A setting that already holds changes nothing
      if (action.isOn === state.isReducedMotion) {
        return state
      }
      return initialWaitState(action.isOn)
  }
}

/**
 * Gives the share of the work the bar shows: a curve that starts at a third and rises in small even steps, quickly at
 * first and ever more slowly, and never stands still. A finished job fills the bar; a failed one keeps the share it
 * had.
 *
 * @param state - The wait's state.
 * @returns The share from 0 to 100, to one decimal place.
 *
 * @example
 * ```ts
 * shareOf(initialWaitState(false)) // => 33
 * ```
 */
export function shareOf(state: WaitState): number {
  // The end of the work fills the bar
  if (state.phase === 'done') {
    return 100
  }
  const share =
    START_SHARE +
    (CEILING_SHARE - START_SHARE) * (1 - Math.exp(-state.tick / EASE_TICKS))
  return Math.round(share * 10) / 10
}

/**
 * Gives the share a screen reader is told: whole tens, so that the live region speaks once for every ten percent.
 *
 * @param share - The share the bar shows.
 * @returns The share rounded down to a multiple of ten.
 *
 * @example
 * ```ts
 * announcedShareOf(47.6) // => 40
 * ```
 */
export function announcedShareOf(share: number): number {
  return Math.floor(share / 10) * 10
}

/** What the wait says in a phase. */
interface WaitWords {
  /** The sentence above the bar, without the job's name, which the page sets in bold. */
  readonly lead: string
}

/** What the wait says in each phase. */
export const WAIT_WORDS: Readonly<Record<WaitPhase, WaitWords>> = {
  creeping: { lead: 'Saving setup of' },
  done: { lead: 'Saved setup of' },
  failed: { lead: 'Could not save setup of' },
}

/**
 * Says what the live region holds: the share in whole tens while the bar creeps, and a sentence at the end.
 *
 * @param state - The wait's state.
 * @returns The sentence for a screen reader, with a no-break space between the share and its unit ({@link holdFigures}).
 *
 * @example
 * ```ts
 * statusOf(initialWaitState(false)) // => 'Saving setup, 30\u00a0percent.'
 * ```
 */
export function statusOf(state: WaitState): string {
  // The end is said once
  if (state.phase === 'done') {
    return 'Setup saved.'
  }
  // A failure says what to do next
  if (state.phase === 'failed') {
    return 'Setup could not be saved. Try again.'
  }
  return holdFigures(
    `Saving setup, ${String(announcedShareOf(shareOf(state)))} percent.`,
  )
}
