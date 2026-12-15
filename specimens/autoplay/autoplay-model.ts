/**
 * The rules of a clip that tries to start by itself, with no DOM in them: what the browser's autoplay policy lets a page
 * start (a muted clip, and never one with sound before a press), what a reader who asked for less motion gets, what the
 * Pause, Play and Sound controls do, and which of the four named states the clip is in. The specimen's component draws
 * what these functions return.
 */

/** What the page asks the browser to start when it loads. */
export type Attempt = 'muted' | 'with-sound'

/** One of the four named states of the clip. */
export type ClipPhase = 'playing' | 'paused' | 'blocked' | 'held'

/** The name of each state, as the page shows it. */
export const PHASE_NAMES: Readonly<Record<ClipPhase, string>> = {
  playing: 'Playing',
  paused: 'Paused',
  blocked: 'Blocked',
  held: 'Held',
}

/**
 * Words the poster frame, the line over a clip that is not moving.
 *
 * The clip draws it over its foot, and the state key's samples draw the same words over theirs. A clip whose `play()` the
 * browser refused says nothing over itself: it keeps its poster frame and its Play button and shows the reader no error
 * message (the entry's check 5, #993); the specimen's readout under the controls says what `play()` returned.
 *
 * @param phase - The state of the clip.
 * @returns The words; none while the clip plays, and none once sound was refused.
 *
 * @example
 * ```ts
 * posterOf('paused') // => 'Paused.'
 * posterOf('blocked') // => ''
 * ```
 */
export function posterOf(phase: ClipPhase): string {
  // A state that the reader chose says why the clip does not move; a refusal and a playing clip say nothing
  switch (phase) {
    case 'paused':
      return 'Paused.'
    case 'held':
      return 'Waiting: reduced motion is on.'
    case 'blocked':
    case 'playing':
      return ''
  }
}

/** Everything the clip's rules know. */
interface ClipState {
  /** What the page asked for when it loaded. */
  readonly attempt: Attempt
  /** The state the clip is in. */
  readonly phase: ClipPhase
  /** Whether sound is on: only a press can turn it on. */
  readonly isSoundOn: boolean
  /** The sentence that says what just happened and why. */
  readonly message: string
}

/** What can happen to the clip. */
type ClipAction =
  | {
      readonly type: 'load'
      readonly attempt: Attempt
      readonly isReduced: boolean
    }
  | { readonly type: 'pause' }
  | { readonly type: 'play' }
  | { readonly type: 'sound' }

/**
 * Builds the state a page load leaves: what the autoplay policy lets the request start, and whether the reader asked for
 * less motion. A muted request is granted; a request with sound is refused, because sound waits for the reader to click,
 * tap or press a key first; and a reader who asked for less motion is given a clip that waits.
 *
 * The reducer calls it when the page loads and when a different request is chosen.
 *
 * @param attempt - What the page asks for.
 * @param isReduced - Whether the reader's system asks for less motion.
 * @returns The state after the load.
 *
 * @example
 * ```ts
 * loadState('muted', false).phase // => 'playing'
 * ```
 */
export function loadState(attempt: Attempt, isReduced: boolean): ClipState {
  // A reader who asked for less motion is not given a loop that starts by itself
  if (isReduced) {
    return {
      attempt,
      phase: 'held',
      isSoundOn: false,
      message:
        'Reduced motion is on, so the loop waits. Press Play to start it.',
    }
  }
  // The policy refuses sound that nobody asked for, and the clip waits for a press
  if (attempt === 'with-sound') {
    return {
      attempt,
      phase: 'blocked',
      isSoundOn: false,
      message:
        'The browser refused: sound needs a click, tap or key press first. The play() promise was rejected.',
    }
  }
  return {
    attempt,
    phase: 'playing',
    isSoundOn: false,
    message:
      'Muted autoplay is allowed, so the loop started by itself with the sound off.',
  }
}

/**
 * Builds the state the page starts in: a muted request from a reader who asked for no change.
 *
 * The specimen's reducer starts from it, with the reader's own motion setting.
 *
 * @param isReduced - Whether the reader's system asks for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialClipState(false).phase // => 'playing'
 * ```
 */
export function initialClipState(isReduced: boolean): ClipState {
  return loadState('muted', isReduced)
}

/**
 * The reducer of the clip: a page load, Pause, Play and the Sound switch. A press is the gesture the policy was waiting
 * for, so Play and Sound may start what the load could not.
 *
 * The specimen's component hands it to `useReducer`.
 *
 * @param state - The state before the press.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * clipReducer(initialClipState(false), { type: 'pause' }).phase // => 'paused'
 * ```
 */
export function clipReducer(state: ClipState, action: ClipAction): ClipState {
  // Each event moves the clip one step
  switch (action.type) {
    case 'load':
      return loadState(action.attempt, action.isReduced)
    // Pause is the control the guideline asks for on anything that moves by itself
    case 'pause':
      return {
        ...state,
        phase: 'paused',
        message:
          'Paused. Anything that moves for more than five seconds needs a way to stop it.',
      }
    // Play is a press, which grants the sound the load asked for
    case 'play': {
      const isAsked = state.attempt === 'with-sound'
      return {
        ...state,
        phase: 'playing',
        isSoundOn: state.isSoundOn || isAsked,
        message: isAsked
          ? 'A press is the gesture the browser was waiting for, so the sound is allowed now.'
          : 'Playing, with the sound off.',
      }
    }
    // The Sound switch turns sound on or off, and a press on it also starts a clip that the policy had blocked
    case 'sound': {
      const isSoundOn = !state.isSoundOn
      return {
        ...state,
        phase: isSoundOn && state.phase === 'blocked' ? 'playing' : state.phase,
        isSoundOn,
        message: isSoundOn
          ? 'Sound is on. The press was the gesture the policy needed.'
          : 'Sound is off.',
      }
    }
  }
}

/**
 * Says what the `play()` call returned for the page's request, as the readout under the clip writes it.
 *
 * @param state - The state.
 * @returns `rejected (NotAllowedError)` while the request with sound is blocked, `not called` while the clip is held for
 * reduced motion, else `resolved`.
 *
 * @example
 * ```ts
 * playPromiseOf(loadState('with-sound', false)) // => 'rejected (NotAllowedError)'
 * ```
 */
export function playPromiseOf(state: ClipState): string {
  // A blocked request got a refusal from the browser
  if (state.phase === 'blocked') {
    return 'rejected (NotAllowedError)'
  }
  // A held clip never asked the browser to play
  if (state.phase === 'held') {
    return 'not called'
  }
  return 'resolved'
}
