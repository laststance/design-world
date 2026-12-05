import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon } from '../shared/popup-icons.tsx'

/** What {@link RadioChoice} draws. */
interface RadioChoiceProps {
  /** The value the radio group holds when this item is chosen. */
  readonly value: string
  /** The words of the item. */
  readonly label: string
}

/**
 * One radio item of a menu: a Base UI radio item whose mark is a check in a place of its own, so that the words line up
 * whether the item is chosen or not. Choosing it moves the group's choice and keeps the menu open.
 *
 * The Edit menu's Text size submenu draws one for each size.
 *
 * @param props - The value and the words.
 * @returns The radio item.
 *
 * @example
 * ```tsx
 * <RadioChoice label="Large" value="large" />
 * ```
 */
export function RadioChoice({ value, label }: RadioChoiceProps): ReactElement {
  return (
    <Menu.RadioItem className={MENU_ITEM_CLASS} value={value}>
      <span className={MENU_MARK_CLASS}>
        <Menu.RadioItemIndicator>
          <CheckIcon />
        </Menu.RadioItemIndicator>
      </span>
      {label}
    </Menu.RadioItem>
  )
}

/** What {@link CheckChoice} draws. */
interface CheckChoiceProps {
  /** Whether the item is ticked. */
  readonly checked: boolean
  /** The words of the item. */
  readonly label: string
  /** Called with the new state when the item is chosen. */
  readonly onCheckedChange: (checked: boolean) => void
}

/**
 * One checkbox item of a menu: a Base UI checkbox item whose mark is a check in a place of its own. Choosing it flips
 * the setting and keeps the menu open.
 *
 * The Edit menu's Word wrap item is one.
 *
 * @param props - Whether it is ticked, the words and the handler.
 * @returns The checkbox item.
 *
 * @example
 * ```tsx
 * <CheckChoice checked={isWrapped} label="Word wrap" onCheckedChange={setIsWrapped} />
 * ```
 */
export function CheckChoice({
  checked,
  label,
  onCheckedChange,
}: CheckChoiceProps): ReactElement {
  return (
    <Menu.CheckboxItem
      checked={checked}
      className={MENU_ITEM_CLASS}
      onCheckedChange={onCheckedChange}
    >
      <span className={MENU_MARK_CLASS}>
        <Menu.CheckboxItemIndicator>
          <CheckIcon />
        </Menu.CheckboxItemIndicator>
      </span>
      {label}
    </Menu.CheckboxItem>
  )
}
