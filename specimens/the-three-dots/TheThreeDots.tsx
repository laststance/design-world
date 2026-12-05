import { useEffect, useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { INERT_RADIO_ROW_CLASS } from '../shared/radio-row-class-names.ts'
import { RadioRow } from '../shared/RadioRow.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  EMPTY_LIST_CLASS,
  EMPTY_TITLE_CLASS,
  RESTORE_BUTTON_CLASS,
  ROW_LIST_CLASS,
} from './class-names.ts'
import { DocumentRow } from './DocumentRow.tsx'
import {
  initialListState,
  listReducer,
  ORIENTATION_CHOICES,
  phaseOf,
  RESTORE_ID,
} from './documents-model.ts'
import { ListHeader } from './ListHeader.tsx'
import { StateKey } from './StateKey.tsx'

/**
 * The Three Dots: a list of made-up documents in a fake application, each row ending in a three dots button named
 * "More actions for" the document. The button opens a Base UI menu with Rename, Duplicate, Move to, a disabled Publish
 * that says why and a Delete in the danger colour. By mouse, a press opens it and a press outside closes it. By
 * keyboard, Enter, Space or the Down arrow opens it, the arrows, Home and End move over the items, a typed letter jumps
 * to an item, Escape closes it and focus goes back to the button. By finger, the same presses, on 44 px targets. The
 * menu flips above the button where the screen's edge leaves no room below, and a status line says each open, choice
 * and change in words. A switch turns the dots of every row from lying flat to standing up, Delete takes a row away
 * (until "No documents" is all that is left), and a key under the list names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `the-three-dots--overflow-menu`.
 * The state a specimen starts in decides whether the first row's menu starts open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its list of documents and its key.
 *
 * @example
 * ```tsx
 * <TheThreeDots initialState="open" />
 * ```
 */
export default function TheThreeDots({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    listReducer,
    initialState,
    initialListState,
  )
  const { focusRequest } = state
  const [menuBox, setMenuBox] = useState<HTMLElement | null>(null)
  // A menu that is open takes the page: the controls under it wait, as the page behind a dialog does
  const isMenuOpen = state.openMenuId !== null

  // After a row goes or the documents come back, focus goes where the reducer asked, once the page has drawn it
  useEffect(() => {
    // Most renders ask for no focus
    if (focusRequest === null) {
      return
    }
    document.getElementById(focusRequest)?.focus()
    dispatch({ type: 'focus-handled' })
  }, [focusRequest])

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <ListHeader
          count={state.documents.length}
          message={state.message}
          phaseName={phaseOf(state)}
        />
        {/* The choice under an open menu waits, and looks as if it does: dimmed, with the default cursor */}
        <div className={INERT_RADIO_ROW_CLASS} inert={isMenuOpen}>
          <RadioRow
            choices={ORIENTATION_CHOICES}
            label="Dots"
            onChange={(orientation) => {
              dispatch({ type: 'orientation', orientation })
            }}
            value={state.orientation}
          />
        </div>
        {/* The menus are drawn in this box, inside the page's landmark and in step with its scroll */}
        <div className="relative" ref={setMenuBox}>
          {/* A list with no rows says so, and holds the way back */}
          {state.documents.length === 0 ? (
            <div className={EMPTY_LIST_CLASS}>
              <p className={EMPTY_TITLE_CLASS}>No documents</p>
              <button
                className={RESTORE_BUTTON_CLASS}
                id={RESTORE_ID}
                onClick={() => {
                  dispatch({ type: 'restore' })
                }}
                type="button"
              >
                Restore the sample documents
              </button>
            </div>
          ) : (
            <ul className={ROW_LIST_CLASS} inert={isMenuOpen}>
              {state.documents.map((file) => (
                <DocumentRow
                  chosenAction={
                    state.chosen?.documentId === file.id
                      ? state.chosen.action
                      : null
                  }
                  container={menuBox}
                  dispatch={dispatch}
                  file={file}
                  isMenuOpen={state.openMenuId === file.id}
                  key={file.id}
                  orientation={state.orientation}
                />
              ))}
            </ul>
          )}
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
