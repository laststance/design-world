/**
 * The text scramble's data and its rules: which glyph a letter shows while it churns, the step at which each letter
 * settles on its real character, and what the page says out loud after each press. Pure TypeScript with no DOM, no timer
 * and no `Math.random`, so that every frame is the same for the same seed and is tested without a browser; the
 * specimen's components only draw what {@link scrambleReducer} and {@link frameOf} have decided and run the clock.
 */

/** One phrase the line can decode into: made-up words, no real product and no real person. */
interface Phrase {
  /** The phrase's id, which the picker's radio carries as its value. */
  readonly id: string
  /** The short name on the picker's radio. */
  readonly label: string
  /** The text the line settles on, which a screen reader reads whatever the churn shows. */
  readonly text: string
}

/** The phrase the line starts on, and the one a wrong id falls back to. */
const FIRST_PHRASE: Phrase = {
  id: 'access',
  label: 'Access',
  text: 'Access granted',
}

/** The phrases of the picker, in order. */
export const PHRASES: readonly Phrase[] = [
  FIRST_PHRASE,
  { id: 'signal', label: 'Signal', text: 'Signal received' },
  { id: 'vault', label: 'Vault', text: 'Vault unlocked' },
]

/** The glyphs a letter churns through before it settles: capitals, digits and a few symbols, all of one width in a mono face. */
export const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+<>=/?'

/** How long one step of the churn lasts, in milliseconds. */
export const TICK_MS = 45

/** How many steps every letter churns before the first one settles. */
export const LEAD_STEPS = 6

/** How many steps pass between one letter settling and the next one settling. */
const STAGGER_STEPS = 2

/** What the churn is doing, in the words the page names the state with. */
type ScramblePhase =
  'resolved' | 'scrambling' | 'settling' | 'reduced-motion'

/** The name the page gives each {@link ScramblePhase}. */
export const PHASE_NAMES: Readonly<Record<ScramblePhase, string>> = {
  resolved: 'Resolved',
  scrambling: 'Scrambling',
  settling: 'Settling',
  'reduced-motion': 'Reduced motion',
}

/** One character of the line as it is drawn on a step: its place, what it shows and whether it has settled. */
export interface ScrambleCell {
  /** The character's place in the line, which never changes between frames: the cell's key. */
  readonly position: number
  /** The character on show: the real one once settled, else a glyph of the churn. */
  readonly char: string
  /** Whether the cell shows its real character. */
  readonly isSettled: boolean
}

/** Everything the scramble's components draw from. */
export interface ScrambleState {
  /** The id of the chosen phrase. */
  readonly phraseId: string
  /** How far the churn has gone: the step on show. At or past the line's {@link totalSteps} the line is resolved. */
  readonly step: number
  /** The seed of this run: a new run gets a new seed, so that a replay churns through other glyphs. */
  readonly seed: number
  /** How many runs have begun. The button says Decode before the first and Replay after it. */
  readonly runs: number
  /** Whether the system asks for less motion. */
  readonly isReducedMotion: boolean
  /** The sentence the live region says: what the last press did. */
  readonly message: string
}

/** What can happen to the line. */
export type ScrambleAction =
  | { readonly type: 'tick' }
  | { readonly type: 'start' }
  | { readonly type: 'replay' }
  | { readonly type: 'choose'; readonly phraseId: string }
  | { readonly type: 'reduced-motion'; readonly isOn: boolean }

/** The sentence the live region starts with. */
const READY_MESSAGE = 'Press Decode to watch the letters settle.'

/** The sentence said while the system asks for less motion: why Decode does nothing, and what a phrase does instead. */
const REDUCED_MOTION_MESSAGE =
  'The system asks for less motion, so Decode is off and a chosen phrase is swapped in at once.'

/**
 * Mixes a seed, a step and a position into one 32-bit number, the same on every machine and every run. It is a small
 * integer hash (two rounds of multiply and xor-shift), good enough to look random and no more.
 *
 * {@link glyphAt} calls it for every cell of every frame.
 *
 * @param seed - The run's seed.
 * @param step - The step of the churn.
 * @param index - The cell's position in the line.
 * @returns A whole number from 0 to 4294967295.
 *
 * @example
 * ```ts
 * hashOf(1, 0, 0) === hashOf(1, 0, 0) // => true
 * ```
 */
export function hashOf(seed: number, step: number, index: number): number {
  let value =
    (seed ^
      Math.imul(step + 1, 0x9e3779b1) ^
      Math.imul(index + 1, 0x85ebca6b)) >>>
    0
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d) >>> 0
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39) >>> 0
  return (value ^ (value >>> 15)) >>> 0
}

/**
 * Picks the glyph a cell shows on a step of the churn. The same seed, step and position always give the same glyph,
 * which is what makes the frames testable.
 *
 * @param seed - The run's seed.
 * @param step - The step of the churn.
 * @param index - The cell's position in the line.
 * @returns One character of {@link CHARSET}.
 *
 * @example
 * ```ts
 * glyphAt(1, 0, 0) // => 'C'
 * ```
 */
export function glyphAt(seed: number, step: number, index: number): string {
  return CHARSET.charAt(hashOf(seed, step, index) % CHARSET.length)
}

/**
 * Gives the step at which the letter at a position settles: the first after {@link LEAD_STEPS}, then one every
 * {@link STAGGER_STEPS}, from the left.
 *
 * @param index - The letter's position in the line.
 * @returns The step from which the letter shows its real character.
 *
 * @example
 * ```ts
 * settleStepOf(3) // => 12
 * ```
 */
export function settleStepOf(index: number): number {
  return LEAD_STEPS + index * STAGGER_STEPS
}

/**
 * Gives the step from which every letter of a line has settled.
 *
 * @param text - The line's real text.
 * @returns The step of the resolved line; 0 for an empty line.
 *
 * @example
 * ```ts
 * totalSteps('Hi') // => 9
 * ```
 */
export function totalSteps(text: string): number {
  return text.length === 0 ? 0 : settleStepOf(text.length - 1) + 1
}

/**
 * Draws one frame of the line: each letter is its real character once its step has come, and a glyph of the churn until
 * then. A space never churns, so the gaps between the words hold their place.
 *
 * @param text - The line's real text.
 * @param step - The step of the churn.
 * @param seed - The run's seed.
 * @returns One cell for each character of the text.
 *
 * @example
 * ```ts
 * frameOf('Hi', 20, 1).map((cell) => cell.char).join('') // => 'Hi'
 * ```
 */
export function frameOf(
  text: string,
  step: number,
  seed: number,
): readonly ScrambleCell[] {
  return Array.from(text, (char, index) => {
    // A space has nothing to churn through
    if (char === ' ' || step >= settleStepOf(index)) {
      return { position: index, char, isSettled: true }
    }
    return {
      position: index,
      char: glyphAt(seed, step, index),
      isSettled: false,
    }
  })
}

/**
 * Finds a phrase by its id.
 *
 * @param phraseId - The phrase's id.
 * @returns The phrase; the first one when the id names none.
 *
 * @example
 * ```ts
 * phraseOf('vault').text // => 'Vault unlocked'
 * ```
 */
export function phraseOf(phraseId: string): Phrase {
  return PHRASES.find((phrase) => phrase.id === phraseId) ?? FIRST_PHRASE
}

/**
 * Names what the churn is doing: Reduced motion when the system asks for it, else Resolved once every letter has
 * settled, Scrambling while none has, and Settling in between.
 *
 * The page names the state with it, and the clock runs while it is Scrambling or Settling.
 *
 * @param state - The scramble's state.
 * @returns The phase.
 *
 * @example
 * ```ts
 * phaseOfState({ ...initialScrambleState(false), step: 0 }) // => 'scrambling'
 * ```
 */
export function phaseOfState(state: ScrambleState): ScramblePhase {
  // A system that asks for less motion never churns
  if (state.isReducedMotion) {
    return 'reduced-motion'
  }
  // Every letter shows its real character
  if (state.step >= totalSteps(phraseOf(state.phraseId).text)) {
    return 'resolved'
  }
  return state.step < LEAD_STEPS ? 'scrambling' : 'settling'
}

/**
 * Tells whether the clock runs: while the line is scrambling or settling.
 *
 * The specimen's effect starts a timer for the next step while it is true.
 *
 * @param state - The scramble's state.
 * @returns Whether a step is due.
 *
 * @example
 * ```ts
 * isChurning({ ...initialScrambleState(false), step: 0 }) // => true
 * ```
 */
export function isChurning(state: ScrambleState): boolean {
  const phase = phaseOfState(state)
  return phase === 'scrambling' || phase === 'settling'
}

/**
 * Gives the state the line starts in: the first phrase, already resolved, so that the page opens on real text and the
 * churn begins only when a reader asks for it.
 *
 * The specimen calls it once, when it mounts, as the reducer's initializer.
 *
 * @param isReducedMotion - Whether the system asks for less motion.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialScrambleState(false).runs // => 0
 * ```
 */
export function initialScrambleState(isReducedMotion: boolean): ScrambleState {
  return {
    phraseId: FIRST_PHRASE.id,
    step: totalSteps(FIRST_PHRASE.text),
    seed: 1,
    runs: 0,
    isReducedMotion,
    message: isReducedMotion ? REDUCED_MOTION_MESSAGE : READY_MESSAGE,
  }
}

/**
 * Begins a new run on a phrase: the churn starts from its first step with a new seed, or, for a system that asks for
 * less motion, the line is resolved at once.
 *
 * @param state - The state before.
 * @param phraseId - The phrase to decode into.
 * @param message - What the live region says.
 * @returns The state of the run's first step.
 */
function beginRun(
  state: ScrambleState,
  phraseId: string,
  message: string,
): ScrambleState {
  const runs = state.runs + 1
  return {
    ...state,
    phraseId,
    // Less motion means the real text now, with no steps between
    step: state.isReducedMotion ? totalSteps(phraseOf(phraseId).text) : 0,
    seed: runs * 40503,
    runs,
    message,
  }
}

/**
 * Moves the line on one action: the clock's next step, a hover or keyboard focus on Decode (which starts a run only
 * from a resolved line), a press of Decode or Replay (which always starts over with new glyphs), a new phrase from the
 * picker, and the system's setting.
 *
 * It is the reducer of the specimen.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after: the same object when nothing changed, so that a stale tick or a repeated event draws nothing.
 *
 * @example
 * ```ts
 * scrambleReducer(initialScrambleState(false), { type: 'replay' }).step // => 0
 * ```
 */
export function scrambleReducer(
  state: ScrambleState,
  action: ScrambleAction,
): ScrambleState {
  // Each kind of action has its own next state
  switch (action.type) {
    case 'tick':
      // A tick that fires after the run ended must not move the line
      return isChurning(state) ? { ...state, step: state.step + 1 } : state
    case 'start':
      // A hover or a focus never interrupts a run that is on its way, and does nothing for less motion
      return phaseOfState(state) === 'resolved'
        ? beginRun(state, state.phraseId, 'Decoding.')
        : state
    case 'replay':
      return beginRun(state, state.phraseId, 'Decoding again.')
    case 'choose':
      // The phrase already on the line has nothing to change into
      if (action.phraseId === state.phraseId) {
        return state
      }
      return beginRun(
        state,
        action.phraseId,
        `Now showing: ${phraseOf(action.phraseId).text}.`,
      )
    case 'reduced-motion':
      // Nothing changes while the setting stays as it is
      if (state.isReducedMotion === action.isOn) {
        return state
      }
      // Either way the line shows its real text: a setting that turns on ends the churn on the spot
      return {
        ...state,
        isReducedMotion: action.isOn,
        step: totalSteps(phraseOf(state.phraseId).text),
        message: action.isOn ? REDUCED_MOTION_MESSAGE : READY_MESSAGE,
      }
  }
}
