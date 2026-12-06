/** What the promo page says in its note line. */
type PromoNote = 'none' | 'trial' | 'dismissed' | 'back'

/** Everything the promo card's page remembers. */
interface PromoState {
  /** Whether the reader closed the card, and the page keeps that choice, as a product keeps it in the browser's storage. */
  readonly isDismissed: boolean
  /** The last thing worth a line of words. */
  readonly note: PromoNote
}

/** What the reader can do. */
type PromoAction = 'dismiss' | 'bring-back' | 'accept'

/**
 * Makes the state the page starts in.
 *
 * @param initialState - `open` starts with the card on screen, `closed` with it dismissed.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialPromoState('closed') // => { isDismissed: true, note: 'none' }
 * ```
 */
export function initialPromoState(initialState: 'open' | 'closed'): PromoState {
  return { isDismissed: initialState === 'closed', note: 'none' }
}

/** The next state for each action, from the state before it. */
const NEXT_STATE: Readonly<
  Record<PromoAction, (state: PromoState) => PromoState>
> = {
  dismiss: (state) => ({ ...state, isDismissed: true, note: 'dismissed' }),
  'bring-back': (state) => ({ ...state, isDismissed: false, note: 'back' }),
  accept: (state) => ({ ...state, note: 'trial' }),
}

/**
 * Moves the page from one state to the next. A card that has no timer stays until the reader dismisses it; a dismissal
 * is kept, and only the page's own control brings the card back.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * promoReducer(initialPromoState('open'), 'dismiss').isDismissed // => true
 * ```
 */
export function promoReducer(
  state: PromoState,
  action: PromoAction,
): PromoState {
  return NEXT_STATE[action](state)
}

/** The words of each note. */
const NOTE_WORDS: Readonly<Record<PromoNote, string>> = {
  none: '',
  trial: 'In a real page the button opens the sign-up for the trial.',
  dismissed: 'The card is closed, and it stays away on later visits.',
  back: 'The card is back, and the choice is forgotten.',
}

/** Every sentence the note line can say, so that the line keeps the room of the longest at the width the page has. */
export const PROMO_SENTENCES: readonly string[] = Object.values(
  NOTE_WORDS,
).filter((words) => words !== '')

/**
 * Says a note in words.
 *
 * @param note - The note.
 * @returns A sentence, or an empty string for none.
 *
 * @example
 * ```ts
 * promoNoteWords('none') // => ''
 * ```
 */
export function promoNoteWords(note: PromoNote): string {
  return NOTE_WORDS[note]
}
