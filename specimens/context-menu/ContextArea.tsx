import { ContextMenu } from '@base-ui/react/context-menu'
import { useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

import {
  isQuickActionKey,
  requestContextMenu,
} from '../shared/request-context-menu.ts'

import { AREA_CLASS, CONTEXT_POPUP_CLASS } from './class-names.ts'

/** What {@link ContextArea} takes. */
interface ContextAreaProps {
  /** The element the menu is drawn into: inside the page's `main`, so that an open menu stays within a landmark. */
  readonly host: HTMLElement
  /** The classes of the row's button. */
  readonly rowClassName: string
  /** What the row says: the name of a file and its size, or the words of the empty space. */
  readonly rowContent: ReactNode
  /** The entries of the menu, as Base UI's items. */
  readonly menu: ReactNode
  /** Whether this is the row the specimen starts on: it takes the focus when the reader enters the frame. */
  readonly isFirst?: boolean
}

/**
 * One row that opens a context menu, in the three ways a menu opens. A right click opens it at the pointer; a long press
 * of a finger opens it beside the finger; and the keyboard opens it with Shift+F10 or the Menu key, which a browser on
 * macOS has no key for, so the row asks for it on every platform. A plain press (a click, a tap, Enter or Space on the
 * row) stands in for the right click, and says so in the words above the list: a touch screen and a mouse with one button
 * have no other way in. Once open, Base UI makes it a menu: the arrows move through the entries, a typed letter jumps to
 * one, Enter chooses, Escape closes it and the focus goes back to the row.
 *
 * The context menu specimen draws one for each file and one for the empty space of the folder.
 *
 * @param props - Where the menu is drawn, the row's look and words, the entries, and whether the row is the first.
 * @returns The row and its menu.
 *
 * @example
 * ```tsx
 * <ContextArea host={host} menu={<ContextMenu.Item>Open</ContextMenu.Item>} rowClassName={FILE_ROW_CLASS} rowContent="Invoice-1041.pdf" />
 * ```
 */
export function ContextArea({
  host,
  rowClassName,
  rowContent,
  menu,
  isFirst = false,
}: ContextAreaProps): ReactElement {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <ContextMenu.Root onOpenChange={setIsOpen}>
      <ContextMenu.Trigger className={AREA_CLASS}>
        <button
          aria-expanded={isOpen}
          aria-haspopup="menu"
          className={rowClassName}
          data-specimen-start={isFirst ? '' : undefined}
          onClick={(event) => {
            // A press with a pointer opens the menu where the pointer is; Enter and Space (a click with no pointer) open it at the row's middle
            requestContextMenu(
              event.currentTarget,
              event.detail > 0
                ? { x: event.clientX, y: event.clientY }
                : undefined,
            )
          }}
          onKeyDown={(event) => {
            // Shift+F10 and the Menu key ask for the menu, which Enter and Space do through the press
            if (isQuickActionKey(event)) {
              event.preventDefault()
              requestContextMenu(event.currentTarget)
            }
          }}
          onKeyUp={(event) => {
            // A browser may also ask for its own menu when the key comes up: the page has asked already, so it is stopped
            if (isQuickActionKey(event)) {
              event.preventDefault()
            }
          }}
          ref={buttonRef}
          type="button"
        >
          {rowContent}
        </button>
      </ContextMenu.Trigger>
      <ContextMenu.Portal container={host}>
        <ContextMenu.Positioner>
          <ContextMenu.Popup
            className={CONTEXT_POPUP_CLASS}
            data-specimen-overlay=""
            finalFocus={buttonRef}
          >
            {menu}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
