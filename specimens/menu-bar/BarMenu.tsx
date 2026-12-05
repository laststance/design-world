import { Menu } from '@base-ui/react/menu'
import type { ReactElement, ReactNode } from 'react'

import { MENU_POPUP_CLASS } from '../shared/popup-class-names.ts'

import { BAR_TRIGGER_CLASS } from './class-names.ts'

/** The gap between a word on the bar and its menu, in pixels. */
const MENU_GAP_PX = 4

/** What {@link BarMenu} draws. */
interface BarMenuProps {
  /** The word on the bar, which is also the name of the menu. */
  readonly label: string
  /** Whether the word takes the focus when the reader enters the specimen frame. */
  readonly isStart?: boolean
  /** The items of the menu. */
  readonly children: ReactNode
}

/**
 * One top-level word of the menu bar and the menu it opens: the trigger on the bar, and the popup under it with the
 * items it is given. The popup is marked as the specimen's overlay, so that an Escape closes it before it leaves the frame.
 *
 * The menu bar draws it once for each of its words.
 *
 * @param props - The word, whether it takes the focus on entry, and the items.
 * @returns The word and its menu.
 *
 * @example
 * ```tsx
 * <BarMenu label="File" isStart><Menu.Item>Save</Menu.Item></BarMenu>
 * ```
 */
export function BarMenu({
  label,
  isStart = false,
  children,
}: BarMenuProps): ReactElement {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={BAR_TRIGGER_CLASS}
        data-specimen-start={isStart ? '' : undefined}
      >
        {label}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="start" sideOffset={MENU_GAP_PX}>
          <Menu.Popup className={MENU_POPUP_CLASS} data-specimen-overlay="">
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
