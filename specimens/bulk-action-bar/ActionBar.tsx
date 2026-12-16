import type { ActionDispatch, ReactElement } from 'react'

import {
  BAR_CLASS,
  BAR_NOTE_CLASS,
  BAR_QUESTION_NOTE_CLASS,
  COUNT_CLASS,
  PARCEL_ACTION_CLASS,
  PARCEL_CELL_ACTION_CLASS,
  PARCEL_CELL_CLASS,
  PARCEL_CELL_DANGER_ACTION_CLASS,
  PARCEL_WORDS_CLASS,
} from './class-names.ts'
import { useDeleteQuestionFocus } from './delete-question.tsx'
import { moveBlockedReason, parcelsIn } from './parcel-model.ts'
import type { ParcelAction, ParcelState } from './parcel-model.ts'

/** What {@link ActionBar} draws. */
interface ActionBarProps {
  /** The list's state: what is ticked, and whether a delete waits for its confirmation. */
  readonly state: ParcelState
  /** Moves the list on. */
  readonly dispatch: ActionDispatch<[action: ParcelAction]>
  /** Whether the bar has been asked to go and is leaving: it is out of reach until it is gone; not by default. */
  readonly isLeaving?: boolean
}

/**
 * The bulk action bar: it stands at the bottom centre of the window while at least one parcel is ticked, and says how
 * many are, offers the actions that apply to all of them (Archive, Move and Delete) and a Clear button: pressing it
 * takes every tick away, and the bar goes with them. Move is off, and says why in words, while a held parcel is ticked. Delete asks
 * a second question in the bar itself, with the focus on the safe answer, Cancel. Escape, in the bar or in the list,
 * puts away the question first and the selection next.
 *
 * While Delete asks, its question and what it will do take the count's place, and its answers take the actions'
 * places: the Delete that confirms shares a cell with Move, and Cancel one with Delete, each cell as wide as the wider of
 * the two, so that a second press anywhere Delete stood answers Cancel (#1111). Clear stays where it was, and the
 * sentence that says why Move is off keeps its room unseen, so the press moves no control. Archive keeps its room on a
 * phone, where the four actions share a line, and from 30rem gives it to the question's words, which grow into it.
 *
 * The specimen renders it only while something is ticked, and while it leaves afterwards.
 *
 * @param props - The list's state, its dispatcher and whether the bar is leaving.
 * @returns The bar.
 *
 * @example
 * ```tsx
 * <ActionBar dispatch={dispatch} state={state} />
 * ```
 */
export function ActionBar({
  state,
  dispatch,
  isLeaving = false,
}: ActionBarProps): ReactElement {
  const count = state.selectedIds.length
  const blockedReason = moveBlockedReason(state)
  const { isConfirmingDelete } = state
  const { deleteRef, cancelRef } = useDeleteQuestionFocus(isConfirmingDelete)
  // Of an action and the answer that takes its place, the one not shown keeps its room unseen
  const actionLook = isConfirmingDelete ? 'invisible' : ''
  const answerLook = isConfirmingDelete ? '' : 'invisible'
  // Archive, which no answer replaces, keeps its room on a phone's line of actions, and from 30rem gives it to the words
  const archiveLook = isConfirmingDelete ? 'invisible min-[30rem]:hidden' : ''
  return (
    <div
      aria-label="Actions for the ticked parcels"
      className={BAR_CLASS}
      data-leaving={isLeaving ? '' : undefined}
      inert={isLeaving}
      role="region"
    >
      <div className={PARCEL_WORDS_CLASS}>
        {isConfirmingDelete ? (
          <>
            <p className={COUNT_CLASS}>Delete {parcelsIn(count)}?</p>
            <p className={BAR_QUESTION_NOTE_CLASS}>
              This takes {parcelsIn(count)} out of the list.
            </p>
          </>
        ) : (
          <p className={COUNT_CLASS}>{count} selected</p>
        )}
      </div>
      <button
        className={`${PARCEL_ACTION_CLASS} ${archiveLook}`}
        onClick={() => {
          dispatch({ type: 'archive' })
        }}
        type="button"
      >
        Archive
      </button>
      <div className={PARCEL_CELL_CLASS}>
        <button
          aria-describedby={blockedReason === null ? undefined : 'move-off'}
          aria-disabled={blockedReason === null ? undefined : true}
          className={`${PARCEL_CELL_ACTION_CLASS} ${actionLook}`}
          onClick={() => {
            dispatch({ type: 'move' })
          }}
          type="button"
        >
          Move
        </button>
        <button
          className={`${PARCEL_CELL_DANGER_ACTION_CLASS} ${answerLook}`}
          onClick={() => {
            dispatch({ type: 'confirmDelete' })
          }}
          type="button"
        >
          Delete {count}
        </button>
      </div>
      <div className={PARCEL_CELL_CLASS}>
        <button
          className={`${PARCEL_CELL_DANGER_ACTION_CLASS} ${actionLook}`}
          onClick={() => {
            dispatch({ type: 'askDelete' })
          }}
          ref={deleteRef}
          type="button"
        >
          Delete
        </button>
        <button
          className={`${PARCEL_CELL_ACTION_CLASS} ${answerLook}`}
          onClick={() => {
            dispatch({ type: 'cancelDelete' })
          }}
          ref={cancelRef}
          type="button"
        >
          Cancel
        </button>
      </div>
      <button
        className={PARCEL_ACTION_CLASS}
        onClick={(event) => {
          // WebKit leaves the focus where it was when a mouse presses a button: Clear takes it, so that the bar's
          // leaving hands it to the list's own check box in every browser
          event.currentTarget.focus()
          dispatch({ type: 'clear' })
        }}
        type="button"
      >
        Clear
      </button>
      {blockedReason === null ? null : (
        <p className={`${BAR_NOTE_CLASS} ${actionLook}`} id="move-off">
          Move is off. {blockedReason}
        </p>
      )}
    </div>
  )
}
