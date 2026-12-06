/** What the email field looks like to the reader, which the hint under it says in words and the button shows by its brightness. */
type EmailLook = 'empty' | 'partial' | 'valid' | 'invalid'

/** Everything the newsletter dialog remembers. */
interface NewsletterState {
  /** What the reader typed into the field. */
  readonly text: string
  /** Whether the reader has tried to go on, or left the field, with an address that is not whole: only then is it called wrong. */
  readonly isChecked: boolean
  /** Whether the address was sent, so that the dialog says thanks. */
  readonly isSubmitted: boolean
}

/** What the reader can do in the dialog. */
type NewsletterAction =
  | { readonly type: 'type'; readonly text: string }
  | { readonly type: 'check' }
  | { readonly type: 'submit' }
  | { readonly type: 'reset' }

/**
 * The shape of an address that is whole: something, an @, something, a dot and a last part of two letters or more. It is
 * a gate against a slip, not a proof that the mailbox exists.
 */
const WHOLE_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u

/** The state the dialog starts in: an empty field, nothing tried, nothing sent. */
export const EMPTY_NEWSLETTER_STATE: NewsletterState = {
  text: '',
  isChecked: false,
  isSubmitted: false,
}

/**
 * Says how the field looks: empty, on its way (typed, but not whole yet), whole, or wrong (not whole after the reader
 * tried to go on or left the field).
 *
 * The dialog calls it on every change, and the button's brightness, the hint and the field's `aria-invalid` follow it.
 *
 * @param state - The dialog's state.
 * @returns The look.
 *
 * @example
 * ```ts
 * emailLookOf({ text: 'ab', isChecked: false, isSubmitted: false }) // => 'partial'
 * emailLookOf({ text: 'ab', isChecked: true, isSubmitted: false }) // => 'invalid'
 * ```
 */
export function emailLookOf(state: NewsletterState): EmailLook {
  const text = state.text.trim()
  // Nothing typed yet
  if (text === '') {
    return 'empty'
  }
  // A whole address lights the button, whether or not the reader checked
  if (WHOLE_ADDRESS.test(text)) {
    return 'valid'
  }
  return state.isChecked ? 'invalid' : 'partial'
}

/**
 * Moves the dialog from one state to the next when the reader acts.
 *
 * Typing takes the "wrong" mark away so that a reader who is mending the address is not scolded while they type; a press
 * on the dim button or Enter in the field marks an address that is not whole as wrong; only a whole address is sent.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after.
 *
 * @example
 * ```ts
 * newsletterReducer(EMPTY_NEWSLETTER_STATE, { type: 'submit' }).isSubmitted // => false
 * ```
 */
export function newsletterReducer(
  state: NewsletterState,
  action: NewsletterAction,
): NewsletterState {
  // Each action has its own next state
  switch (action.type) {
    case 'type':
      return { ...state, text: action.text, isChecked: false }
    case 'check':
      return { ...state, isChecked: true }
    case 'submit':
      // Only a whole address is sent; anything else is marked wrong
      return emailLookOf(state) === 'valid'
        ? { ...state, isSubmitted: true }
        : { ...state, isChecked: true }
    case 'reset':
      return EMPTY_NEWSLETTER_STATE
  }
}

/** The words under the field for each look. */
const HINT_WORDS: Readonly<Record<EmailLook, string>> = {
  empty: 'The button lights once the field holds a whole address.',
  partial: 'Keep going: an address has a name, an @ and a domain.',
  valid: 'That looks like a whole address.',
  invalid:
    'That is not a whole address yet. It needs a name, an @ and a domain.',
}

/**
 * Says what is under the field for a look.
 *
 * @param look - The field's look.
 * @returns One sentence that says why the button is dim, or that it is ready.
 *
 * @example
 * ```ts
 * hintOf('valid') // => 'That looks like a whole address.'
 * ```
 */
export function hintOf(look: EmailLook): string {
  return HINT_WORDS[look]
}
