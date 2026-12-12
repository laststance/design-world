import { Dialog } from '@base-ui/react/dialog'
import { useReducer } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { handFocusWherePressed } from '../shared/hand-focus.ts'
import { idForListKey } from '../shared/list-navigation.ts'
import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'
import { OpenerList, StatusLine } from '../shared/OpenerList.tsx'
import { MENU_TRIGGER_CLASS } from '../shared/popup-class-names.ts'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CANCEL_ROW_CLASS,
  DESTRUCTIVE_ROW_CLASS,
  ROW_CLASS,
  ROW_REASON_CLASS,
  SHEET_GROUP_CLASS,
  SHEET_HEADER_CLASS,
  SHEET_LIST_CLASS,
  SHEET_MESSAGE_CLASS,
  SHEET_POPUP_CLASS,
  SHEET_TITLE_CLASS,
} from './class-names.ts'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'
import {
  ACTION_SHEETS,
  CANCEL_ROW_ID,
  cancelWayOf,
  initialRowDomIdOf,
  initialSheetState,
  rowDomId,
  rowDomIdsOf,
  sheetById,
  sheetIdOfTrigger,
  sheetReducer,
  triggerIdOf,
} from './sheet-model.ts'

/**
 * Action sheet, Note actions: a made-up notes screen with two sheets that rise from the bottom edge. More has only
 * rows, one of them off and one with a long label; Close note has a title, a message and a red Delete draft at the top.
 * Each sheet is modal, with Cancel as a card of its own at the bottom. The Up and Down arrows, Home and End move
 * between the rows, Escape, the Cancel row and a press on the dimmed page cancel it (the status line says which), and
 * focus returns to the button that raised it. On a wide window the sheet keeps the width of a phone near the bottom
 * edge. Nothing is shared or deleted: it is a specimen.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `action-sheet--note-actions`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake notes screen with its two sheets and the key of states.
 *
 * @example
 * ```tsx
 * <NoteActions initialState="open" />
 * ```
 */
export default function NoteActions({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    sheetReducer,
    initialState === 'open',
    initialSheetState,
  )
  const sheet = sheetById(state.lastSheet)

  const changeOpen = (
    isOpen: boolean,
    details: Dialog.Root.ChangeEventDetails,
  ): void => {
    // An opener was pressed: raise the sheet that it names
    if (isOpen) {
      dispatch({
        type: 'open',
        sheetId: sheetIdOfTrigger(details.trigger?.id) ?? state.lastSheet,
      })
      return
    }
    dispatch({ type: 'cancel', via: cancelWayOf(details.reason) })
  }

  const moveBetweenRows = (event: KeyboardEvent<HTMLElement>): void => {
    const rowIds = rowDomIdsOf(sheet)
    const current = event.target instanceof HTMLElement ? event.target.id : ''
    const nextId = idForListKey(event.key, rowIds, rowIds.indexOf(current))
    // A key that is no arrow, Home or End is left to the browser
    if (nextId === null) {
      return
    }
    event.preventDefault()
    document.getElementById(nextId)?.focus()
  }

  return (
    <Dialog.Root
      onOpenChange={changeOpen}
      open={state.openSheet !== null}
      triggerId={triggerIdOf(state.lastSheet)}
    >
      <AppScreen inert={state.openSheet !== null}>
        <PopupDemoPage
          lead="Press an opener. The rows are full-width buttons: the arrow keys move between them, and Escape, Cancel and a press on the dimmed page all cancel. Nothing is shared or deleted."
          states={NAMED_STATES}
          statesIntro={STATES_INTRO}
          title="Notes"
        >
          <article
            aria-label="Trip ideas"
            className="rounded-lg border border-white/10 bg-neutral-950 p-4"
          >
            <h2 className="text-base font-semibold text-neutral-50">
              Trip ideas
            </h2>
            <p className="mt-1 text-sm text-neutral-300">
              214 words, edited a minute ago. Three places to see and two to
              book.
            </p>
          </article>
          <OpenerList
            items={ACTION_SHEETS.map((candidate, index) => ({
              id: candidate.id,
              caption: candidate.caption,
              trigger: (
                <Dialog.Trigger
                  className={MENU_TRIGGER_CLASS}
                  id={triggerIdOf(candidate.id)}
                  // The first opener is where the reader's work starts when the stage lets them in
                  {...(index === 0 ? { 'data-specimen-start': '' } : {})}
                >
                  {candidate.triggerLabel}
                </Dialog.Trigger>
              ),
            }))}
            label="Sheets"
          />
          <StatusLine label="Last choice" message={state.message} />
        </PopupDemoPage>
      </AppScreen>
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP_CLASS} />
        <Dialog.Popup
          className={SHEET_POPUP_CLASS}
          data-specimen-overlay=""
          initialFocus={(): boolean => {
            // The sheet gives its first row the focus itself, scrolling only for a key: Base UI's own focus came while
            // the sheet still stood below the window, and WebKit and Firefox scrolled the page around the stage 503 to
            // 645px to reach it (#850)
            handFocusWherePressed(
              document.getElementById(initialRowDomIdOf(sheet)),
            )
            return false
          }}
          onKeyDown={moveBetweenRows}
        >
          <div className={SHEET_GROUP_CLASS}>
            {/* A sheet with a title shows it with its message; one without still has a name for a screen reader */}
            {sheet.title === null ? (
              <Dialog.Title className="sr-only">
                {sheet.accessibleName}
              </Dialog.Title>
            ) : (
              <div className={SHEET_HEADER_CLASS}>
                <Dialog.Title className={SHEET_TITLE_CLASS}>
                  {sheet.title}
                </Dialog.Title>
                {sheet.message === null ? null : (
                  <Dialog.Description className={SHEET_MESSAGE_CLASS}>
                    {sheet.message}
                  </Dialog.Description>
                )}
              </div>
            )}
            <ul className={SHEET_LIST_CLASS}>
              {sheet.actions.map((action) => (
                <li key={action.id}>
                  <button
                    aria-disabled={
                      action.disabledReason === null ? undefined : true
                    }
                    className={
                      action.isDestructive ? DESTRUCTIVE_ROW_CLASS : ROW_CLASS
                    }
                    id={rowDomId(sheet.id, action.id)}
                    onClick={() => {
                      dispatch({ type: 'choose', actionId: action.id })
                    }}
                    type="button"
                  >
                    {action.label}
                    {/* A row that is off says why under its words */}
                    {action.disabledReason === null ? null : (
                      <span className={ROW_REASON_CLASS}>
                        {action.disabledReason}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className={SHEET_GROUP_CLASS}>
            <Dialog.Close
              className={CANCEL_ROW_CLASS}
              id={rowDomId(sheet.id, CANCEL_ROW_ID)}
            >
              Cancel
            </Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
