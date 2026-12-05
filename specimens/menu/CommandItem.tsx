import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_ITEM_CLASS,
  MENU_SHORTCUT_CLASS,
} from '../shared/popup-class-names.ts'

/** What {@link CommandItem} draws. */
interface CommandItemProps {
  /** The words of the item. */
  readonly label: string
  /** The keys that do the same thing without the menu, shown at the end of the item. */
  readonly shortcut?: string
  /** Whether the item is off: dim, and it cannot be chosen, though the arrow keys still stop on it. */
  readonly isOff?: boolean
  /** Whether the item destroys something, so that it is written in rose. */
  readonly isDanger?: boolean
  /** Called when the item is chosen, by a press, Enter or Space. */
  readonly onChoose: () => void
}

/**
 * One command of the menu: a Base UI menu item with its words, the shortcut hint at its end, and the looks of an item that
 * is off or one that destroys. Choosing it runs the command and closes the whole menu.
 *
 * The Edit menu draws every command of its popup and of its Find submenu with it.
 *
 * @param props - The words, the hint, the two flags and the handler.
 * @returns The menu item.
 *
 * @example
 * ```tsx
 * <CommandItem label="Cut" onChoose={cut} shortcut="Ctrl+X" />
 * ```
 */
export function CommandItem({
  label,
  shortcut,
  isOff = false,
  isDanger = false,
  onChoose,
}: CommandItemProps): ReactElement {
  return (
    <Menu.Item
      className={isDanger ? MENU_DESTRUCTIVE_ITEM_CLASS : MENU_ITEM_CLASS}
      disabled={isOff}
      onClick={onChoose}
    >
      {label}
      {shortcut === undefined ? null : (
        <span className={MENU_SHORTCUT_CLASS}>{shortcut}</span>
      )}
    </Menu.Item>
  )
}
