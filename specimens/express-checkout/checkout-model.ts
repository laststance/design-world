/** The sum the page asks for, written the way every line of the sheet writes it. */
export const AMOUNT_TEXT = '£5.00'

/** How long the made-up payment takes to go through, in milliseconds. */
export const PAYMENT_DELAY_MS = 1200

/** A wallet the buyer can pay with: its id and its name. */
export interface Wallet {
  readonly id: 'quillmere' | 'marlow'
  readonly name: string
}

/** The wallet whose button stands first, with the saved card named on it. */
export const FIRST_WALLET: Wallet = {
  id: 'quillmere',
  name: 'Quillmere Wallet',
}

/** The other wallets that work on this device: they stand behind "See more". */
export const OTHER_WALLETS: readonly Wallet[] = [
  { id: 'marlow', name: 'Ploverpip Pay' },
]

/** The last four digits of the made-up saved card. Not a real number. */
export const SAVED_CARD_LAST_FOUR = '0000'

/** The two saved ways to pay without a wallet. */
export const METHODS = [
  { id: 'card', name: `Saved card ending ${SAVED_CARD_LAST_FOUR}` },
  { id: 'bank', name: 'Bank transfer' },
] as const

/** The id of one saved way to pay. */
type MethodId = (typeof METHODS)[number]['id']

/** Where the payment is: being chosen, on its way, or done. */
type Phase = 'choosing' | 'paying' | 'paid'

/** Everything the sheet knows. */
export interface CheckoutState {
  /** Where the payment is. */
  readonly phase: Phase
  /** Whether the other wallets are shown. */
  readonly isMoreOpen: boolean
  /** What the reader wrote in the email field. */
  readonly email: string
  /** The sentence under the email field while it is wrong, or an empty string. */
  readonly emailError: string
  /** The saved way to pay that is chosen. */
  readonly method: MethodId
  /** The words that say how the payment was made, once it is on its way. */
  readonly paidWith: string
}

/** What happens to the sheet. */
export type CheckoutAction =
  | { readonly type: 'toggle-more' }
  | { readonly type: 'email'; readonly email: string }
  | { readonly type: 'method'; readonly method: MethodId }
  | { readonly type: 'wallet'; readonly wallet: Wallet }
  | { readonly type: 'pay' }
  | { readonly type: 'finish' }
  | { readonly type: 'reset' }

/**
 * Makes the state the sheet first appears in: nothing paid, the saved card chosen, the other wallets folded away.
 *
 * The specimen calls it when it starts and each time the sheet is opened again.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialCheckoutState().method // => 'card'
 * ```
 */
export function initialCheckoutState(): CheckoutState {
  return {
    phase: 'choosing',
    isMoreOpen: false,
    email: '',
    emailError: '',
    method: 'card',
    paidWith: '',
  }
}

/** What an address must look like to be taken: something, an at sign, something, a dot and something. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u

/**
 * Judges the email field: it is empty, wrong, or fine. The sentence says what is wrong and what to write.
 *
 * The reducer calls it when the reader presses Pay.
 *
 * @param email - What the reader wrote.
 * @returns The sentence for the field, or an empty string when the address is fine.
 *
 * @example
 * ```ts
 * emailErrorOf('') // => 'Enter your email address.'
 * emailErrorOf('ines@') // => 'Enter an address like name@example.com.'
 * emailErrorOf('ines@example.com') // => ''
 * ```
 */
export function emailErrorOf(email: string): string {
  const trimmed = email.trim()
  // An empty field gets its own words: it was left, not misspelt
  if (trimmed === '') {
    return 'Enter your email address.'
  }
  return EMAIL_SHAPE.test(trimmed)
    ? ''
    : 'Enter an address like name@example.com.'
}

/**
 * Finds the name of a saved way to pay.
 *
 * @param method - The way's id.
 * @returns Its name.
 *
 * @example
 * ```ts
 * methodName('bank') // => 'Bank transfer'
 * ```
 */
export function methodName(method: MethodId): string {
  return METHODS.find((candidate) => candidate.id === method)?.name ?? ''
}

/**
 * The rules of the sheet: a wallet button pays at once, Pay checks the email first, the other wallets open and fold, and a
 * finished payment ends in the thank-you.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * checkoutReducer(initialCheckoutState(), { type: 'pay' }).emailError // => 'Enter your email address.'
 * ```
 */
export function checkoutReducer(
  state: CheckoutState,
  action: CheckoutAction,
): CheckoutState {
  // A payment that is on its way takes no other press: only its end counts
  if (state.phase === 'paying' && action.type !== 'finish') {
    return state
  }
  // Each action changes its own part of the state
  switch (action.type) {
    case 'toggle-more':
      return { ...state, isMoreOpen: !state.isMoreOpen }
    case 'email':
      // Writing again takes the complaint away: the reader is mending it
      return { ...state, email: action.email, emailError: '' }
    case 'method':
      return { ...state, method: action.method }
    case 'wallet':
      // One tap pays: the wallet already holds the address and the card, so no email is asked
      return {
        ...state,
        phase: 'paying',
        emailError: '',
        paidWith: action.wallet.name,
      }
    case 'pay': {
      const emailError = emailErrorOf(state.email)
      // The sheet keeps the reader where the fault is
      if (emailError !== '') {
        return { ...state, emailError }
      }
      return {
        ...state,
        phase: 'paying',
        emailError: '',
        paidWith: methodName(state.method),
      }
    }
    case 'finish':
      return { ...state, phase: 'paid' }
    case 'reset':
      return initialCheckoutState()
  }
}

/**
 * Writes the label of the Pay button for a phase: it names the action, then says it is on its way, then that it is done.
 *
 * @param phase - Where the payment is.
 * @returns The words.
 *
 * @example
 * ```ts
 * payLabelOf('choosing') // => 'Pay £5.00'
 * ```
 */
export function payLabelOf(phase: Phase): string {
  // The button changes its words with the payment, so a reader hears where it is
  switch (phase) {
    case 'choosing':
      return `Pay ${AMOUNT_TEXT}`
    case 'paying':
      return 'Paying…'
    case 'paid':
      return 'Paid'
  }
}

/**
 * Writes the line of the thank-you that says what was paid and how.
 *
 * @param state - The sheet's state.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * receiptOf({ ...initialCheckoutState(), paidWith: 'Ploverpip Pay' }) // => '£5.00 paid with Ploverpip Pay.'
 * ```
 */
export function receiptOf(state: CheckoutState): string {
  return `${AMOUNT_TEXT} paid with ${state.paidWith}.`
}
