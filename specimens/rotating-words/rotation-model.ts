/**
 * The rotating headline's data and its rules: which word shows, what holds the rotation still (the reader's Pause, the
 * pointer, the keyboard focus, a list of one word, a system that asks for less motion) and what the page says out loud
 * after each press. Pure TypeScript with no DOM and no timer, so that every rule is tested without a browser; the
 * specimen's components only draw what {@link rotationReducer} has decided and run the clock it asks for.
 */

/** The words that take turns in the headline "Made for ...": plain trades, no real business and no real person. */
export const WORDS: readonly string[] = [
  'cleaners',
  'florists',
  'tutors',
  'bakers',
  'plumbers',
]

/** How long each word stays before the next one comes, in milliseconds. */
export const INTERVAL_MS = 2400

/** What the rotation is doing, in the words the page names the state with. */
type RotationPhase =
  | 'playing'
  | 'paused'
  | 'held-by-pointer'
  | 'held-by-focus'
  | 'single-word'
  | 'reduced-motion'

/** The name the page gives each {@link RotationPhase}. */
export const PHASE_NAMES: Readonly<Record<RotationPhase, string>> = {
  playing: 'Playing',
  paused: 'Paused',
  'held-by-pointer': 'Held by pointer',
  'held-by-focus': 'Held by focus',
  'single-word': 'Single word',
  'reduced-motion': 'Reduced motion',
}

/** Everything the rotating headline's components draw from. */
export interface RotationState {
  /** The index of the word on show. */
  readonly index: number
  /** Whether the reader wants the words to rotate: false after Pause, and at the start under reduced motion. */
  readonly isPlaying: boolean
  /** Whether a mouse or a pen rests on the headline, which holds the rotation still. */
  readonly isPointerOn: boolean
  /** Whether the keyboard focus is inside the rotating block, which holds the rotation until Play is pressed. */
  readonly isFocusInside: boolean
  /** Whether the list is cut down to its first word, so that there is nothing to rotate. */
  readonly isSingle: boolean
  /** Whether the system asks for less motion. */
  readonly isReducedMotion: boolean
  /** The sentence the live region says: what the last press did. Empty words are never said. */
  readonly message: string
}

/** What a word looks like in the stack of the headline's slot: on show, just gone, or waiting below. */
type WordPosition = 'current' | 'leaving' | 'waiting'

/** What can happen to the rotation. */
export type RotationAction =
  | { readonly type: 'advance' }
  | { readonly type: 'step'; readonly direction: 1 | -1 }
  | { readonly type: 'toggle-play' }
  | { readonly type: 'pointer'; readonly isOn: boolean }
  | { readonly type: 'focus'; readonly isInside: boolean }
  | { readonly type: 'single'; readonly isOn: boolean }
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/** The sentence said while the words wait for the reader because the system asks for less motion. */
const REDUCED_MOTION_MESSAGE =
  'The system asks for less motion, so the first word waits. Use Next word and Previous word.'

/** The sentence the live region starts with when the words rotate by themselves. */
const PLAYING_MESSAGE = 'The word changes every 2.4 seconds.'

/**
 * Gives the state the rotation starts in: the first word, playing, unless the system asks for less motion, in which
 * case the rotation starts stopped on the first word.
 *
 * The specimen calls it once, when it mounts, as the reducer's initializer.
 *
 * @param isReducedMotion - Whether the system asks for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialRotationState(true).isPlaying // => false
 * ```
 */
export function initialRotationState(isReducedMotion: boolean): RotationState {
  return {
    index: 0,
    isPlaying: !isReducedMotion,
    isPointerOn: false,
    isFocusInside: false,
    isSingle: false,
    isReducedMotion,
    message: isReducedMotion ? REDUCED_MOTION_MESSAGE : PLAYING_MESSAGE,
  }
}

/**
 * Gives the words that are in play: all of them, or the first one alone when the list is cut down.
 *
 * @param state - The rotation's state.
 * @returns The words in order.
 *
 * @example
 * ```ts
 * wordsOf({ ...initialRotationState(false), isSingle: true }) // => ['cleaners']
 * ```
 */
export function wordsOf(state: RotationState): readonly string[] {
  return state.isSingle ? WORDS.slice(0, 1) : WORDS
}

/**
 * Names what the rotation is doing. A list of one word has nothing to rotate; a reader's Pause stops it (named
 * Reduced motion when the system asked for that and the reader has not pressed Play); the keyboard focus inside the
 * block holds it, then the pointer on the headline; else the words are playing.
 *
 * The page names the state with it, and {@link isRotating} asks it whether the clock runs.
 *
 * @param state - The rotation's state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOf({ ...initialRotationState(false), isPointerOn: true }) // => 'held-by-pointer'
 * ```
 */
export function phaseOf(state: RotationState): RotationPhase {
  // One word has nothing to swap with, whatever else is true
  if (state.isSingle) {
    return 'single-word'
  }
  // The reader's Pause outranks every hold: the words stay put until Play
  if (!state.isPlaying) {
    return state.isReducedMotion ? 'reduced-motion' : 'paused'
  }
  // The keyboard is the more deliberate hold, so it is named when both hold
  if (state.isFocusInside) {
    return 'held-by-focus'
  }
  return state.isPointerOn ? 'held-by-pointer' : 'playing'
}

/**
 * Tells whether the clock runs: only while the phase is Playing.
 *
 * The specimen's effect starts a timer for the next word while it is true.
 *
 * @param state - The rotation's state.
 * @returns Whether the next word is due by itself.
 *
 * @example
 * ```ts
 * isRotating(initialRotationState(false)) // => true
 * ```
 */
export function isRotating(state: RotationState): boolean {
  return phaseOf(state) === 'playing'
}

/**
 * Says where a word stands in the stack of the slot: the one on show, the one that has just left (it sits above) and
 * every other one, waiting below. The word that comes next rises from below; going back reverses it, because the word
 * that left sits above and comes down.
 *
 * @param wordIndex - The word's index.
 * @param current - The index of the word on show.
 * @param count - How many words are in play.
 * @returns The word's position.
 *
 * @example
 * ```ts
 * positionOf(0, 1, 5) // => 'leaving'
 * ```
 */
export function positionOf(
  wordIndex: number,
  current: number,
  count: number,
): WordPosition {
  const offset = (wordIndex - current + count) % count
  // The word on show
  if (offset === 0) {
    return 'current'
  }
  // The word just before the current one is the one that left
  return offset === count - 1 ? 'leaving' : 'waiting'
}

/**
 * Gives the word at an index of the list.
 *
 * @param index - The word's index.
 * @returns The word; an empty string for an index past the end.
 *
 * @example
 * ```ts
 * wordAt(2) // => 'tutors'
 * ```
 */
export function wordAt(index: number): string {
  return WORDS[index] ?? ''
}

/**
 * Says what a word is, for the live region: its place in the list and the word.
 *
 * @param index - The word's index.
 * @param count - How many words are in play.
 * @returns The sentence, such as `Word 2 of 5: florists.`
 *
 * @example
 * ```ts
 * describeWord(1, 5) // => 'Word 2 of 5: florists.'
 * ```
 */
export function describeWord(index: number, count: number): string {
  return `Word ${String(index + 1)} of ${String(count)}: ${wordAt(index)}.`
}

/**
 * Writes the words of the list as one phrase for a screen reader, which reads the headline once with every word in it
 * and never hears a swap: `cleaners, florists and tutors`.
 *
 * The headline's hidden text uses it.
 *
 * @param words - The words in play.
 * @returns The words joined with commas and a last "and".
 *
 * @example
 * ```ts
 * joinWords(['cleaners', 'florists', 'tutors']) // => 'cleaners, florists and tutors'
 * ```
 */
export function joinWords(words: readonly string[]): string {
  const last = words.at(-1) ?? ''
  // One word has nothing to join
  if (words.length < 2) {
    return last
  }
  return `${words.slice(0, -1).join(', ')} and ${last}`
}

/**
 * Moves to the next word when the clock says so.
 *
 * @param state - The state before.
 * @returns The next word's state; the same object when the clock is not running, so that a stale timer draws nothing.
 */
function afterAdvance(state: RotationState): RotationState {
  // A timer that fires after a hold began must not move the word
  if (!isRotating(state)) {
    return state
  }
  return { ...state, index: (state.index + 1) % wordsOf(state).length }
}

/**
 * Steps to the previous or the next word by a press.
 *
 * @param state - The state before.
 * @param direction - 1 for the next word, -1 for the previous one.
 * @returns The state on the word that was stepped to; the same object for a list of one word.
 */
function afterStep(state: RotationState, direction: 1 | -1): RotationState {
  // One word has nowhere to step to
  if (state.isSingle) {
    return state
  }
  const count = wordsOf(state).length
  const index = (state.index + direction + count) % count
  return { ...state, index, message: describeWord(index, count) }
}

/**
 * Pauses the rotation, or plays it again, by a press of the one button.
 *
 * @param state - The state before.
 * @returns The state after Pause or Play; the same object for a list of one word.
 */
function afterTogglePlay(state: RotationState): RotationState {
  // One word has nothing to play or pause
  if (state.isSingle) {
    return state
  }
  // Pause keeps the word and says where it stopped
  if (state.isPlaying) {
    return {
      ...state,
      isPlaying: false,
      message: `Paused on ${wordAt(state.index)}.`,
    }
  }
  // Play also ends a hold of the keyboard focus: the reader asked for the words to move
  return {
    ...state,
    isPlaying: true,
    isFocusInside: false,
    message: 'Playing. The word changes every 2.4 seconds.',
  }
}

/**
 * Switches between the list of five words and the list of one word.
 *
 * @param state - The state before.
 * @param isOn - Whether the list of one word is asked for.
 * @returns The state with the list switched, back on the first word; the same object when nothing changes.
 */
function afterSingle(state: RotationState, isOn: boolean): RotationState {
  // Nothing changes while the list stays as it is
  if (state.isSingle === isOn) {
    return state
  }
  return {
    ...state,
    isSingle: isOn,
    index: 0,
    message: isOn
      ? 'One word only: cleaners. Nothing rotates.'
      : 'Five words again.',
  }
}

/**
 * Follows the system's setting for less motion.
 *
 * @param state - The state before.
 * @param isOn - Whether the system asks for less motion.
 * @returns The state after the change; the same object while the setting stays as it is.
 */
function afterReducedMotion(
  state: RotationState,
  isOn: boolean,
): RotationState {
  // Nothing changes while the setting stays as it is
  if (state.isReducedMotion === isOn) {
    return state
  }
  // Turning the setting off leaves the reader's choice alone
  if (!isOn) {
    return { ...state, isReducedMotion: false }
  }
  // Turning the setting on stops the rotation
  return {
    ...state,
    isReducedMotion: true,
    isPlaying: false,
    message: REDUCED_MOTION_MESSAGE,
  }
}

/**
 * Moves the rotation on one action: the clock's next word, a manual step, Pause or Play, a hold starting or ending, the
 * list of one word, and the system's setting.
 *
 * It is the reducer of the specimen.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after: the same object when nothing changed, so that a stale timer or a repeated event draws nothing.
 *
 * @example
 * ```ts
 * rotationReducer(initialRotationState(false), { type: 'advance' }).index // => 1
 * ```
 */
export function rotationReducer(
  state: RotationState,
  action: RotationAction,
): RotationState {
  // Each kind of action has its own next state
  switch (action.type) {
    case 'advance':
      return afterAdvance(state)
    case 'step':
      return afterStep(state, action.direction)
    case 'toggle-play':
      return afterTogglePlay(state)
    case 'pointer':
      return state.isPointerOn === action.isOn
        ? state
        : { ...state, isPointerOn: action.isOn }
    case 'focus':
      return state.isFocusInside === action.isInside
        ? state
        : { ...state, isFocusInside: action.isInside }
    case 'single':
      return afterSingle(state, action.isOn)
    case 'reduced-motion':
      return afterReducedMotion(state, action.isOn)
  }
}
