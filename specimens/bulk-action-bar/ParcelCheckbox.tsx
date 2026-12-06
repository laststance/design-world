import { Checkbox } from '@base-ui/react/checkbox'
import type { ComponentProps, ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import { CHECKBOX_CLASS, MARK_CLASS } from './class-names.ts'
import { DashIcon } from './pack-icons.tsx'

/** What {@link ParcelCheckbox} draws. */
interface ParcelCheckboxProps {
  /** The words that name the check box for assistive technology: `Select Parcel 2041`. */
  readonly label: string
  /** Whether the check box is ticked. */
  readonly checked: boolean
  /** Whether the check box is mixed: some, not all, of what it stands for is ticked. */
  readonly indeterminate?: boolean
  /** Called when a press, a tap or the Space key turns the check box over. */
  readonly onToggle: () => void
  /** The check box's element, which the page can give the focus to. */
  readonly ref?: ComponentProps<typeof Checkbox.Root>['ref']
}

/**
 * A check box of the list: Base UI's, drawn as a small square with a tick, or a dash while the selection is mixed. A
 * stretched `::after` makes its target 48 px, and a press, a tap or the Space key turns it over.
 *
 * Every row and the header render one.
 *
 * @param props - The label, the state, the callback and the ref.
 * @returns The check box.
 *
 * @example
 * ```tsx
 * <ParcelCheckbox checked={false} label="Select Parcel 2041" onToggle={toggle} />
 * ```
 */
export function ParcelCheckbox({
  label,
  checked,
  indeterminate = false,
  onToggle,
  ref,
}: ParcelCheckboxProps): ReactElement {
  return (
    <Checkbox.Root
      aria-label={label}
      checked={checked}
      className={CHECKBOX_CLASS}
      indeterminate={indeterminate}
      onCheckedChange={onToggle}
      ref={ref}
    >
      <Checkbox.Indicator
        className={MARK_CLASS}
        render={(props, state) => (
          <span {...props}>
            {state.indeterminate ? (
              <DashIcon />
            ) : (
              <CheckIcon className="size-3.5" />
            )}
          </span>
        )}
      />
    </Checkbox.Root>
  )
}
