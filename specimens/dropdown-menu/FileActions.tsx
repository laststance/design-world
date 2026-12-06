import { Menu } from '@base-ui/react/menu'
import { useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  MENU_DESTRUCTIVE_ITEM_CLASS,
  MENU_GROUP_LABEL_CLASS,
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
  MENU_SHORTCUT_CLASS,
  MENU_TRIGGER_CLASS,
  MENU_TRIGGER_ICON_LAST_CLASS,
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'

import {
  initialMenuState,
  isSortKey,
  menuReducer,
  SORT_CHOICES,
  visibleRowsOf,
} from './menu-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The gap between the button and its menu, in pixels. */
const MENU_GAP_PX = 6

/**
 * Dropdown menu, File actions: a button called Options that opens a list of choices for a folder. Enter, Space or the
 * Down arrow opens it, the arrows move through every item, the one that is off included, a typed letter jumps to the item that
 * starts with it, Escape closes it with the focus back on the button, and choosing an item that acts closes it. Two
 * settings (a checkbox and a radio group) keep the menu open and change the list under it. Nothing is renamed or
 * deleted: the status line says what the choice would have done.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `dropdown-menu--file-actions`.
 * The state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the folder, its menu, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <FileActions />
 * ```
 */
export default function FileActions(): ReactElement {
  const [state, dispatch] = useReducer(menuReducer, undefined, initialMenuState)
  const rows = visibleRowsOf(state)
  return (
    <AppScreen>
      <PopupDemoPage
        lead="Open Options with the mouse, a finger or the keyboard. Nothing is changed: the line under the folder says what a choice would do."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Folder: Trip photos"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-neutral-50">Files</h2>
          <Menu.Root>
            <Menu.Trigger
              className={`${MENU_TRIGGER_CLASS} ${MENU_TRIGGER_ICON_LAST_CLASS}`}
              data-specimen-start=""
            >
              Options
              <ChevronDownIcon />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={MENU_GAP_PX}>
                <Menu.Popup
                  className={MENU_POPUP_CLASS}
                  data-specimen-overlay=""
                >
                  <Menu.Item
                    className={MENU_ITEM_CLASS}
                    onClick={() => {
                      dispatch({ type: 'choose', label: 'Rename' })
                    }}
                  >
                    Rename
                    <span className={MENU_SHORTCUT_CLASS}>F2</span>
                  </Menu.Item>
                  <Menu.Item
                    className={MENU_ITEM_CLASS}
                    onClick={() => {
                      dispatch({ type: 'choose', label: 'Duplicate' })
                    }}
                  >
                    Duplicate
                    <span className={MENU_SHORTCUT_CLASS}>Ctrl+D</span>
                  </Menu.Item>
                  <Menu.Item className={MENU_ITEM_CLASS} disabled>
                    Move to
                  </Menu.Item>
                  <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                  <Menu.Group>
                    <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
                      View
                    </Menu.GroupLabel>
                    <Menu.CheckboxItem
                      checked={state.showHidden}
                      className={MENU_ITEM_CLASS}
                      onCheckedChange={(checked) => {
                        dispatch({ type: 'hidden', checked })
                      }}
                    >
                      <span className={MENU_MARK_CLASS}>
                        <Menu.CheckboxItemIndicator>
                          <CheckIcon />
                        </Menu.CheckboxItemIndicator>
                      </span>
                      Show hidden files
                    </Menu.CheckboxItem>
                  </Menu.Group>
                  <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                  <Menu.Group>
                    <Menu.GroupLabel className={MENU_GROUP_LABEL_CLASS}>
                      Sort by
                    </Menu.GroupLabel>
                    <Menu.RadioGroup
                      onValueChange={(value) => {
                        // The group reports its value untyped, so a value that is no sort key is ignored
                        if (isSortKey(value)) {
                          dispatch({ type: 'sort', sortBy: value })
                        }
                      }}
                      value={state.sortBy}
                    >
                      {SORT_CHOICES.map((choice) => (
                        <Menu.RadioItem
                          className={MENU_ITEM_CLASS}
                          key={choice.value}
                          value={choice.value}
                        >
                          <span className={MENU_MARK_CLASS}>
                            <Menu.RadioItemIndicator>
                              <CheckIcon />
                            </Menu.RadioItemIndicator>
                          </span>
                          {choice.label}
                        </Menu.RadioItem>
                      ))}
                    </Menu.RadioGroup>
                  </Menu.Group>
                  <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                  <Menu.Item
                    className={MENU_DESTRUCTIVE_ITEM_CLASS}
                    onClick={() => {
                      dispatch({ type: 'choose', label: 'Delete' })
                    }}
                  >
                    Delete
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
        <ul
          aria-label="Files in Trip photos"
          className="divide-y divide-white/10 rounded-lg border border-white/10"
        >
          {rows.map((row) => (
            <li
              className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
              key={row.name}
            >
              <span className="text-neutral-100">{row.name}</span>
              <span className="text-neutral-400">
                {row.editedDaysAgo === 1
                  ? 'Edited yesterday'
                  : `Edited ${String(row.editedDaysAgo)} days ago`}
              </span>
            </li>
          ))}
        </ul>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last choice: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
