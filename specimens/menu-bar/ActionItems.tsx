import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

import {
  MENU_SEPARATOR_CLASS,
  MENU_SHORTCUT_CLASS,
} from '../shared/popup-class-names.ts'

import { BAR_ITEM_CLASS } from './class-names.ts'
import type { ActionRow } from './menu-bar-model.ts'

/** What {@link ActionItems} draws. */
interface ActionItemsProps {
  /** The rows of the menu, top to bottom: an action with its shortcut, or a separator. */
  readonly rows: readonly ActionRow[]
  /** What happens when an item that acts is chosen: it gets the item's words. */
  readonly onChoose: (label: string) => void
}

/**
 * The items of a menu whose items act: each is a row with its words and its shortcut at the end, switched off where the
 * row says so, and a thin line where the row is a separator. Choosing one closes the menu and tells the specimen.
 *
 * The File menu and the Edit menu of the menu bar draw it.
 *
 * @param props - The rows and what choosing an item does.
 * @returns The items.
 *
 * @example
 * ```tsx
 * <ActionItems onChoose={say} rows={FILE_ROWS} />
 * ```
 */
export function ActionItems({
  rows,
  onChoose,
}: ActionItemsProps): ReactElement {
  return (
    <>
      {rows.map((row) =>
        // A separator row draws the line between two groups
        row.type === 'separator' ? (
          <Menu.Separator className={MENU_SEPARATOR_CLASS} key={row.key} />
        ) : (
          <Menu.Item
            className={BAR_ITEM_CLASS}
            disabled={row.isDisabled}
            key={row.label}
            onClick={() => {
              onChoose(row.label)
            }}
          >
            {row.label}
            <span className={MENU_SHORTCUT_CLASS}>{row.shortcut}</span>
          </Menu.Item>
        ),
      )}
    </>
  )
}
