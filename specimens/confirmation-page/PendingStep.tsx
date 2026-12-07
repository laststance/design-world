import { Button } from '@base-ui/react/button'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BACKDROP_BAR_CLASS,
  BACKDROP_CLASS,
  BADGE_CLASS,
  BAR_CLASS,
  BUTTON_CLASS,
  BUTTON_INSIDE_CLASS,
  CARD_CLASS,
  LEAD_CLASS,
  RESTART_CLASS,
  RING_CLASS,
  STAGE_CLASS,
  STATUS_CLASS,
  TITLE_CLASS,
} from './pending-class-names.ts'
import { PendingKey } from './PendingKey.tsx'
import {
  RECEIPT_DELAY_MS,
  RECEIPT_WORDS,
  initialReceiptState,
  receiptReducer,
} from './receipt-model.ts'

/**
 * Paid, next step pending: a confirmation card over a faded checkout. It says the payment worked at once, and its one
 * button stays dimmed, with a ring that turns and words that name the wait, until the receipt is ready; then the button
 * lights and opens it. A dimmed button still takes the keyboard (it is `aria-disabled`, not `disabled`), so a screen
 * reader finds it and hears that it is busy, and a live line under it says each change once.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `confirmation-page--confirmed-dialog-pending-step`. Started open, the wait is on (which the still shows); started
 * closed, the receipt is ready. A control of the specimen's own runs the wait again.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the card and the key of states.
 *
 * @example
 * ```tsx
 * <PendingStep initialState="open" />
 * ```
 */
export default function PendingStep({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    receiptReducer,
    initialState,
    initialReceiptState,
  )
  const cardButton = useRef<HTMLButtonElement>(null)
  const isPending = state.phase === 'pending'
  const words = RECEIPT_WORDS[state.phase]
  // The wait ends by itself, once, and a late end after a restart cannot reach a phase it does not belong to
  usePendingTask(
    isPending,
    () => {
      dispatch({ type: 'finish' })
    },
    RECEIPT_DELAY_MS,
  )
  return (
    <AppScreen>
      <div className="flex flex-col">
        <header className={BAR_CLASS}>
          <h1 className="text-base font-semibold text-neutral-50">
            Studio plan checkout
          </h1>
          <Button
            className={RESTART_CLASS}
            disabled={isPending}
            onClick={() => {
              // The control goes dim as it is pressed, so the focus moves to the card's button first
              cardButton.current?.focus()
              dispatch({ type: 'restart' })
            }}
          >
            Run the wait again
          </Button>
        </header>
        <div className={STAGE_CLASS}>
          <div aria-hidden="true" className={BACKDROP_CLASS} inert>
            <span className={BACKDROP_BAR_CLASS} />
            <span className={`${BACKDROP_BAR_CLASS} w-2/3`} />
            <span className={`${BACKDROP_BAR_CLASS} h-24`} />
          </div>
          <section
            aria-describedby="receipt-lead"
            aria-labelledby="receipt-title"
            className={CARD_CLASS}
            data-open=""
            data-specimen-overlay=""
            role="dialog"
          >
            <span aria-hidden="true" className={BADGE_CLASS}>
              <svg
                className="size-6"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
                viewBox="0 0 24 24"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <h2 className={TITLE_CLASS} id="receipt-title">
              Payment received
            </h2>
            <p className={LEAD_CLASS} id="receipt-lead">
              {words.lead}
            </p>
            <Button
              aria-busy={isPending ? true : undefined}
              aria-labelledby="receipt-button-label"
              className={BUTTON_CLASS}
              data-specimen-start=""
              disabled={isPending}
              focusableWhenDisabled
              onClick={() => {
                dispatch({ type: 'open' })
              }}
              ref={cardButton}
            >
              <span className={BUTTON_INSIDE_CLASS}>
                {/* The ring turns only while the wait lasts */}
                {isPending ? (
                  <span aria-hidden="true" className={RING_CLASS} />
                ) : null}
                <span id="receipt-button-label">{words.button}</span>
              </span>
            </Button>
            <p
              className={STATUS_CLASS}
              data-open-by-design="the entry is the wait itself: the card arrives while the receipt is being made, as the payment's own next step"
              role="status"
            >
              {words.status}
            </p>
          </section>
        </div>
        <div className="px-4 pb-8">
          <PendingKey />
        </div>
      </div>
    </AppScreen>
  )
}
