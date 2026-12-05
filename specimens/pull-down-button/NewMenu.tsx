import { Menu } from '@base-ui/react/menu'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  EMPTY_LIST_CLASS,
  LOCK_TOGGLE_CLASS,
  PULL_DOWN_CLASS,
  PULL_DOWN_ITEM_CLASS,
  PULL_DOWN_POPUP_CLASS,
  PULL_DOWN_SEPARATOR_CLASS,
  PULL_DOWN_SHORTCUT_CLASS,
  TITLE_BAR_CLASS,
  TOOLBAR_CLASS,
  WINDOW_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import {
  initialNewMenuState,
  nameOfItem,
  NEW_COMMANDS,
  newMenuReducer,
} from './new-menu-model.ts'

/** The gap between the button and its menu, in pixels. */
const MENU_GAP_PX = 4

/**
 * Pull-down button, New menu: a window of a file manager with a button that always says New. Opening it lists the
 * commands that make something (New File, New Folder, New Window); running one makes the item in the list below, and the
 * button still says New, because a pull-down button starts commands and keeps no choice. A lock toggle turns the button
 * off. Nothing is saved: the list lives in this page.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `pull-down-button--new-menu`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the window, its pull-down button, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <NewMenu />
 * ```
 */
export default function NewMenu(): ReactElement {
  const [state, dispatch] = useReducer(
    newMenuReducer,
    undefined,
    initialNewMenuState,
  )
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Open New with the mouse, a finger or the keyboard and run a command. The button keeps its label. Nothing is saved."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Window: Projects"
      >
        <div className={WINDOW_CLASS}>
          <div className={TITLE_BAR_CLASS}>
            <span aria-hidden="true" className="flex gap-1.5">
              <span className="size-3 rounded-full bg-rose-400" />
              <span className="size-3 rounded-full bg-amber-300" />
              <span className="size-3 rounded-full bg-emerald-400" />
            </span>
            <h2 className="text-[13px] font-semibold text-neutral-100">
              Projects
            </h2>
          </div>
          <div className={TOOLBAR_CLASS}>
            <Menu.Root disabled={state.isLocked}>
              <Menu.Trigger
                className={PULL_DOWN_CLASS}
                data-specimen-start=""
                disabled={state.isLocked}
              >
                New
                <ChevronDownIcon className="size-3" />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner align="start" sideOffset={MENU_GAP_PX}>
                  <Menu.Popup
                    className={PULL_DOWN_POPUP_CLASS}
                    data-specimen-overlay=""
                  >
                    {NEW_COMMANDS.map((command) => (
                      <Menu.Item
                        className={PULL_DOWN_ITEM_CLASS}
                        key={command.id}
                        onClick={() => {
                          dispatch({ type: 'run', id: command.id })
                        }}
                      >
                        {command.label}
                        <span className={PULL_DOWN_SHORTCUT_CLASS}>
                          {command.shortcut}
                        </span>
                      </Menu.Item>
                    ))}
                    <Menu.Separator className={PULL_DOWN_SEPARATOR_CLASS} />
                    <Menu.Item className={PULL_DOWN_ITEM_CLASS} disabled>
                      Import
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <button
              aria-pressed={state.isLocked}
              className={LOCK_TOGGLE_CLASS}
              onClick={() => {
                dispatch({ type: 'lock' })
              }}
              type="button"
            >
              Lock folder
            </button>
          </div>
          {state.items.length === 0 ? (
            <p className={EMPTY_LIST_CLASS}>
              This folder is empty. Choose New, then New File or New Folder.
            </p>
          ) : (
            <ul
              aria-label="Items in Projects"
              className="divide-y divide-white/10"
            >
              {state.items.map((item) => (
                <li
                  className="px-3 py-2 text-[13px] text-neutral-100"
                  key={item.number}
                >
                  {nameOfItem(item)}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last command: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
