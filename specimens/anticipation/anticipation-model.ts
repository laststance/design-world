/**
 * The rules of the anticipation specimen, with no DOM in them: the phases the two icons pass through, what each press does
 * to them, the sentence that says so, and the keyframes of the two moves.
 */

/** How long a move takes, for the icon with a wind-up and the icon without one. */
export const MOVE_DURATION_MS = 900

/** How far the icon leans back before it travels, in pixels. */
const WIND_UP_PX = 14

/**
 * The place the icon rests at the end of the track, written in the track's own width (`cqw`, the track being a size
 * container): the track's width, less the icon's 40 px and its two margins of 18 px. No width is measured in script.
 */
const END_PLACE = 'calc(100cqw - 76px)'

/** The place the icon reaches at 82 % of the move: 6 px past where it rests, so that it settles back into place. */
const OVERSHOOT_PLACE = 'calc(100cqw - 70px)'

/**
 * The keyframes of the icon with a wind-up: at the start, leaning back by 14 px at 20 %, then to just past
 * the end at 82 %, then settling at the end. Each keyframe's easing is the one that carries it to the next.
 */
export const WITH_WIND_UP_KEYFRAMES: readonly Keyframe[] = [
  { translate: '0px', offset: 0, easing: 'ease-in-out' },
  { translate: `-${String(WIND_UP_PX)}px`, offset: 0.2, easing: 'ease-out' },
  { translate: OVERSHOOT_PLACE, offset: 0.82, easing: 'ease-in-out' },
  { translate: END_PLACE, offset: 1 },
]

/** The keyframes of the icon with no wind-up: the same travel, the same overshoot and the same ending, without the lean. */
export const PLAIN_KEYFRAMES: readonly Keyframe[] = [
  { translate: '0px', offset: 0, easing: 'ease-out' },
  { translate: OVERSHOOT_PLACE, offset: 0.82, easing: 'ease-in-out' },
  { translate: END_PLACE, offset: 1 },
]

/** Where the two icons are: at rest at the start, on their way, or at the end. */
export type Phase = 'rest' | 'playing' | 'end'

/** The name of each phase, in words, as the status panel and the state key say it. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  rest: 'At rest',
  playing: 'Playing',
  end: 'At the end',
}

/** Everything the specimen remembers between two renders. */
interface WindUpState {
  /** Where the icons are. */
  readonly phase: Phase
  /** How many times Go was pressed. */
  readonly goCount: number
  /** How many times At rest was pressed. */
  readonly restCount: number
  /** What the last press did, for the live region: it differs after every press. */
  readonly message: string
}

/** What can happen to the specimen. */
export type WindUpAction =
  /** Go was pressed; the reader's system does, or does not, ask for less motion. */
  | { readonly type: 'go'; readonly isMotionReduced: boolean }
  /** At rest was pressed. */
  | { readonly type: 'rest' }
  /** The run that Go started has ended on its own. */
  | { readonly type: 'arrived' }

/**
 * Says how many times a button was pressed, in words.
 *
 * @param count - The number of presses, at least 1.
 * @returns `once` for one press, `3 times` for three.
 *
 * @example
 * ```ts
 * timesOf(3) // => '3 times'
 * ```
 */
function timesOf(count: number): string {
  return count === 1 ? 'once' : `${String(count)} times`
}

/**
 * Makes the specimen's state before anything is pressed: the icons are at the start.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * const state = initialWindUpState() // => { phase: 'rest', goCount: 0, ... }
 * ```
 */
export function initialWindUpState(): WindUpState {
  return {
    phase: 'rest',
    goCount: 0,
    restCount: 0,
    message: 'Nothing pressed yet: both icons are at the start.',
  }
}

/**
 * Moves the specimen on by one action. Go always starts a run, whether the icons were at rest, on their way or at the
 * end, and says how many runs it has played, so that its sentence is new after every press; with less motion asked for it
 * puts the icons at the end at once. At rest puts them back at the start, and counts its own presses for the same reason.
 *
 * The specimen's component calls it through `useReducer`.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * windUpReducer(initialWindUpState(), { type: 'go', isMotionReduced: false }).phase // => 'playing'
 * ```
 */
export function windUpReducer(
  state: WindUpState,
  action: WindUpAction,
): WindUpState {
  // Each action has one case, and the compiler checks that none is left out
  switch (action.type) {
    // Go starts a run from the start, however far the last one got
    case 'go': {
      const goCount = state.goCount + 1
      // With less motion asked for the icons are at the end at once
      if (action.isMotionReduced) {
        return {
          ...state,
          phase: 'end',
          goCount,
          message: `Go: moved to the end ${timesOf(goCount)}. Reduced motion is on, so both icons went to the end at once, with no wind-up and no travel.`,
        }
      }
      return {
        ...state,
        phase: 'playing',
        goCount,
        message: `Go: played ${timesOf(goCount)}. The icon with a wind-up leaned back first, then both travelled and settled.`,
      }
    }
    // At rest cancels a run and puts both icons back
    case 'rest': {
      const restCount = state.restCount + 1
      return {
        ...state,
        phase: 'rest',
        restCount,
        message: `At rest: both icons are back at the start. Pressed ${timesOf(restCount)}.`,
      }
    }
    // A run that ended by itself leaves the icons at the end; one that was replaced or cancelled never gets here
    case 'arrived':
      return state.phase === 'playing' ? { ...state, phase: 'end' } : state
  }
}

/**
 * Tells where the icons stand when no animation is on them: at the start only while at rest, at the end otherwise (a run
 * that is going leaves them there when it ends).
 *
 * @param phase - The phase.
 * @returns `start` or `end`.
 *
 * @example
 * ```ts
 * placeOf('playing') // => 'end'
 * ```
 */
export function placeOf(phase: Phase): 'start' | 'end' {
  return phase === 'rest' ? 'start' : 'end'
}
