import { Dialog } from '@base-ui/react/dialog'
import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { usePendingTask } from '../shared/use-pending-task.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  AMOUNT_TEXT,
  PAYMENT_DELAY_MS,
  checkoutReducer,
  initialCheckoutState,
} from './checkout-model.ts'
import { CheckoutKey } from './CheckoutKey.tsx'
import {
  CHECKOUT_BACKDROP_CLASS,
  CHECKOUT_OPEN_CLASS,
  CHECKOUT_PAGE_CLASS,
  CHECKOUT_POPUP_CLASS,
} from './class-names.ts'
import { PaymentSheet } from './PaymentSheet.tsx'

/** The id of the button that opens the sheet, so that focus goes back to it when the sheet closes. */
const OPEN_BUTTON_ID = 'support-open'

/** The made-up recent supporters of the page behind the sheet: no names and no addresses, only what they gave. */
const RECENT_SUPPORTERS = [
  'A supporter gave £5.00 and wrote "Thank you for the pruning notes."',
  'A supporter gave £10.00.',
  'A supporter gave £5.00 and wrote "The seed tray is lovely."',
] as const

/**
 * Express checkout, wallet-first payment modal: a made-up support page with a "Support" button that opens a payment sheet.
 * The sheet puts the first wallet's one-tap button at the top with the saved card on it, folds the other wallets behind
 * "See more", then offers an email field and a saved way to pay under a divider that says "Pay with", with one Pay button
 * whose sum is written above it. A wallet button pays at once, Pay checks the email first, and a payment on its way takes no
 * second press. It ends in a thank-you. Nothing is sent or charged. Escape and the close button close the sheet and focus
 * returns to the button that opened it. A key on the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `express-checkout--wallet-first-payment-modal`.
 *
 * @param props - The state the specimen starts in: `open` has the sheet open.
 * @returns The fake application with its page, its sheet and its key.
 *
 * @example
 * ```tsx
 * <WalletFirstModal initialState="open" />
 * ```
 */
export default function WalletFirstModal({
  initialState,
}: SpecimenProps): ReactElement {
  const [isOpen, setIsOpen] = useState(initialState === 'open')
  const [state, dispatch] = useReducer(
    checkoutReducer,
    undefined,
    initialCheckoutState,
  )
  // The made-up payment goes through after a moment, as a real one does
  usePendingTask(
    state.phase === 'paying',
    () => {
      dispatch({ type: 'finish' })
    },
    PAYMENT_DELAY_MS,
  )

  return (
    <Dialog.Root
      onOpenChange={(nextIsOpen) => {
        setIsOpen(nextIsOpen)
        // A sheet that is opened again starts from its first state, with nothing paid
        if (nextIsOpen) {
          dispatch({ type: 'reset' })
        }
      }}
      open={isOpen}
      triggerId={OPEN_BUTTON_ID}
    >
      <AppScreen inert={isOpen}>
        <div className={CHECKOUT_PAGE_CLASS}>
          <header className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold text-neutral-50">
              Chertwhorl Works
            </h1>
            <p className="text-sm text-neutral-300">7 supporters</p>
          </header>
          <p className="max-w-[30rem] text-base text-neutral-200">
            A small maker of garden tools. Your support pays for the next batch
            of seed trays.
          </p>
          <Dialog.Trigger
            className={CHECKOUT_OPEN_CLASS}
            data-specimen-start=""
            id={OPEN_BUTTON_ID}
          >
            <span>Support {AMOUNT_TEXT}</span>
          </Dialog.Trigger>
          <section aria-labelledby="recent-heading">
            <h2
              className="text-base font-semibold text-neutral-50"
              id="recent-heading"
            >
              Recent supporters
            </h2>
            <ul className="mt-2 flex list-none flex-col gap-2 p-0 text-sm text-neutral-200">
              {RECENT_SUPPORTERS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
          <CheckoutKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={CHECKOUT_BACKDROP_CLASS} />
        <Dialog.Popup
          className={CHECKOUT_POPUP_CLASS}
          data-covers-by-design="the variant is the payment modal itself, and its open card lies over the page it pays for"
          data-specimen-overlay=""
        >
          <PaymentSheet dispatch={dispatch} state={state} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
