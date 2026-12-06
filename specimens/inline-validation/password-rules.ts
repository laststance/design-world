/** The fewest characters a password has. */
const MIN_LENGTH = 8

/** The most characters a password has. */
const MAX_LENGTH = 20

/** The symbols a password may hold besides letters and digits, written out in the third rule so that nobody guesses. */
export const ALLOWED_SYMBOLS = '!#$%&*+-=?@_~'

/** The three rules a password meets, by the id that the page and the tests name them with. */
export type RuleId = 'length' | 'mix' | 'characters'

/** Where one rule stands: met, still waiting to be met, or failed after the reader has left the box. */
export type RuleStatus = 'met' | 'pending' | 'failed'

/** One rule of the list under the box. */
interface Rule {
  /** The rule's id. */
  readonly id: RuleId
  /** What the rule is called in the sentence that is said aloud. */
  readonly name: string
  /** The rule as the list under the box writes it. */
  readonly words: string
}

/** The rules, in the order the list shows them. */
export const RULES: readonly Rule[] = [
  {
    id: 'length',
    name: 'length',
    words: `Between ${String(MIN_LENGTH)} and ${String(MAX_LENGTH)} characters.`,
  },
  {
    id: 'mix',
    name: 'letters and digits',
    words: 'At least one letter and one digit.',
  },
  {
    id: 'characters',
    name: 'allowed characters',
    words: 'Only letters, digits and these symbols:',
  },
]

/** Which rules a value meets, by rule. */
type RuleResults = Readonly<Record<RuleId, boolean>>

/** A value with a letter, a digit, and nothing outside the allowed set. */
const LETTER = /\p{Script=Latin}/u
const DIGIT = /\d/u

/**
 * Judges a value against each rule. A value that is empty meets none of them, so that a box nobody has typed in is
 * never counted as good.
 *
 * {@link passwordReducer} calls it on every change, and the specimen's list and its tests read its answer.
 *
 * @param value - What the box holds.
 * @returns For each rule, whether the value meets it.
 *
 * @example
 * ```ts
 * metRules('alder2026') // => { length: true, mix: true, characters: true }
 * metRules('alder') // => { length: false, mix: false, characters: true }
 * metRules('') // => { length: false, mix: false, characters: false }
 * ```
 */
export function metRules(value: string): RuleResults {
  const characters = Array.from(value)
  return {
    length: characters.length >= MIN_LENGTH && characters.length <= MAX_LENGTH,
    mix: LETTER.test(value) && DIGIT.test(value),
    // Every character is an ASCII letter, a digit or one of the listed symbols, and the box is not empty
    characters:
      characters.length > 0 &&
      characters.every(
        (character) =>
          /^[A-Za-z0-9]$/u.test(character) ||
          ALLOWED_SYMBOLS.includes(character),
      ),
  }
}

/**
 * Says where one rule stands. A rule that is met is met at once, while the reader types. A rule that is not met is only
 * pending until the reader has left the box (or tried to send it): then it has failed.
 *
 * {@link RULES}' rows and the pinned samples of the key both draw their mark from it.
 *
 * @param isMet - Whether the value meets the rule.
 * @param showFailures - Whether the reader has left the box or tried to send it.
 * @returns `met`, `failed` or `pending`.
 *
 * @example
 * ```ts
 * ruleStatus(true, false) // => 'met'
 * ruleStatus(false, false) // => 'pending'
 * ruleStatus(false, true) // => 'failed'
 * ```
 */
export function ruleStatus(isMet: boolean, showFailures: boolean): RuleStatus {
  // A rule that is met shows as met, whatever else has happened
  if (isMet) {
    return 'met'
  }
  return showFailures ? 'failed' : 'pending'
}

/**
 * Gives the status of every rule at once, for the live list and for the samples of the key.
 *
 * @param results - A value's result ({@link metRules}).
 * @param showFailures - Whether the reader has left the box or tried to send it.
 * @returns The status of each rule.
 *
 * @example
 * ```ts
 * ruleStatuses({ length: true, mix: false, characters: true }, false) // => { length: 'met', mix: 'pending', characters: 'met' }
 * ```
 */
export function ruleStatuses(
  results: RuleResults,
  showFailures: boolean,
): Readonly<Record<RuleId, RuleStatus>> {
  return {
    length: ruleStatus(results.length, showFailures),
    mix: ruleStatus(results.mix, showFailures),
    characters: ruleStatus(results.characters, showFailures),
  }
}

/** What the specimen remembers about the password. */
export interface PasswordState {
  /** What the box holds. */
  readonly value: string
  /** Whether the box shows the characters instead of dots. */
  readonly isRevealed: boolean
  /** Whether the rules that are not met show as failed: after the reader left a box with something in it, or tried to send. */
  readonly showFailures: boolean
  /** Whether the password was accepted. */
  readonly isDone: boolean
  /** The sentence the polite status line says; it changes only where something is worth saying, never on a key. */
  readonly announcement: string
}

/** What a reader can do. */
type PasswordEvent =
  | { readonly type: 'changed'; readonly value: string }
  | { readonly type: 'toggle-reveal' }
  | { readonly type: 'left' }
  | { readonly type: 'submit' }

/**
 * Gives the state the specimen starts in.
 *
 * @returns An empty, masked box with nothing said.
 *
 * @example
 * ```ts
 * initialPasswordState().value // => ''
 * ```
 */
export function initialPasswordState(): PasswordState {
  return {
    value: '',
    isRevealed: false,
    showFailures: false,
    isDone: false,
    announcement: '',
  }
}

/**
 * Counts the rules a result meets.
 *
 * @param results - A value's result.
 * @returns How many of the rules it meets.
 *
 * @example
 * ```ts
 * metCount({ length: true, mix: false, characters: true }) // => 2
 * ```
 */
export function metCount(results: RuleResults): number {
  return RULES.filter((rule) => results[rule.id]).length
}

/**
 * Writes the sentence that names the rules a value does not meet yet.
 *
 * @param results - A value's result.
 * @returns "2 of 3 rules are met. Not met: length." for example.
 *
 * @example
 * ```ts
 * unmetWords({ length: false, mix: true, characters: true }) // => '2 of 3 rules are met. Not met: length.'
 * ```
 */
function unmetWords(results: RuleResults): string {
  const names = RULES.filter((rule) => !results[rule.id]).map(
    (rule) => rule.name,
  )
  return `${String(metCount(results))} of ${String(RULES.length)} rules are met. Not met: ${names.join(', ')}.`
}

/**
 * Moves the password on by one thing the reader did. The status line's sentence is replaced only where something is worth
 * saying: all rules became met, a rule stopped being met, the reader left the box with a failure, or sent it. A key
 * that stays inside one band says nothing, so typing is not read out as a stream.
 *
 * The specimen's `useReducer` runs it.
 *
 * @param state - The state before.
 * @param event - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * passwordReducer(initialPasswordState(), { type: 'changed', value: 'alder2026' }).announcement // => 'All 3 rules are met.'
 * ```
 */
export function passwordReducer(
  state: PasswordState,
  event: PasswordEvent,
): PasswordState {
  const before = metRules(state.value)
  // Showing or hiding the characters changes nothing about the rules
  if (event.type === 'toggle-reveal') {
    return { ...state, isRevealed: !state.isRevealed }
  }
  // Leaving the box with something in it makes the rules that are not met failures, and says which
  if (event.type === 'left') {
    const isUnmet = metCount(before) < RULES.length
    // An empty box that is only passed through is not called wrong
    if (state.value === '' || state.showFailures) {
      return state
    }
    return {
      ...state,
      showFailures: true,
      announcement: isUnmet ? unmetWords(before) : state.announcement,
    }
  }
  // Sending asks for every rule at once
  if (event.type === 'submit') {
    // A password that meets every rule is accepted
    if (metCount(before) === RULES.length) {
      return {
        ...state,
        isDone: true,
        announcement: 'Password saved. Nothing leaves this page.',
      }
    }
    return {
      ...state,
      showFailures: true,
      announcement: `Not saved. ${unmetWords(before)}`,
    }
  }
  const after = metCount(metRules(event.value))
  const wasAll = metCount(before) === RULES.length
  const isAll = after === RULES.length
  let announcement = state.announcement
  // The last rule just became met: say so once
  if (isAll && !wasAll) {
    announcement = `All ${String(RULES.length)} rules are met.`
    // A rule that was met stopped being met: name what is missing
  } else if (wasAll && !isAll) {
    announcement = unmetWords(metRules(event.value))
  }
  return {
    ...state,
    value: event.value,
    isDone: false,
    announcement,
  }
}
