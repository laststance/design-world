import { Checkbox } from '@base-ui/react/checkbox'
import type { ReactElement } from 'react'

import { CHECKBOX_BOX_CLASS, CHECKBOX_HIT_CLASS } from './class-names.ts'

/** What a checkbox's box shows: empty, ticked, a dash for some, or the dashed box of a row that cannot be selected. */
export type CheckboxLook =
  'unchecked' | 'checked' | 'indeterminate' | 'disabled'

/**
 * Names what a checkbox shows from its own state.
 *
 * @param state - Whether it is ticked, whether it is the dash, and whether it is disabled.
 * @returns The look the box is drawn in.
 *
 * @example
 * ```ts
 * lookOf({ checked: false, indeterminate: true, disabled: false }) // => 'indeterminate'
 * ```
 */
function lookOf(state: {
  readonly checked: boolean
  readonly indeterminate: boolean
  readonly disabled: boolean
}): CheckboxLook {
  // A box that cannot be used is drawn dashed whatever else it holds
  if (state.disabled) {
    return 'disabled'
  }
  // Some of what the box selects is selected
  if (state.indeterminate) {
    return 'indeterminate'
  }
  return state.checked ? 'checked' : 'unchecked'
}

/**
 * The 20 px box of a checkbox with its tick or its dash. The real checkboxes of the table and the samples of the state
 * key draw it alike, so that they cannot drift apart.
 *
 * @param props - The look to draw.
 * @returns The box.
 *
 * @example
 * ```tsx
 * <CheckboxBox look="indeterminate" />
 * ```
 */
export function CheckboxBox({
  look,
}: {
  readonly look: CheckboxLook
}): ReactElement {
  return (
    <span className={CHECKBOX_BOX_CLASS} data-state={look}>
      {look === 'checked' ? (
        <svg
          aria-hidden="true"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
          viewBox="0 0 16 16"
        >
          <path d="M3 8.5 6.5 12 13 4.5" />
        </svg>
      ) : null}
      {look === 'indeterminate' ? (
        <svg
          aria-hidden="true"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2.5"
          viewBox="0 0 16 16"
        >
          <path d="M3.5 8h9" />
        </svg>
      ) : null}
    </span>
  )
}

/** What {@link TableCheckbox} draws. */
interface TableCheckboxProps {
  /** The checkbox's accessible name, which names the row or the page it selects. */
  readonly label: string
  readonly checked: boolean
  /** Whether the checkbox shows the dash: some of what it selects is selected. */
  readonly indeterminate?: boolean
  /** Whether the checkbox cannot be used: a locked row, or a page with nothing to select. */
  readonly disabled?: boolean
  /** Called when a press, a tap or the Space key ticks or unticks the box. */
  readonly onToggle: () => void
}

/**
 * A checkbox of the table: the header's "select all" and each row's. It is Base UI's `Checkbox`, whose hit area is 40 px
 * with a mouse and 44 px on a touch screen, around the 20 px box. The dash comes from `indeterminate`, which Base UI
 * also gives as `aria-checked="mixed"`.
 *
 * {@link TableHead} and {@link RecordRows} draw one each.
 *
 * @param props - The name, the state and the handler.
 * @returns The checkbox.
 *
 * @example
 * ```tsx
 * <TableCheckbox checked={false} label="Select Annual budget" onToggle={() => {}} />
 * ```
 */
export function TableCheckbox({
  label,
  checked,
  indeterminate = false,
  disabled = false,
  onToggle,
}: TableCheckboxProps): ReactElement {
  return (
    <Checkbox.Root
      aria-label={label}
      checked={checked}
      className={CHECKBOX_HIT_CLASS}
      disabled={disabled}
      indeterminate={indeterminate}
      onCheckedChange={onToggle}
    >
      <CheckboxBox look={lookOf({ checked, indeterminate, disabled })} />
    </Checkbox.Root>
  )
}
