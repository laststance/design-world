import type { ReactElement } from 'react'

import {
  CHECK_BOX_CHOSEN_CLASS,
  CHECK_BOX_CLASS,
  MARK_SLOT_CLASS,
} from './option-mark-class-names.ts'
import { CheckIcon } from './popup-icons.tsx'

/** What {@link OptionMark} draws. */
interface OptionMarkProps {
  /** `check` for a list of one choice (a check, or an empty place), `box` for a list of several (a box that fills). */
  readonly kind: 'check' | 'box'
  /** Whether the option is chosen. */
  readonly isSelected: boolean
}

/**
 * The mark at the start of an option. A list of one choice shows a check on the chosen option and keeps an empty place
 * on the rest, so that the words line up; a list of several shows a box on every option, filled when chosen. The mark is
 * hidden from assistive technology, because `aria-selected` says it in words.
 *
 * The Listbox specimen and the Action list specimen draw it in each option and in the samples of their state keys.
 *
 * @param props - The kind of list and whether the option is chosen.
 * @returns The mark.
 *
 * @example
 * ```tsx
 * <OptionMark isSelected kind="box" />
 * ```
 */
export function OptionMark({
  kind,
  isSelected,
}: OptionMarkProps): ReactElement {
  // A list of several choices draws a box on every option
  if (kind === 'box') {
    return (
      <span
        aria-hidden="true"
        className={isSelected ? CHECK_BOX_CHOSEN_CLASS : CHECK_BOX_CLASS}
      >
        {isSelected ? <CheckIcon className="size-3" /> : null}
      </span>
    )
  }
  return (
    <span aria-hidden="true" className={MARK_SLOT_CLASS}>
      {isSelected ? <CheckIcon /> : null}
    </span>
  )
}
