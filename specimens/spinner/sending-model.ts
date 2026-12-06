import type { SpecimenState } from '../../lib/specimen-states.ts'

/**
 * The four moments of an order that is being sent: the form waits for a press, the send is on its way, the send was
 * taken, or the send failed and the button is live again.
 */
type SendPhase = 'ready' | 'sending' | 'sent' | 'failed'

/** What the order form keeps: the moment it is in, and how the next send will end. Every word and look follows. */
interface SendState {
  /** The moment the form is in. */
  readonly phase: SendPhase
  /** Whether the next send ends in a failure; the specimen's own control sets it. */
  readonly willFail: boolean
}

/** What can happen to the order form. */
type SendAction =
  /** The reader pressed the order button. */
  | { readonly type: 'send' }
  /** The pretend send ended and an answer came back. */
  | { readonly type: 'finish' }
  /** The reader asked the specimen to start over from a sent order. */
  | { readonly type: 'again' }
  /** The reader chose how the next send ends. */
  | { readonly type: 'outcome'; readonly willFail: boolean }

/** The words and the look of one phase: the button's label, the line under it and the mark in front of the line. */
interface SendWords {
  /** The order button's label. It names the order in every phase, so the button does not jump while it waits. */
  readonly button: string
  /** The line under the button's end; empty while nothing is happening. */
  readonly line: string
  /** The mark in front of the line, or `none` for a line with no mark. */
  readonly mark: 'spinner' | 'check' | 'error' | 'none'
}

/**
 * How long the pretend send lasts, in milliseconds: long enough to read the dimmed button and the line under it,
 * short enough that the reader sees the send end.
 */
export const SEND_DELAY_MS = 5000

/**
 * The words of every phase as a table, so that no branch in the page chooses a sentence: the page reads the row of its
 * phase. The button keeps its label while it waits; only its look and the line under it change.
 */
export const SEND_WORDS: Readonly<Record<SendPhase, SendWords>> = {
  ready: { button: 'Place order', line: '', mark: 'none' },
  sending: {
    button: 'Place order',
    line: 'Sending your order…',
    mark: 'spinner',
  },
  sent: {
    button: 'Order placed',
    line: 'Order sent. A receipt is on its way.',
    mark: 'check',
  },
  failed: {
    button: 'Try again',
    line: 'Could not send your order. Nothing was charged.',
    mark: 'error',
  },
}

/**
 * Gives the state the specimen starts in. With the specimen closed, which is how the variant arrives (its `stillState`),
 * the form waits for a press: the first screen is the page, and the sending look is one press away and a named state
 * of the key. With the specimen open (`?state=open`) the send is already on its way, the look that an address can ask
 * for.
 *
 * The specimen calls it once, when it first renders.
 *
 * @param initial - The state the specimen host hands it: `open` or `closed`.
 * @returns The state to start in.
 *
 * @example
 * ```ts
 * initialSendState('open') // => { phase: 'sending', willFail: false }
 * initialSendState('closed') // => { phase: 'ready', willFail: false }
 * ```
 */
export function initialSendState(initial: SpecimenState): SendState {
  return { phase: initial === 'open' ? 'sending' : 'ready', willFail: false }
}

/**
 * Moves the order form from one moment to the next. A press on the button while a send is running or after it was
 * taken changes nothing, which is what keeps a second order from being sent.
 *
 * @param state - The form as it is.
 * @param action - What happened.
 * @returns The form as it is after, or the same object when nothing changes.
 *
 * @example
 * ```ts
 * sendReducer({ phase: 'sending', willFail: false }, { type: 'send' }) // => { phase: 'sending', willFail: false }
 * ```
 */
export function sendReducer(state: SendState, action: SendAction): SendState {
  // Each action is read against the moment the form is in
  switch (action.type) {
    case 'send':
      // Only a form that waits, or one whose send failed, takes a press
      return state.phase === 'ready' || state.phase === 'failed'
        ? { ...state, phase: 'sending' }
        : state
    case 'finish':
      // An answer that comes when no send is running is a late one and changes nothing
      if (state.phase !== 'sending') {
        return state
      }
      return { ...state, phase: state.willFail ? 'failed' : 'sent' }
    case 'again':
      return { ...state, phase: 'ready' }
    case 'outcome':
      return { ...state, willFail: action.willFail }
  }
}
