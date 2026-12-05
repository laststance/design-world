import type { ReactElement, ReactNode } from 'react'

import {
  PINNED_SIZED_BUTTON_CLASS,
  SAMPLE_SIZED_BUTTON_SHAPE_CLASS,
} from './sized-button-class-names.ts'
import type {
  SizedButtonLook,
  SizedButtonTone,
} from './sized-button-class-names.ts'

/** What {@link SampleSizedButton} draws. */
interface SampleSizedButtonProps {
  /** The kind of button. */
  readonly tone: SizedButtonTone
  /** The look to hold on it. */
  readonly look: SizedButtonLook
  /** The words of the button, and any icon beside them. */
  readonly children: ReactNode
}

/**
 * A button of the found designs' dialogs, pinned in one look for a state key: the same shape and colours as the real
 * button, with the look held on by plain classes instead of by the pointer, the keyboard or the specimen's work. It is
 * a `span`, so that it is never a control: the key's samples are pictures.
 *
 * The state keys of the welcome dialog, the tour, the name-and-phrase confirmation and the combo button draw it.
 *
 * @param props - The kind, the look and the words.
 * @returns The sample button.
 *
 * @example
 * ```tsx
 * <SampleSizedButton look="hover" tone="strong">Next</SampleSizedButton>
 * ```
 */
export function SampleSizedButton({
  tone,
  look,
  children,
}: SampleSizedButtonProps): ReactElement {
  return (
    <span
      className={`${SAMPLE_SIZED_BUTTON_SHAPE_CLASS} ${PINNED_SIZED_BUTTON_CLASS[tone][look]}`}
    >
      {children}
    </span>
  )
}
