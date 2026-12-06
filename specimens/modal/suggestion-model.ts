/** How the reader answered the card: with one of its two answers, or by closing it with the cross. */
type SuggestionAnswer = 'yes' | 'no' | 'dismissed'

/** Everything the suggestion card remembers. */
interface SuggestionState {
  /** Whether the card is on screen. */
  readonly isOpen: boolean
  /** How the reader answered last; `null` while the card is on its first showing. */
  readonly answer: SuggestionAnswer | null
}

/** What the reader can do. */
type SuggestionAction =
  | { readonly type: 'answer'; readonly answer: SuggestionAnswer }
  | { readonly type: 'ask-again' }

/**
 * Makes the state the card starts in.
 *
 * @param initialState - `open` starts with the card on screen, `closed` with the card answered and put away.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialSuggestionState('open') // => { isOpen: true, answer: null }
 * ```
 */
export function initialSuggestionState(
  initialState: 'open' | 'closed',
): SuggestionState {
  return { isOpen: initialState === 'open', answer: null }
}

/**
 * Moves the card from one state to the next: every answer puts the card away and remembers which it was, and asking
 * again brings it back.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * suggestionReducer({ isOpen: true, answer: null }, { type: 'answer', answer: 'no' }) // => { isOpen: false, answer: 'no' }
 * ```
 */
export function suggestionReducer(
  state: SuggestionState,
  action: SuggestionAction,
): SuggestionState {
  // Asking again shows the card; any answer puts it away
  return action.type === 'ask-again'
    ? { ...state, isOpen: true }
    : { isOpen: false, answer: action.answer }
}

/** The words of each answer's outcome: all three are full replies, and none is a failure. */
const OUTCOME_WORDS: Readonly<Record<SuggestionAnswer, string>> = {
  yes: 'Playing the focus mix. The card is gone and the calendar is as it was.',
  no: 'Understood. Tallow will not ask again today, and the calendar is as it was.',
  dismissed:
    'Closed without an answer. Tallow may ask again tomorrow, and the calendar is as it was.',
}

/** Every outcome the page can say, so that its line keeps the room of the longest at the width the page has. */
export const OUTCOME_SENTENCES: readonly string[] = Object.values(OUTCOME_WORDS)

/**
 * Says what the last answer led to.
 *
 * @param answer - How the reader answered, or `null` before any answer.
 * @returns One sentence, or an empty string before any answer.
 *
 * @example
 * ```ts
 * outcomeWords(null) // => ''
 * ```
 */
export function outcomeWords(answer: SuggestionAnswer | null): string {
  return answer === null ? '' : OUTCOME_WORDS[answer]
}
