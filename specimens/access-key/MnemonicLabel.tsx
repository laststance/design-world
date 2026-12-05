import type { ReactElement } from 'react'

import { MNEMONIC_CLASS, SHARED_MNEMONIC_CLASS } from './class-names.ts'
import { labelParts } from './mnemonic-model.ts'

/** What {@link MnemonicLabel} draws. */
interface MnemonicLabelProps {
  /** The words of the control. */
  readonly label: string
  /** The letter that reaches the control, which the label underlines. */
  readonly mnemonic: string
  /** Whether another control of the same menu uses the letter too, which the underline then shows in amber. */
  readonly isShared?: boolean
}

/**
 * A control's words with the letter that reaches it underlined, as a menu does. The underline is a visible mark and the
 * name a screen reader hears stays the plain label.
 *
 * Every menu name, every menu item and the key strip's samples draw it.
 *
 * @param props - The label, its letter, and whether the letter is shared.
 * @returns The label's span.
 *
 * @example
 * ```tsx
 * <MnemonicLabel label="Save" mnemonic="s" />
 * ```
 */
export function MnemonicLabel({
  label,
  mnemonic,
  isShared = false,
}: MnemonicLabelProps): ReactElement {
  const { before, mark, after } = labelParts(label, mnemonic)
  return (
    <span>
      {before}
      {/* The letter that reaches the control is the one underlined */}
      {mark === '' ? null : (
        <span className={isShared ? SHARED_MNEMONIC_CLASS : MNEMONIC_CLASS}>
          {mark}
        </span>
      )}
      {after}
    </span>
  )
}
