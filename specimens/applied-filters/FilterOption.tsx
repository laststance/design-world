import { Checkbox } from '@base-ui/react/checkbox'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import { CHECKBOX_CLASS, OPTION_CLASS } from './class-names.ts'

/** What {@link FilterOption} draws. */
interface FilterOptionProps {
  /** The value the option stands for, which is also its words. */
  readonly value: string
  /** Whether the filter is in force. */
  readonly checked: boolean
  /** Called when a press, a tap or the Space key turns the option over. */
  readonly onToggle: () => void
}

/**
 * One option of the filter rail: Base UI's check box inside a label of 44 px, so that the words are part of the target.
 * It is a controlled check box, so a chip that removes the filter unticks it in the same beat.
 *
 * The component renders one for each value of each group.
 *
 * @param props - The value, whether it is ticked and the callback.
 * @returns The option.
 *
 * @example
 * ```tsx
 * <FilterOption checked={false} onToggle={toggle} value="Oak" />
 * ```
 */
export function FilterOption({
  value,
  checked,
  onToggle,
}: FilterOptionProps): ReactElement {
  return (
    <label className={OPTION_CLASS}>
      <Checkbox.Root
        checked={checked}
        className={CHECKBOX_CLASS}
        onCheckedChange={onToggle}
      >
        <Checkbox.Indicator
          render={(props) => (
            <span {...props} aria-hidden="true">
              <CheckIcon className="size-4" />
            </span>
          )}
        />
      </Checkbox.Root>
      {value}
    </label>
  )
}
