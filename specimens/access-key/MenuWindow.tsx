import type { ActionDispatch, ReactElement } from 'react'

import {
  DOCUMENT_CLASS,
  MENU_BAR_CLASS,
  MENU_BUTTON_CLASS,
  MENU_ROOM_CLASS,
  WINDOW_CLASS,
} from './class-names.ts'
import { MenuPanel } from './MenuPanel.tsx'
import { MENUS } from './mnemonic-model.ts'
import type { MnemonicAction, MnemonicState } from './mnemonic-model.ts'
import { MnemonicLabel } from './MnemonicLabel.tsx'

/** What {@link MenuWindow} draws. */
interface MenuWindowProps {
  /** The editor's state: which menu is open, which item holds the highlight, and what ran last. */
  readonly state: MnemonicState
  /** Sends a click on a menu or an item to the editor's reducer. */
  readonly dispatch: ActionDispatch<[action: MnemonicAction]>
}

/**
 * The window of the made-up text editor: a menu bar whose names have underlined letters, the open menu's items with
 * theirs, a note when two items of the menu share a letter, and the document with the command that ran last. The menu
 * names and items are real buttons, so a mouse, a finger and the Tab key reach every one; the letters are the faster way.
 * The open menu lies over the document, and the room under the bar is as tall as the tallest menu, so the window keeps
 * its height whichever menu is open and nothing under it moves.
 *
 * The specimen draws it between its introduction and the key strip.
 *
 * @param props - The editor's state and its dispatch.
 * @returns The window.
 *
 * @example
 * ```tsx
 * <MenuWindow dispatch={dispatch} state={state} />
 * ```
 */
export function MenuWindow({ state, dispatch }: MenuWindowProps): ReactElement {
  return (
    <div className={WINDOW_CLASS} data-window="">
      <div aria-label="Menu bar" className={MENU_BAR_CLASS} role="group">
        {MENUS.map((menu) => (
          <button
            aria-controls={`menu-${menu.id}`}
            aria-expanded={state.openMenu === menu.id}
            aria-keyshortcuts={`Alt+${menu.mnemonic.toUpperCase()}`}
            className={MENU_BUTTON_CLASS}
            data-menu={menu.id}
            data-open={state.openMenu === menu.id ? 'true' : 'false'}
            data-specimen-start={menu.id === 'file' ? '' : undefined}
            key={menu.id}
            onClick={() => {
              dispatch({ type: 'toggle-menu', menu: menu.id })
            }}
            type="button"
          >
            <MnemonicLabel label={menu.label} mnemonic={menu.mnemonic} />
          </button>
        ))}
      </div>
      {/* One cell holds the document and every menu's panel: the window never changes height, and the open panel lies over the document */}
      <div className={MENU_ROOM_CLASS}>
        {MENUS.map((menu) => (
          <MenuPanel
            dispatch={dispatch}
            highlightedId={state.highlightedId}
            isOpen={state.openMenu === menu.id}
            key={menu.id}
            menu={menu}
          />
        ))}
        <div className={DOCUMENT_CLASS}>
          <p className="font-medium text-neutral-100">notes.txt</p>
          <p data-command="">
            Last command: {state.command === null ? 'none yet' : state.command}
          </p>
        </div>
      </div>
    </div>
  )
}
