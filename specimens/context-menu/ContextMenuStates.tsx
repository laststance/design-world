import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { ReservedNote } from '../shared/ReservedNote.tsx'

import {
  FILE_LIST_CLASS,
  FILE_ROW_CLASS,
  PINNED_WORD_CLASS,
  ROW_FACTS_CLASS,
  ROW_FACT_CLASS,
  SPACE_ROW_CLASS,
} from './class-names.ts'
import { ContextArea } from './ContextArea.tsx'
import {
  SPACE_NAME,
  initialMenuState,
  menuReducer,
  orderedFiles,
  possibleMessages,
} from './menu-model.ts'
import { FileEntries, SpaceEntries } from './MenuEntries.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** Every sentence the status line can say, as it reads on the page. */
const SENTENCES = possibleMessages().map((message) => `Last choice: ${message}`)

/**
 * Context menu, States: a folder of three made-up files and its empty space, each opening its own menu. A right click opens
 * the menu at the pointer, a long press of a finger opens it beside the finger, and Shift+F10 or the Menu key opens it on
 * the focused row; a plain press on a row stands in for the right click, for a screen with no right button. Once open, it is
 * a menu: the arrows move through the entries, a letter jumps to one, Enter chooses, the right arrow opens Move to,
 * Escape closes it and the focus goes back to the row. Pin to top ticks and moves the file to the top of the list. Nothing is
 * renamed, moved or deleted: the status line says what a choice would have done. Under the folder a key holds each state
 * of the menu still, with its name and a sentence.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `context-menu--states`. The state a
 * specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the folder, its menus, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <ContextMenuStates />
 * ```
 */
export default function ContextMenuStates(): ReactElement {
  const [state, dispatch] = useReducer(menuReducer, undefined, initialMenuState)
  // The element inside the page's main that the menus are drawn into
  const [menuHost, setMenuHost] = useState<HTMLDivElement | null>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setMenuHost}>
        <PopupDemoPage
          lead="Right click a file, hold a finger on it, or Tab to it and press Shift+F10. Pressing a row stands in for the right click. Nothing is changed: the line under the folder says what a choice would do."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Folder: Invoices"
        >
          {/* The rows wait until the host element exists, so that no menu is ever drawn outside it */}
          {menuHost === null ? null : (
            <>
              <ul aria-label="Files in Invoices" className={FILE_LIST_CLASS}>
                {orderedFiles(state.pinned).map((file, index) => (
                  <li key={file.name}>
                    <ContextArea
                      host={menuHost}
                      isFirst={index === 0}
                      menu={
                        <FileEntries
                          dispatch={dispatch}
                          host={menuHost}
                          isPinned={state.pinned.includes(file.name)}
                          target={file.name}
                        />
                      }
                      rowClassName={FILE_ROW_CLASS}
                      rowContent={
                        <>
                          {file.name}
                          <span className={ROW_FACTS_CLASS}>
                            {/* A pinned file says so in a word, never by its place alone */}
                            {state.pinned.includes(file.name) ? (
                              <span className={PINNED_WORD_CLASS}>Pinned</span>
                            ) : null}
                            <span className={ROW_FACT_CLASS}>{file.size}</span>
                          </span>
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
              <ContextArea
                host={menuHost}
                menu={<SpaceEntries dispatch={dispatch} target={SPACE_NAME} />}
                rowClassName={SPACE_ROW_CLASS}
                rowContent={SPACE_NAME}
              />
            </>
          )}
          {/* The line keeps the room of its longest sentence from the start, so that a choice moves nothing under it */}
          <ReservedNote
            sentences={SENTENCES}
            words={`Last choice: ${state.message}`}
          />
        </PopupDemoPage>
      </div>
    </AppScreen>
  )
}
