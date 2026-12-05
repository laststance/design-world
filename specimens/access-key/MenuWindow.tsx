import type { ActionDispatch, ReactElement } from 'react'

import {
  DOCUMENT_CLASS,
  MENU_BAR_CLASS,
  MENU_BUTTON_CLASS,
  MENU_ITEM_CLASS,
  MENU_LIST_CLASS,
  SHARED_NOTE_CLASS,
  WINDOW_CLASS,
} from './class-names.ts'
import { MENUS, menuOf, sharedLettersOf } from './mnemonic-model.ts'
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
  const openMenu = state.openMenu === null ? null : menuOf(state.openMenu)
  const shared = openMenu === null ? [] : sharedLettersOf(openMenu)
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
      {/* The open menu's items stand under the bar, in the flow of the window */}
      {openMenu === null ? null : (
        <>
          <ul
            aria-label={`${openMenu.label} menu`}
            className={MENU_LIST_CLASS}
            id={`menu-${openMenu.id}`}
          >
            {openMenu.items.map((item) => (
              <li key={item.id}>
                <button
                  aria-disabled={item.isDisabled === true ? 'true' : undefined}
                  aria-keyshortcuts={item.mnemonic.toUpperCase()}
                  className={MENU_ITEM_CLASS}
                  data-highlighted={
                    state.highlightedId === item.id ? 'true' : 'false'
                  }
                  data-item-id={item.id}
                  onClick={(event) => {
                    // A click made by a key (Enter or Space on the item) has no pointer detail
                    dispatch({
                      type: 'activate',
                      itemId: item.id,
                      via: event.detail === 0 ? 'key' : 'pointer',
                    })
                  }}
                  type="button"
                >
                  <MnemonicLabel
                    isShared={shared.some(
                      (own) => own.letter === item.mnemonic,
                    )}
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
              {own.letter.toUpperCase()} is on {own.labels.join(' and ')}: the
              key moves the highlight from one to the next.
            </p>
          ))}
        </>
      )}
      <div className={DOCUMENT_CLASS}>
        <p className="font-medium text-neutral-100">notes.txt</p>
        <p data-command="">
          Last command: {state.command === null ? 'none yet' : state.command}
        </p>
      </div>
    </div>
  )
}
