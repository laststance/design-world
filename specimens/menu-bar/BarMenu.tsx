import { Menu } from '@base-ui/react/menu'
import { useCallback, useRef, useState } from 'react'
import type { ReactElement, ReactNode, RefObject } from 'react'

import { BAR_POPUP_CLASS, BAR_TRIGGER_CLASS } from './class-names.ts'
import {
  firstEnabledItem,
  isSideArrow,
  litByOpening,
  neighbourWord,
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
  /** The menu bar itself, whose words a Left or a Right arrow in this menu hands the reader over to. */
  readonly barRef: RefObject<HTMLElement | null>
  /** The items of the menu. */
  readonly children: ReactNode
}

/**
 * One top-level word of the menu bar and the menu it opens: the trigger on the bar, and the popup under it with the
 * items it is given. The popup is marked as the specimen's overlay, so that an Escape closes it before it leaves the frame.
 *
 * Two things are the bar's, by the WAI-ARIA menu bar pattern. A Left or a Right arrow pressed in this menu moves the
 * focus to the neighbour's word (wrapping), which closes this menu and opens the neighbour's, and the neighbour's
 * popup lights its first usable item, as Down and Enter do on a word. Base UI's own arrows leave Firefox with no menu
 * open after a mouse press (it opens a menu on a word's focus only where the browser calls the focus visible), and in
 * the others leave the focus on the new menu's box with no item lit. And the popup says who lit the highlighted item, the
 * keys or the pointer, so that the outline is drawn for the keys alone.
 *
 * The menu bar draws it once for each of its words.
 *
 * @param props - The word, whether it takes the focus on entry, where the popup is drawn, the bar and the items.
 * @returns The word and its menu.
 *
 * @example
 * ```tsx
 * <BarMenu barRef={bar} label="File" isStart popupHost={host}><Menu.Item>Save</Menu.Item></BarMenu>
 * ```
 */
export function BarMenu({
  label,
  isStart = false,
  popupHost,
  barRef,
  children,
}: BarMenuProps): ReactElement {
  // Who lit the highlighted item; the keys until the pointer moves the highlight
  const [litBy, setLitBy] = useState<LitBy>('keys')
  // Whether the focus of the word opened this menu (a Left or a Right arrow did), read once when the popup is on the page
  const isOpenedByFocusRef = useRef(false)
  const lightFirstItem = useCallback((popup: HTMLDivElement | null) => {
    // Only a popup that has just come onto the page, and that the focus of its word opened, takes the focus
    if (popup === null || !isOpenedByFocusRef.current) {
      return
    }
    isOpenedByFocusRef.current = false
    // One frame on, the items are known to Base UI, so that focusing one lights it; its own first focus (on the menu's
    // box) finds the focus already inside and leaves it be
    requestAnimationFrame(() => {
      firstEnabledItem(popup)?.focus({ preventScroll: true })
    })
  }, [])
  return (
    <Menu.Root
      onOpenChange={(open, details) => {
        isOpenedByFocusRef.current = open && details.reason === 'trigger-focus'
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
            ref={lightFirstItem}
            onKeyDownCapture={(event) => {
              setLitBy('keys')
              // Left and Right hand the reader over to the neighbour menu, in every browser and however this menu opened
              if (isSideArrow(event.key)) {
                event.preventDefault()
                event.stopPropagation()
                neighbourWord(
                  barRef.current,
                  event.key === 'ArrowRight' ? 1 : -1,
                )?.focus({ focusVisible: true })
              }
            }}
            onPointerDown={() => {
              setLitBy('pointer')
            }}
            onPointerMove={() => {
              setLitBy('pointer')
            }}
          >
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
