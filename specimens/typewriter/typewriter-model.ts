/**
 * The typewriter's data and its rules: which line is being typed and how much of it shows, when the next character is
 * due, how the caret behaves, and what the page says out loud after each press. Pure TypeScript with no DOM and no
 * timer: the reducer only says what the next state is and {@link delayOf} says how long to wait for it, so that every
 * rule is tested with no clock at all and the specimen's one effect is the only place that starts a timer.
 */

/** The lines the typewriter types, one after another: made-up product words, no real product and no real person. */
export const LINES: readonly string[] = [
  'Plan the week in one place.',
  'Share the list with the whole crew.',
  'Ship it before Friday.',
]

/** How long one typed character takes, in milliseconds. */
const TYPING_MS = 70

/** How long one deleted character takes, in milliseconds. */
const DELETING_MS = 35

/** How long a finished line rests, with the caret blinking, before it is deleted. */
const REST_MS = 1600

/** How long the empty line rests, with the caret blinking, before the next line is typed. */
const GAP_MS = 450

/** Where the typewriter is in its cycle: typing, a line resting whole, deleting, an empty line resting, or finished. */
type TypewriterMode =
  'typing' | 'resting' | 'deleting' | 'gap' | 'finished'

/** What the typewriter is doing, in the words the page names the state with. */
type TypewriterPhase =
  | 'typing'
  | 'caret-at-rest'
  | 'deleting'
  | 'paused'
  | 'finished'
  | 'reduced-motion'

/** The name the page gives each {@link TypewriterPhase}. */
export const PHASE_NAMES: Readonly<Record<TypewriterPhase, string>> = {
  typing: 'Typing',
  'caret-at-rest': 'Caret at rest',
  deleting: 'Deleting',
  paused: 'Paused',
  finished: 'Finished',
  'reduced-motion': 'Reduced motion',
}

/** Everything the typewriter's components draw from. */
export interface TypewriterState {
  /** The index of the line being typed or deleted. */
  readonly lineIndex: number
  /** How many characters of the line show. */
  readonly length: number
  /** Where the typewriter is in its cycle. */
  readonly mode: TypewriterMode
  /** Whether the reader pressed Pause: nothing is typed or deleted until Play. */
  readonly isPaused: boolean
  /** Whether the system asks for less motion: the whole line shows and nothing is typed. */
  readonly isReducedMotion: boolean
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/** The phase each mode of the cycle is, while nothing else (Pause, less motion) outranks it. */
const MODE_PHASES: Readonly<Record<TypewriterMode, TypewriterPhase>> = {
  typing: 'typing',
  resting: 'caret-at-rest',
  deleting: 'deleting',
  gap: 'caret-at-rest',
  finished: 'finished',
}

/** How long to wait in each mode before the next tick; none at the end, where nothing is left to type. */
const MODE_DELAYS: Readonly<Record<TypewriterMode, number | null>> = {
  typing: TYPING_MS,
  resting: REST_MS,
  deleting: DELETING_MS,
  gap: GAP_MS,
  finished: null,
}

/** Which of the typewriter's controls have something to do. */
export interface AvailableControls {
  /** Whether Pause or Play has anything to pause or play. */
  readonly canTogglePause: boolean
  /** Whether Replay has anything to type again. */
  readonly canReplay: boolean
  /** Whether Skip to end has anywhere to skip to. */
  readonly canSkip: boolean
}

/** What can happen to the typewriter. */
export type TypewriterAction =
  | { readonly type: 'tick' }
  | { readonly type: 'toggle-pause' }
  | { readonly type: 'replay' }
  | { readonly type: 'skip' }
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/** The sentence the live region starts with. */
const READY_MESSAGE = 'Typing three lines, one after another.'

/** The sentence said while the system asks for less motion: why nothing is typed and what the controls do. */
const REDUCED_MOTION_MESSAGE =
  'The system asks for less motion, so the first line is shown whole and the controls are off.'

/** The index of the last line. */
const LAST_LINE = LINES.length - 1

/**
 * Gives the line at an index.
 *
 * @param lineIndex - The line's index.
 * @returns The line; an empty string for an index past the end.
 *
 * @example
 * ```ts
 * lineOf(2) // => 'Ship it before Friday.'
 * ```
 */
export function lineOf(lineIndex: number): string {
  return LINES[lineIndex] ?? ''
}

/**
 * Gives the state the typewriter starts in: the first line, empty, resting for a moment before the first character, or
 * for a system that asks for less motion the first line whole.
 *
 * The specimen calls it once, when it mounts, as the reducer's initializer; Replay starts from the same state.
 *
 * @param isReducedMotion - Whether the system asks for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialTypewriterState(false).mode // => 'gap'
 * ```
 */
export function initialTypewriterState(
  isReducedMotion: boolean,
): TypewriterState {
  return {
    lineIndex: 0,
    length: 0,
    mode: 'gap',
    isPaused: false,
    isReducedMotion,
    message: isReducedMotion ? REDUCED_MOTION_MESSAGE : READY_MESSAGE,
  }
}

/**
 * Names what the typewriter is doing: Reduced motion when the system asks for it, Paused after the reader's Pause,
 * Finished once the last line is typed, else Typing, Deleting, or Caret at rest while a whole line or an empty line waits.
 *
 * The page names the state with it.
 *
 * @param state - The typewriter's state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf(initialTypewriterState(false)) // => 'caret-at-rest'
 * ```
 */
export function phaseOf(state: TypewriterState): TypewriterPhase {
  // A system that asks for less motion never types
  if (state.isReducedMotion) {
    return 'reduced-motion'
  }
  // The reader's Pause outranks the cycle
  if (state.isPaused) {
    return 'paused'
  }
  return MODE_PHASES[state.mode]
}

/**
 * Tells whether the caret blinks: while the typewriter waits (a whole line, an empty line, the end) and never while it
 * types, deletes, is paused or has nothing to type. A caret that is typing is solid, which is what makes a blink read
 * as waiting.
 *
 * The caret's `data-blinking` attribute follows it, and the stylesheet blinks only a caret that has it, only for a
 * reader who allows motion.
 *
 * @param state - The typewriter's state.
 * @returns Whether the caret blinks.
 *
 * @example
 * ```ts
 * isCaretBlinking(initialTypewriterState(false)) // => true
 * ```
 */
export function isCaretBlinking(state: TypewriterState): boolean {
  const phase = phaseOf(state)
  return phase === 'caret-at-rest' || phase === 'finished'
}

/**
 * Gives the text on show: the characters of the line typed so far, or the whole line for a system that asks for less
 * motion.
 *
 * @param state - The typewriter's state.
 * @returns The text before the caret.
 *
 * @example
 * ```ts
 * shownTextOf({ ...initialTypewriterState(false), length: 4 }) // => 'Plan'
 * ```
 */
export function shownTextOf(state: TypewriterState): string {
  const line = lineOf(state.lineIndex)
  return state.isReducedMotion ? line : line.slice(0, state.length)
}

/**
 * Says which controls have something to do: none for a system that asks for less motion (nothing is typed), and all but
 * Replay once the last line is typed (nothing is left to pause or skip). The reducer ignores a press of a control that
 * has nothing to do, and the page shows that control dashed and dim.
 *
 * @param state - The typewriter's state.
 * @returns What each control can do.
 *
 * @example
 * ```ts
 * controlsOf(initialTypewriterState(true)) // => { canTogglePause: false, canReplay: false, canSkip: false }
 * ```
 */
export function controlsOf(state: TypewriterState): AvailableControls {
  const isTyping = !state.isReducedMotion && state.mode !== 'finished'
  return {
    canTogglePause: isTyping,
    canReplay: !state.isReducedMotion,
    canSkip: isTyping,
  }
}

/**
 * Gives how long to wait before the next tick, or `null` when none is due (paused, finished, or less motion).
 *
 * The specimen's effect starts a timer with it after each state it draws, and clears it when the state changes.
 *
 * @param state - The typewriter's state.
 * @returns The wait in milliseconds, or `null` for no tick.
 *
 * @example
 * ```ts
 * delayOf(initialTypewriterState(false)) // => 450
 * ```
 */
export function delayOf(state: TypewriterState): number | null {
  // Nothing is typed or deleted while paused or for less motion, so no tick is due
  if (state.isPaused || state.isReducedMotion) {
    return null
  }
  return MODE_DELAYS[state.mode]
}

/**
 * Moves the typewriter to a length of the current line while typing: still typing, or resting whole, or finished when it
 * is the last line.
 *
 * @param state - The state before.
 * @param length - How many characters now show.
 * @returns The state after.
 */
function typedTo(state: TypewriterState, length: number): TypewriterState {
  // The line is whole
  if (length >= lineOf(state.lineIndex).length) {
    return {
      ...state,
      length,
      // The last line stays; any other rests, then is deleted
      mode: state.lineIndex === LAST_LINE ? 'finished' : 'resting',
    }
  }
  return { ...state, length, mode: 'typing' }
}

/**
 * Moves the typewriter to a length of the current line while deleting: still deleting, or the empty line resting before
 * the next line.
 *
 * @param state - The state before.
 * @param length - How many characters now show.
 * @returns The state after.
 */
function deletedTo(state: TypewriterState, length: number): TypewriterState {
  // The line is gone: the next one is due
  if (length <= 0) {
    return { ...state, lineIndex: state.lineIndex + 1, length: 0, mode: 'gap' }
  }
  return { ...state, length, mode: 'deleting' }
}

/**
 * Moves the typewriter on one tick, in whichever mode it is in: a character typed, a whole line left to rest, a
 * character deleted, or the first character of the next line.
 *
 * @param state - The state before.
 * @returns The state after; the same object when no tick is due.
 */
function tickOf(state: TypewriterState): TypewriterState {
  // A tick that fires after a pause, the end or a setting for less motion must not move anything
  if (delayOf(state) === null) {
    return state
  }
  // The empty line is over: its first character comes
  if (state.mode === 'gap') {
    return typedTo(state, 1)
  }
  // One more character of the line
  if (state.mode === 'typing') {
    return typedTo(state, state.length + 1)
  }
  // A whole line has rested, or the deletion goes on: one character fewer
  return deletedTo(state, state.length - 1)
}

/**
 * Moves the typewriter on one action: the clock's tick, Pause or Play, Replay, Skip to end, and the system's setting.
 * Each press of a control is said in the message; a tick says nothing, so a screen reader hears the presses and not
 * the typing.
 *
 * It is the reducer of the specimen.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after: the same object when nothing changed, so that a stale tick or a press of a control that is
 * off draws nothing.
 *
 * @example
 * ```ts
 * typewriterReducer(initialTypewriterState(false), { type: 'tick' }).length // => 1
 * ```
 */
export function typewriterReducer(
  state: TypewriterState,
  action: TypewriterAction,
): TypewriterState {
  // Each kind of action has its own next state
  switch (action.type) {
    case 'tick':
      return tickOf(state)
    case 'toggle-pause':
      // With less motion, or nothing left to type, there is nothing to pause or play
      if (!controlsOf(state).canTogglePause) {
        return state
      }
      return state.isPaused
        ? { ...state, isPaused: false, message: 'Playing.' }
        : { ...state, isPaused: true, message: 'Paused.' }
    case 'replay':
      // With less motion there is nothing to type again
      if (!controlsOf(state).canReplay) {
        return state
      }
      return {
        ...initialTypewriterState(false),
        message: 'Replaying from the first line.',
      }
    case 'skip':
      // With less motion, or at the end already, there is nowhere to skip to
      if (!controlsOf(state).canSkip) {
        return state
      }
      return {
        ...state,
        lineIndex: LAST_LINE,
        length: lineOf(LAST_LINE).length,
        mode: 'finished',
        isPaused: false,
        message: `Skipped to the end: ${lineOf(LAST_LINE)}`,
      }
    case 'reduced-motion':
      // Nothing changes while the setting stays as it is
      if (state.isReducedMotion === action.isOn) {
        return state
      }
      // Either way the typing starts over from a state that belongs to the setting
      return initialTypewriterState(action.isOn)
  }
}
