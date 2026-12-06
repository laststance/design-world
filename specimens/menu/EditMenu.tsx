import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { KeyList } from '../shared/KeyList.tsx'
import type { KeyRow } from '../shared/KeyList.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  EMPTY_NOTE_CLASS,
  NOTE_BAR_CLASS,
  NOTE_LINES_CLASS,
  NOTE_PANEL_CLASS,
  TEXT_SIZE_CLASS,
  UNWRAPPED_LINE_CLASS,
  WRAPPED_LINE_CLASS,
} from './class-names.ts'
import { EditMenuPopup } from './EditMenuPopup.tsx'
import { editorReducer, initialEditorState } from './menu-model.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The keys of an open menu, for the list of keys under the note. */
const KEY_ROWS: readonly KeyRow[] = [
  {
    keys: 'Enter, Space, Down',
    words:
      'On the Edit button: open the menu with the first item that can be chosen highlighted.',
  },
  {
    keys: 'Up, Down',
    words:
      'Move the highlight, one item at a time; the item that is off is included.',
  },
  { keys: 'Home, End', words: 'Highlight the first or the last item.' },
  { keys: 'A letter', words: 'Highlight the next item that starts with it.' },
  { keys: 'Right', words: 'On Find or Text size: open its submenu.' },
  {
    keys: 'Left',
    words: 'In a submenu: close it and give the highlight back to its item.',
  },
  {
    keys: 'Enter, Space',
    words:
      'Choose the item. A command closes the menu; Word wrap and the sizes keep it open.',
  },
  {
    keys: 'Escape',
    words: 'Close the menu (a submenu first) and put the focus back on Edit.',
  },
]

/**
 * Menu, Edit: the menu of a made-up note, opened from an Edit button, with everything a menu is made of: commands with
 * their shortcut hints, an item that is off, groups, separators, a checkbox item, two submenus (one of radio items), and a
 * command that destroys. The commands change a three-line note, so that Undo and Paste switch on and off as the note
 * changes. It starts open on the open state, so that the page shows the menu itself.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `menu--edit`. The state it starts in
 * (`open` or `closed`) decides whether the menu is open when the page appears.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the note, its menu, the status line, the list of keys and the key of states.
 *
 * @example
 * ```tsx
 * <EditMenu initialState="open" />
 * ```
 */
export default function EditMenu({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    editorReducer,
    undefined,
    initialEditorState,
  )
  // The element inside the page's main that the menus are drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <PopupDemoPage
          lead="Open Edit with the mouse, a finger or the keyboard, and choose. The note below changes, so that the commands that are off change with it."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Note: Harbour trip"
        >
          <div className={NOTE_PANEL_CLASS}>
            <div className={NOTE_BAR_CLASS}>
              <h2 className="min-w-0 truncate text-sm font-semibold text-neutral-50">
                Harbour trip
              </h2>
              {/* The menu waits until the host element exists, so that it is never drawn outside it */}
              {popupHost === null ? null : (
                <EditMenuPopup
                  dispatch={dispatch}
                  host={popupHost}
                  isStartOpen={initialState === 'open'}
                  state={state}
                />
              )}
            </div>
            {state.lines.length === 0 ? (
              <p className={EMPTY_NOTE_CLASS}>
                The note is empty. Open Edit and choose Undo to bring it back.
              </p>
            ) : (
              <ul
                aria-label="Lines of the note"
                className={`${NOTE_LINES_CLASS} ${TEXT_SIZE_CLASS[state.size]}`}
              >
                {state.lines.map((line, position) => (
                  <li
                    className={
                      state.isWrapped
                        ? WRAPPED_LINE_CLASS
                        : UNWRAPPED_LINE_CLASS
                    }
                    key={`${String(position)}-${line}`}
                  >
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className={STATUS_LINE_CLASS} role="status">
            <span className={STATUS_LABEL_CLASS}>Last choice: </span>
            {state.message}
          </p>
          {/* From 40rem the open menu (13rem wide and a gap) hangs at the right: the keys stand in a column that ends before it */}
          <div className="min-[40rem]:pr-[14.5rem]">
            <KeyList heading="Keys" rows={KEY_ROWS} />
          </div>
        </PopupDemoPage>
      </div>
    </AppScreen>
  )
}
