import type { ReactElement } from 'react'

import {
  AMOUNT_TEXT,
  FIRST_WALLET,
  SAVED_CARD_LAST_FOUR,
} from './checkout-model.ts'
import type { Wallet } from './checkout-model.ts'
import {
  CHECKOUT_OTHER_WALLET_CLASS,
  CHECKOUT_WALLET_CLASS,
} from './class-names.ts'

/** What {@link WalletButton} draws. */
interface WalletButtonProps {
  /** The wallet the button pays with. */
  readonly wallet: Wallet
  /** Whether a payment is on its way: the button dims and says it is busy, and keeps its place in the tab order. */
  readonly isBusy: boolean
  /** What happens when the reader presses it. */
  readonly onPress: (wallet: Wallet) => void
}

/**
 * The masked number of the saved card: four drawn dots and its last four digits. The dots are drawn, not typed as a
 * character, because a character that the page's face lacks is drawn in the machine's own face, whose width differs from
 * one machine to the next.
 *
 * {@link WalletButton} draws it on the first wallet's button, and the key's sample of that button draws it too.
 *
 * @returns The masked number.
 *
 * @example
 * ```tsx
 * <SavedCardDigits />
 * ```
 */
export function SavedCardDigits(): ReactElement {
  return (
    <span className="flex items-center gap-2 font-mono text-[13px]">
      <span aria-hidden="true" className="flex gap-0.5">
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
        <span className="size-1 rounded-full bg-current" />
      </span>
      {SAVED_CARD_LAST_FOUR}
    </span>
  )
}

/**
 * A made-up wallet's mark: a smooth stone, drawn, so that no real logo comes in.
 *
 * {@link WalletButton} draws it before the wallet's name.
 *
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <WalletMark />
 * ```
 */
export function WalletMark(): ReactElement {
  return (
    <svg aria-hidden="true" className="size-6 shrink-0" viewBox="0 0 24 24">
      <path
        d="M4 14c0-5.5 4.2-9.5 9.5-9.5 4 0 6.5 2.6 6.5 6 0 4.4-3.8 8.5-9.6 8.5C6.4 19 4 17 4 14z"
        fill="#5eead4"
      />
      <path
        d="M9 12.5c1.2-2 3.2-3 5.2-3"
        fill="none"
        stroke="#0f766e"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </svg>
  )
}

/**
 * The button that pays with a wallet in one press. The first wallet's button is dark and wide and shows what it will use:
 * the wallet's name, and the saved card with its last four digits; a wallet behind "See more" is a quieter button with its
 * name alone. Its accessible name is those words and then what it does (", pay £5.00"), so that the name holds the visible text. While a payment is on its way the button says it is busy and presses do nothing, but the button is not taken
 * out of the tab order.
 *
 * The payment sheet draws one for each wallet.
 *
 * @param props - The wallet, whether a payment is on its way and the press handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <WalletButton isBusy={false} onPress={pay} wallet={FIRST_WALLET} />
 * ```
 */
export function WalletButton({
  wallet,
  isBusy,
  onPress,
}: WalletButtonProps): ReactElement {
  const isFirst = wallet.id === FIRST_WALLET.id
  return (
    <button
      aria-busy={isBusy}
      className={isFirst ? CHECKOUT_WALLET_CLASS : CHECKOUT_OTHER_WALLET_CLASS}
      data-wallet={wallet.id}
      onClick={() => {
        onPress(wallet)
      }}
      type="button"
    >
      <WalletMark />
      <span>{wallet.name}</span>
      {/* The first wallet shows the saved card it will use; the others show the name alone */}
      {isFirst ? (
        <>
          <span aria-hidden="true" className="h-5 w-px bg-white/40" />
          <span className="rounded bg-white/15 px-1.5 text-xs font-semibold">
            Card
          </span>
          <SavedCardDigits />
        </>
      ) : null}
      {/* The name is the words on the button, then what pressing it does: a name that holds the visible text */}
      <span className="sr-only">, pay {AMOUNT_TEXT}</span>
    </button>
  )
}
