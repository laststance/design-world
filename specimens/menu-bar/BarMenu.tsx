import { Menu } from '@base-ui/react/menu'
import { useCallback, useState } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'

import { BAR_POPUP_CLASS, BAR_TRIGGER_CLASS } from './class-names.ts'
import {
  firstEnabledItem,
  isSideArrow,
  litByOpening,
} from './menu-bar-input.ts'
import type { LitBy } from './menu-bar-model.ts'

/** The gap between a word on the bar and its menu, in pixels. */
const MENU_GAP_PX = 4

/** What {@link BarMenu} draws. */
interface BarMenuProps {
  /** The word on the bar, which is also the name of the menu. */
  readonly label: string
  /** Whether the word takes the focus when the reader enters the specimen frame. */
  readonly isStart?: boolean
  /** The element inside the main area that the popup is drawn into, so that no part of the page lies outside a landmark. */
  readonly popupHost: HTMLElement | null
  /**
   * Whether the last key pressed inside a menu of the bar was a Left or a Right arrow: the menu bar holds it, since the
   * key is pressed in one menu and answered by another. The menu that an arrow opens reads it once, then clears it.
   */
  readonly arrowRef: RefObject<boolean>
  /** The items of the menu. */
  readonly children: ReactNode
}

/**
 * One top-level word of the menu bar and the menu it opens: the trigger on the bar, and the popup under it with the
 * items it is given. The popup is marked as the specimen's overlay, so that an Escape closes it before it leaves the frame.
 *
 * Two things are the bar's, by the WAI-ARIA menu bar pattern. A Left or a Right arrow that opens this menu from its
 * neighbour puts the focus on the menu's first usable item (Base UI leaves it on the menu's box, with no item lit, since
 * the key was pressed in the other menu), as Down and Enter do from the word. And the popup says who lit the highlighted item, the keys or the pointer, so that the
 * outline is drawn for the keys alone.
 *
 * The menu bar draws it once for each of its words.
 *
 * @param props - The word, whether it takes the focus on entry, where the popup is drawn, the bar's note of the last arrow, and the items.
 * @returns The word and its menu.
 *
 * @example
 * ```tsx
 * <BarMenu arrowRef={arrow} label="File" isStart popupHost={host}><Menu.Item>Save</Menu.Item></BarMenu>
 * ```
 */
export function BarMenu({
  label,
  isStart = false,
  popupHost,
  arrowRef,
  children,
}: BarMenuProps): ReactElement {
  // Who lit the highlighted item; the keys until the pointer moves the highlight
  const [litBy, setLitBy] = useState<LitBy>('keys')
  const lightFirstItem = useCallback(
    (popup: HTMLDivElement | null) => {
      // Only a popup that has just come onto the page, and that an arrow from a neighbour menu opened, takes the focus
      if (popup === null || !arrowRef.current) {
        return
      }
      arrowRef.current = false
      // One frame on, the items are known to Base UI, so that focusing one lights it; its own first focus (on the menu's
      // box) finds the focus already inside and leaves it be
      requestAnimationFrame(() => {
        firstEnabledItem(popup)?.focus({ preventScroll: true })
      })
    },
    [arrowRef],
  )
  return (
    <Menu.Root
      onOpenChange={(open, details) => {
        // A menu opens for whoever opened it, so that its first highlight draws the outline for the keys alone
        if (open) {
          setLitBy(litByOpening(details.event))
        }
      }}
    >
      <Menu.Trigger
        className={BAR_TRIGGER_CLASS}
        data-specimen-start={isStart ? '' : undefined}
      >
        {label}
      </Menu.Trigger>
      <Menu.Portal container={popupHost}>
        <Menu.Positioner align="start" sideOffset={MENU_GAP_PX}>
          <Menu.Popup
            className={BAR_POPUP_CLASS}
            data-lit-by={litBy}
            data-specimen-overlay=""
            onKeyDownCapture={(event) => {
              // A key lights by the keys; a Left or a Right arrow also tells the neighbour menu that it is its turn
              arrowRef.current = isSideArrow(event.key)
              setLitBy('keys')
            }}
            onPointerDown={() => {
              setLitBy('pointer')
            }}
            onPointerMove={() => {
              setLitBy('pointer')
            }}
            ref={lightFirstItem}
          >
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
