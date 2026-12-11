import type { ActionDispatch, MouseEvent, ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { handFocus } from '../shared/hand-focus.ts'

import {
  MENU_ITEM_CLASS,
  MENU_LIST_CLASS,
  MENU_PANEL_CLASS,
  MENU_PANEL_CLOSED_CLASS,
  MENU_PANEL_OPEN_CLASS,
  SHARED_NOTE_CLASS,
} from './class-names.ts'
import { sharedLettersOf } from './mnemonic-model.ts'
import type { Menu, MnemonicAction } from './mnemonic-model.ts'
import { MnemonicLabel } from './MnemonicLabel.tsx'

/** What {@link MenuPanel} draws. */
interface MenuPanelProps {
  /** The menu whose items the panel lists. */
  readonly menu: Menu
  /** Whether this menu is the open one: only the open panel is seen, heard and reached. */
  readonly isOpen: boolean
  /** The id of the item that holds the highlight, which only the open menu's items can hold. */
  readonly highlightedId: string | null
  /** Sends a click on an item to the editor's reducer. */
  readonly dispatch: ActionDispatch<[action: MnemonicAction]>
}

/**
 * One menu's panel: its list of items and, when two items share a letter, a note that names it. Every menu has a panel
 * all the time, and the panels share one cell with the document ({@link MENU_ROOM_CLASS}), so the cell is as tall as the
 * tallest panel at the width the page has now, with no height written down. A panel that is not open is invisible,
 * inert and hidden from assistive technology: it gives its room and nothing else, and the one open panel lies over the
 * document. An item that runs closes its menu, and the focus goes back to the menu's name in the bar, which opened it.
 *
 * The window draws one for each menu of the bar.
 *
 * @param props - The menu, whether it is open, the highlighted item and the dispatch.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <MenuPanel dispatch={dispatch} highlightedId={null} isOpen menu={menuOf('edit')} />
 * ```
 */
export function MenuPanel({
  menu,
  isOpen,
  highlightedId,
  dispatch,
}: MenuPanelProps): ReactElement {
  const shared = sharedLettersOf(menu)
  const activate = (
    event: MouseEvent<HTMLButtonElement>,
    itemId: string,
  ): void => {
    const item = event.currentTarget
    flushSync(() => {
      // A click made by a key (Enter or Space on the item) has no pointer detail
      dispatch({
        type: 'activate',
        itemId,
        via: event.detail === 0 ? 'key' : 'pointer',
      })
    })
    // An item that ran closed its menu, which leaves it inert: the menu's name in the bar takes the focus, never the page
    // body, with the keyboard's ring only after a key, and with no scroll: the name stands in the bar above the item, in
    // the window's scroll padding when the item lay near the window's top, and the browser scrolled the menu's room 4 to
    // 12px under the pointer to bring it out (#657)
    if (item.closest('[inert]') !== null) {
      handFocus(
        item
          .closest('[data-window]')
          ?.querySelector<HTMLElement>(`[data-menu="${menu.id}"]`),
        { preventScroll: true },
      )
    }
  }
  return (
    <div
      aria-hidden={isOpen ? undefined : true}
      className={`${MENU_PANEL_CLASS} ${isOpen ? MENU_PANEL_OPEN_CLASS : MENU_PANEL_CLOSED_CLASS}`}
      data-covers-by-design="an open menu panel lies over the document body underneath"
      data-menu-panel={menu.id}
      inert={!isOpen}
    >
      <ul
        aria-label={`${menu.label} menu`}
        className={MENU_LIST_CLASS}
        id={`menu-${menu.id}`}
      >
        {menu.items.map((item) => (
          <li key={item.id}>
            <button
              aria-disabled={item.isDisabled === true ? 'true' : undefined}
              aria-keyshortcuts={item.mnemonic.toUpperCase()}
              className={MENU_ITEM_CLASS}
              data-highlighted={highlightedId === item.id ? 'true' : 'false'}
              data-item-id={item.id}
              onClick={(event) => {
                activate(event, item.id)
              }}
              type="button"
            >
              <MnemonicLabel
                isShared={shared.some((own) => own.letter === item.mnemonic)}
                label={item.label}
                mnemonic={item.mnemonic}
              />
              {item.isDisabled === true ? (
                <span className="text-xs text-neutral-400">Disabled</span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      {/* A shared letter is named, so that the cycling is no surprise */}
      {shared.map((own) => (
        <p
          className={SHARED_NOTE_CLASS}
          data-shared={own.letter}
          key={own.letter}
        >
          {own.letter.toUpperCase()} is on {own.labels.join(' and ')}: the key
          moves the highlight from one to the next.
        </p>
      ))}
    </div>
  )
}
