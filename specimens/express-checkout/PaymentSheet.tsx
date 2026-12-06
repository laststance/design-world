import { Collapsible } from '@base-ui/react/collapsible'
import { Dialog } from '@base-ui/react/dialog'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useEffect, useId, useRef } from 'react'
import type { Dispatch, ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  AMOUNT_TEXT,
  FIRST_WALLET,
  METHODS,
  OTHER_WALLETS,
  emailErrorOf,
  payLabelOf,
  receiptOf,
} from './checkout-model.ts'
import type { CheckoutAction, CheckoutState } from './checkout-model.ts'
import {
  CHECKOUT_AVATAR_CLASS,
  CHECKOUT_CLOSE_CLASS,
  CHECKOUT_DIVIDER_CLASS,
  CHECKOUT_DONE_CLASS,
  CHECKOUT_DONE_MARK_CLASS,
  CHECKOUT_ERROR_CLASS,
  CHECKOUT_FIELD_CLASS,
  CHECKOUT_FOOT_CLASS,
  CHECKOUT_FOOTNOTE_CLASS,
  CHECKOUT_HEAD_CLASS,
  CHECKOUT_LABEL_CLASS,
  CHECKOUT_METHOD_CLASS,
  CHECKOUT_METHODS_CLASS,
  CHECKOUT_MORE_CLASS,
  CHECKOUT_MORE_PANEL_CLASS,
  CHECKOUT_MORE_PANEL_SUBJECT,
  CHECKOUT_PAY_CLASS,
  CHECKOUT_RADIO_DOT_CLASS,
  CHECKOUT_RADIO_MARK_CLASS,
  CHECKOUT_SPINNER_CLASS,
  CHECKOUT_STATUS_CLASS,
} from './class-names.ts'
import { WalletButton } from './WalletButton.tsx'

/** What {@link PaymentSheet} draws. */
interface PaymentSheetProps {
  /** What the sheet knows. */
  readonly state: CheckoutState
  /** Sends what the reader did to the sheet's rules. */
  readonly dispatch: Dispatch<CheckoutAction>
}

/**
 * Writes the sentence that says where the payment is, for the live region above the Pay button.
 *
 * @param state - The sheet's state.
 * @returns The sentence, or an empty string while nothing is paid.
 *
 * @example
 * ```ts
 * statusOf({ ...initialCheckoutState(), phase: 'paying', paidWith: 'Marlow Pay' }) // => 'Paying £5.00 with Marlow Pay.'
 * ```
 */
function statusOf(state: CheckoutState): string {
  // Only a payment that is on its way has a sentence to say
  return state.phase === 'paying'
    ? `Paying ${AMOUNT_TEXT} with ${state.paidWith}.`
    : ''
}

/**
 * What stands inside the sheet's popup. While the reader chooses: the round picture, the title and the sum, the first
 * wallet's one-tap button, "See more" with the other wallets, a divider that says "Pay with", the email field, the saved
 * ways to pay and, at the foot, the Pay button with a footnote. The sum is written before the button, in the sentence under
 * the title. When the payment is done: a mark, "Thank you", the receipt and a Done button.
 *
 * The specimen draws it inside the popup of its dialog; the title, the description and the close button belong to that
 * dialog.
 *
 * @param props - The sheet's state and the dispatcher.
 * @returns The content of the sheet.
 *
 * @example
 * ```tsx
 * <Dialog.Popup><PaymentSheet dispatch={dispatch} state={initialCheckoutState()} /></Dialog.Popup>
 * ```
 */
export function PaymentSheet({
  state,
  dispatch,
}: PaymentSheetProps): ReactElement {
  const emailId = useId()
  const errorId = useId()
  const emailField = useRef<HTMLInputElement>(null)
  const doneButton = useRef<HTMLButtonElement>(null)
  const isBusy = state.phase === 'paying'
  const isPaid = state.phase === 'paid'

  // The button that took the press is gone once the payment is done: the keyboard moves to Done
  useEffect(() => {
    // Only a finished payment has a Done button to move to
    if (isPaid) {
      doneButton.current?.focus()
    }
  }, [isPaid])

  /** Presses Pay: the field with a fault takes the focus, so that the reader mends it where they are. */
  function pay(): void {
    const hasFault = emailErrorOf(state.email) !== ''
    dispatch({ type: 'pay' })
    // The sheet keeps the reader where the fault is
    if (hasFault) {
      emailField.current?.focus()
    }
  }

  // The thank-you: a mark, the words and the way out
  if (isPaid) {
    return (
      <div className="flex flex-col items-center gap-3 pb-2 text-center">
        <span aria-hidden="true" className={CHECKOUT_DONE_MARK_CLASS}>
          <CheckIcon className="size-8" />
        </span>
        <Dialog.Title className="text-xl font-semibold">Thank you</Dialog.Title>
        <Dialog.Description className="text-base text-neutral-800">
          {receiptOf(state)} You will see a thank-you page next.
        </Dialog.Description>
        <Dialog.Close
          className={CHECKOUT_DONE_CLASS}
          data-specimen-start=""
          ref={doneButton}
        >
          <span>Done</span>
        </Dialog.Close>
      </div>
    )
  }

  return (
    <>
      <div className={CHECKOUT_HEAD_CLASS}>
        <span aria-hidden="true" className={CHECKOUT_AVATAR_CLASS}>
          TW
        </span>
        <Dialog.Close
          aria-label="Close"
          className={CHECKOUT_CLOSE_CLASS}
          data-specimen-start=""
        >
          <svg
            aria-hidden="true"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2.4"
            viewBox="0 0 24 24"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Dialog.Close>
        <Dialog.Title className="mt-2 text-xl font-semibold">
          Support Thistle Works
        </Dialog.Title>
        <Dialog.Description className="text-sm text-neutral-700">
          You will be charged {AMOUNT_TEXT}.
        </Dialog.Description>
      </div>

      <div className="mt-4 flex flex-col gap-1">
        <WalletButton
          isBusy={isBusy}
          onPress={(wallet) => {
            dispatch({ type: 'wallet', wallet })
          }}
          wallet={FIRST_WALLET}
        />
        <Collapsible.Root
          onOpenChange={() => {
            dispatch({ type: 'toggle-more' })
          }}
          open={state.isMoreOpen}
        >
          <Collapsible.Trigger className={CHECKOUT_MORE_CLASS}>
            <span>See more</span>
            <svg
              aria-hidden="true"
              className={`size-4 ${state.isMoreOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.2"
              viewBox="0 0 24 24"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </Collapsible.Trigger>
          <Collapsible.Panel
            className={CHECKOUT_MORE_PANEL_CLASS}
            {...CHECKOUT_MORE_PANEL_SUBJECT}
          >
            <div className="flex flex-col gap-2 px-1 pt-1 pb-2">
              {OTHER_WALLETS.map((wallet) => (
                <WalletButton
                  isBusy={isBusy}
                  key={wallet.id}
                  onPress={(chosen) => {
                    dispatch({ type: 'wallet', wallet: chosen })
                  }}
                  wallet={wallet}
                />
              ))}
              <p className="text-center text-xs text-neutral-700">
                Wallets that this device cannot use are not shown.
              </p>
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>
      </div>

      <div className={`${CHECKOUT_DIVIDER_CLASS} mt-2`}>
        <span aria-hidden="true" className="h-px flex-1 bg-neutral-300" />
        <span>Pay with</span>
        <span aria-hidden="true" className="h-px flex-1 bg-neutral-300" />
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <label className={CHECKOUT_LABEL_CLASS} htmlFor={emailId}>
          Email
        </label>
        <input
          aria-describedby={state.emailError === '' ? undefined : errorId}
          aria-invalid={state.emailError !== ''}
          autoComplete="off"
          className={CHECKOUT_FIELD_CLASS}
          id={emailId}
          inputMode="email"
          onChange={(event) => {
            dispatch({ type: 'email', email: event.target.value })
          }}
          ref={emailField}
          type="email"
          value={state.email}
        />
        {/* The sentence stands only while the field is wrong, and is tied to it by aria-describedby */}
        {state.emailError === '' ? null : (
          <p className={CHECKOUT_ERROR_CLASS} id={errorId}>
            {state.emailError}
          </p>
        )}
      </div>

      <RadioGroup
        aria-label="Saved way to pay"
        className={`${CHECKOUT_METHODS_CLASS} mt-4`}
        onValueChange={(value) => {
          const picked = METHODS.find((method) => method.id === value)
          // A value that is none of the saved ways changes nothing
          if (picked !== undefined) {
            dispatch({ type: 'method', method: picked.id })
          }
        }}
        value={state.method}
      >
        {METHODS.map((method) => (
          <Radio.Root
            className={CHECKOUT_METHOD_CLASS}
            key={method.id}
            value={method.id}
          >
            <span aria-hidden="true" className={CHECKOUT_RADIO_MARK_CLASS}>
              <Radio.Indicator className={CHECKOUT_RADIO_DOT_CLASS} />
            </span>
            <span>{method.name}</span>
          </Radio.Root>
        ))}
      </RadioGroup>

      <div className={CHECKOUT_FOOT_CLASS}>
        <p
          className={CHECKOUT_STATUS_CLASS}
          data-checkout-status=""
          role="status"
        >
          {statusOf(state)}
        </p>
        <button
          aria-busy={isBusy}
          className={CHECKOUT_PAY_CLASS}
          onClick={pay}
          type="button"
        >
          {/* The arc turns while the payment is on its way */}
          {isBusy ? (
            <span aria-hidden="true" className={CHECKOUT_SPINNER_CLASS} />
          ) : null}
          <span>{payLabelOf(state.phase)}</span>
        </button>
        <p className={CHECKOUT_FOOTNOTE_CLASS}>
          Payment is handled by Quillmere Payments. After paying you will see a
          thank-you page.
        </p>
      </div>
    </>
  )
}
