import { memo } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  AMOUNT_TEXT,
  FIRST_WALLET,
  METHODS,
  OTHER_WALLETS,
} from './checkout-model.ts'
import {
  CHECKOUT_DONE_MARK_CLASS,
  CHECKOUT_ERROR_CLASS,
  CHECKOUT_PINNED_WALLET_FOCUS_CLASS,
  CHECKOUT_PINNED_WALLET_HOVER_CLASS,
  CHECKOUT_PINNED_WALLET_PRESS_CLASS,
  CHECKOUT_SAMPLE_CARD_CLASS,
} from './class-names.ts'
import { SavedCardDigits, WalletMark } from './WalletButton.tsx'

/** The look every sample of the wallet button shares: the real button's shape, without its pointer and keyboard answers. */
const SAMPLE_WALLET_CLASS =
  'flex min-h-14 w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-neutral-800 px-4 py-2 text-base font-medium text-white'

/** What {@link SampleWallet} draws. */
interface SampleWalletProps {
  /** Extra classes that hold the look on: a lighter fill, a ring, a darker shade or a dim. */
  readonly pinned: string
}

/**
 * The first wallet's button held in one look, for the key: the same words and mark as the real one, with the look held on
 * by plain classes instead of by the pointer, the keyboard or a press. It is a drawing, so it takes no focus.
 *
 * @param props - The classes that pin the look.
 * @returns The sample button.
 *
 * @example
 * ```tsx
 * <SampleWallet pinned="bg-neutral-700" />
 * ```
 */
function SampleWallet({ pinned }: SampleWalletProps): ReactElement {
  return (
    <span className={`${SAMPLE_WALLET_CLASS} ${pinned}`}>
      <WalletMark />
      <span>{FIRST_WALLET.name}</span>
      <SavedCardDigits />
    </span>
  )
}

/** The states of the express checkout, named. The sheet above is the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'wallet-rest',
    name: 'Wallet button at rest',
    description:
      'Dark and wide, first on the sheet. It names the wallet and shows the saved card it will use.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <SampleWallet pinned="" />
      </span>
    ),
  },
  {
    id: 'wallet-hover',
    name: 'Wallet button, hover',
    description:
      'The pointer is over the button: its fill gets a shade lighter. A touch screen has no hover.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <SampleWallet pinned={CHECKOUT_PINNED_WALLET_HOVER_CLASS} />
      </span>
    ),
  },
  {
    id: 'wallet-focus',
    name: 'Wallet button, focus',
    description:
      'The keyboard is on the button: a dark outline stands off it. Enter or Space pays at once.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <SampleWallet pinned={CHECKOUT_PINNED_WALLET_FOCUS_CLASS} />
      </span>
    ),
  },
  {
    id: 'wallet-press',
    name: 'Wallet button, press',
    description:
      'A mouse button or a finger is down on the button: it turns darker while it is held.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <SampleWallet pinned={CHECKOUT_PINNED_WALLET_PRESS_CLASS} />
      </span>
    ),
  },
  {
    id: 'see-more-open',
    name: 'See more, open',
    description:
      'The chevron turns up and the other wallets that work on this device stand under the button.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <span className="flex items-center justify-center gap-1 text-sm font-medium text-blue-700">
          See more
          <ChevronDownIcon className="size-4 rotate-180" />
        </span>
        <span className="flex min-h-12 items-center justify-center gap-3 rounded-lg border border-neutral-400 text-base font-medium">
          <WalletMark />
          {OTHER_WALLETS[0]?.name}
        </span>
      </span>
    ),
  },
  {
    id: 'email-error',
    name: 'Email, wrong',
    description:
      'The field has a red border and a sentence under it that says what to write. It is tied to the field, and the field takes the focus.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <span className="flex h-12 w-full items-center rounded-lg border border-red-700 bg-white px-3 text-base text-neutral-900">
          ines@
        </span>
        <span className={CHECKOUT_ERROR_CLASS}>
          Enter an address like name@example.com.
        </span>
      </span>
    ),
  },
  {
    id: 'method-chosen',
    name: 'Saved method, chosen',
    description:
      'The row that is chosen has a dark border and a filled mark. Arrow keys move between the rows.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        {METHODS.map((method, index) => (
          <span
            className={`flex min-h-12 items-center gap-3 rounded-lg border bg-neutral-100 px-3 text-sm ${index === 0 ? 'border-neutral-900' : 'border-transparent'}`}
            key={method.id}
          >
            <span className="flex size-5 items-center justify-center rounded-full border-2 border-neutral-500">
              {index === 0 ? (
                <span className="size-2.5 rounded-full bg-neutral-900" />
              ) : null}
            </span>
            {method.name}
          </span>
        ))}
      </span>
    ),
  },
  {
    id: 'paying',
    name: 'Pay, on its way',
    description:
      'The button says Paying, an arc turns inside it, and a second press does nothing. The sentence above it says how.',
    sample: (
      <span className={CHECKOUT_SAMPLE_CARD_CLASS}>
        <span className="flex h-12 items-center justify-center gap-2 rounded-full bg-neutral-950 text-base font-semibold text-white opacity-70">
          <span className="size-4 rounded-full border-2 border-white/40 border-t-white" />
          Paying…
        </span>
      </span>
    ),
  },
  {
    id: 'paid',
    name: 'Paid',
    description: `The sheet turns into a thank-you: a mark, the receipt (${AMOUNT_TEXT} paid with the way chosen) and a Done button.`,
    sample: (
      <span className={`${CHECKOUT_SAMPLE_CARD_CLASS} items-center`}>
        <span className={CHECKOUT_DONE_MARK_CLASS}>
          <CheckIcon className="size-8" />
        </span>
        <span className="text-base font-semibold">Thank you</span>
      </span>
    ),
  },
]

/**
 * The key of the express checkout's states: a list with a held picture of each look beside its name and a sentence. The
 * sheet above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised. The specimen draws it on the page behind the sheet.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <CheckoutKey />
 * ```
 */
export const CheckoutKey = memo(function CheckoutKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the sheet, held still and named. Open the sheet with Support, then press a wallet, See more, a saved way or Pay to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
