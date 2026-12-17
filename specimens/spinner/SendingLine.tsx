import { Button } from '@base-ui/react/button'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { SegmentedSpinner } from './SegmentedSpinner.tsx'
import {
  AGAIN_BUTTON_CLASS,
  CARD_CLASS,
  CONTROLS_CLASS,
  FAILED_MARK_CLASS,
  HEADING_CLASS,
  LINE_CLASS,
  ORDER_BUTTON_CLASS,
  ORDER_BUTTON_INSIDE_CLASS,
  ORDER_ROW_CLASS,
  PAGE_CLASS,
  SENT_MARK_CLASS,
  SPINNER_TURNING_CLASS,
  TOTAL_ROW_CLASS,
} from './sending-class-names.ts'
import {
  SEND_DELAY_MS,
  SEND_WORDS,
  initialSendState,
  sendReducer,
} from './sending-model.ts'
import { SendingKey } from './SendingKey.tsx'

/** The two ends the next send can come to, as the radio row offers them. */
const OUTCOME_CHOICES = [
  { value: 'taken', label: 'Order is taken' },
  { value: 'fails', label: 'Send fails' },
] as const

/** The lines of the made-up order: a name and a price in dollars. */
const ORDER_LINES = [
  { name: 'Linen apron', price: '$24.00' },
  { name: 'Clay mug, set of two', price: '$18.00' },
  { name: 'Delivery', price: '$4.00' },
] as const

/**
 * Spinner, Sending line under the button: the end of a made-up shop's order page. Pressing "Place order" sends the
 * order. The button stays where it is, dimmed and unable to send a second order, while a turning mark and a sentence
 * under its end say what is being sent. The send ends by itself: the order is taken, or the send fails and the button
 * lights again as "Try again". A line that is a live region says each change in words, and a control chooses how the
 * next send ends.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `spinner--sending-line-under-button`. The variant arrives closed: the form waits for a press, so that the first
 * screen is the page and the sending look is one press away, and a named state of the key. Started open
 * (`?state=open`), the send is already on its way.
 *
 * @param props - The state the specimen starts in: `closed` waits for a press, `open` is already sending.
 * @returns The fake shop's page with the order, the button, its line and the key of states.
 *
 * @example
 * ```tsx
 * <SendingLine initialState="closed" />
 * ```
 */
export default function SendingLine({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    sendReducer,
    initialState,
    initialSendState,
  )
  const words = SEND_WORDS[state.phase]
  const isSending = state.phase === 'sending'
  const isSent = state.phase === 'sent'
  // The send ends by itself, once, and a late end after a restart cannot reach a phase it does not belong to
  usePendingTask(
    isSending,
    () => {
      dispatch({ type: 'finish' })
    },
    SEND_DELAY_MS,
  )
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className={HEADING_CLASS}>Review your order</h1>
        <section aria-labelledby="order-heading" className={CARD_CLASS}>
          <h2
            className="mb-1 text-sm font-semibold text-neutral-50"
            id="order-heading"
          >
            Vetchquoll shop, order of 3 items
          </h2>
          <ul>
            {ORDER_LINES.map((line) => (
              <li className={ORDER_ROW_CLASS} key={line.name}>
                <span>{line.name}</span>
                <span>{line.price}</span>
              </li>
            ))}
          </ul>
          <p className={TOTAL_ROW_CLASS}>
            <span>Total</span>
            <span>$46.00</span>
          </p>
          <Button
            aria-busy={isSending ? true : undefined}
            className={ORDER_BUTTON_CLASS}
            data-specimen-start=""
            disabled={isSending || isSent}
            focusableWhenDisabled
            onClick={() => {
              dispatch({ type: 'send' })
            }}
          >
            <span className={ORDER_BUTTON_INSIDE_CLASS}>{words.button}</span>
          </Button>
          <p className={LINE_CLASS} role="status">
            {/* The mark stands in front of the sentence, and only the spinner turns */}
            {words.mark === 'spinner' ? (
              <SegmentedSpinner className={SPINNER_TURNING_CLASS} />
            ) : null}
            {words.mark === 'check' ? (
              <CheckIcon className={SENT_MARK_CLASS} />
            ) : null}
            {words.mark === 'error' ? (
              <ErrorIcon className={FAILED_MARK_CLASS} />
            ) : null}
            <span>{words.line}</span>
          </p>
        </section>
        <div className={CONTROLS_CLASS}>
          <RadioRow
            choices={OUTCOME_CHOICES}
            label="Next send"
            onChange={(value) => {
              dispatch({ type: 'outcome', willFail: value === 'fails' })
            }}
            value={state.willFail ? 'fails' : 'taken'}
          />
          {/* A taken order can be put again, so that the send can be watched once more */}
          {isSent ? (
            <button
              className={AGAIN_BUTTON_CLASS}
              onClick={() => {
                dispatch({ type: 'again' })
              }}
              type="button"
            >
              Start over
            </button>
          ) : null}
        </div>
        <SendingKey />
      </div>
    </AppScreen>
  )
}
