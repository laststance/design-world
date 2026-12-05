import type { SpecimenState } from '../../lib/specimen-states.ts'

/**
 * The three moments of the receipt step of a payment: it is still being made, it is ready to open, and the reader has
 * opened it. The dialog says the payment worked in every one of them, and only the words and the button change.
 */
type ReceiptPhase = 'pending' | 'ready' | 'opened'

/** What the receipt dialog keeps: the phase and nothing else, since every word and every look follows from it. */
interface ReceiptState {
  /** The moment the receipt step is in. */
  readonly phase: ReceiptPhase
}

/** What can happen to the receipt step. */
type ReceiptAction =
  /** The wait is over and the receipt exists. */
  | { readonly type: 'finish' }
  /** The reader pressed the button that opens the receipt. */
  | { readonly type: 'open' }
  /** The reader asked the specimen to run the wait again. */
  | { readonly type: 'restart' }

/** The words one phase shows: the sentence under the title, the line a screen reader hears, and the button's label. */
interface ReceiptWords {
  /** The sentence under the title: the payment is confirmed, and what is still running, if anything. */
  readonly lead: string
  /** The line of the live region: what the page is doing about the receipt right now. */
  readonly status: string
  /** The button's label, which names the wait while it lasts. */
  readonly button: string
}

/**
 * How long the pretend wait for the receipt lasts, in milliseconds: long enough to read the dimmed button and the
 * words under it, short enough that the reader sees the step end.
 */
export const RECEIPT_DELAY_MS = 6000

/**
 * The words of every phase as a table, so that no branch in the dialog chooses a sentence: the dialog reads the row of
 * its phase. The title never changes, since the payment worked in every phase.
 */
export const RECEIPT_WORDS: Readonly<Record<ReceiptPhase, ReceiptWords>> = {
  pending: {
    lead: 'Your order is paid and confirmed. One step is still running.',
    status: 'Preparing your receipt. This takes a few seconds.',
    button: 'Preparing your receipt…',
  },
  ready: {
    lead: 'Your order is paid and confirmed. Every step is done.',
    status: 'Your receipt is ready.',
    button: 'Open your receipt',
  },
  opened: {
    lead: 'Your order is paid and confirmed. Every step is done.',
    status: 'A real page opens the receipt here.',
    button: 'Open your receipt',
  },
}

/**
 * Gives the state the specimen starts in. With the dialog open the wait is on, which is what the still shows; with
 * nothing open the wait is already over, so a reader can see the end without waiting for it.
 *
 * The receipt specimen calls it once, when it first renders.
 *
 * @param initial - The state the specimen host hands it: `open` or `closed`.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialReceiptState('open') // => { phase: 'pending' }
 * initialReceiptState('closed') // => { phase: 'ready' }
 * ```
 */
export function initialReceiptState(initial: SpecimenState): ReceiptState {
  return { phase: initial === 'open' ? 'pending' : 'ready' }
}

/**
 * Moves the receipt step on. Each action is valid in one phase only, so a late timer or a press made in the wrong
 * moment changes nothing: the wait ends once, the receipt opens only when it exists, and a restart cannot cut a wait
 * that is running.
 *
 * The receipt specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it; the same object when the action does not apply.
 *
 * @example
 * ```ts
 * receiptReducer({ phase: 'pending' }, { type: 'finish' }) // => { phase: 'ready' }
 * receiptReducer({ phase: 'pending' }, { type: 'open' }) // => { phase: 'pending' }
 * ```
 */
export function receiptReducer(
  state: ReceiptState,
  action: ReceiptAction,
): ReceiptState {
  // Each action has the one phase it belongs to
  switch (action.type) {
    case 'finish':
      return state.phase === 'pending' ? { phase: 'ready' } : state
    case 'open':
      return state.phase === 'ready' ? { phase: 'opened' } : state
    case 'restart':
      return state.phase === 'pending' ? state : { phase: 'pending' }
  }
}
