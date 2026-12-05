import { useEffect, useRef } from 'react'
import type { ActionDispatch, ReactElement } from 'react'

import {
  ACTION_CLASS,
  BAR_CLASS,
  BAR_NOTE_CLASS,
  COUNT_CLASS,
  DANGER_CLASS,
} from './class-names.ts'
import { moveBlockedReason, parcelsIn } from './parcel-model.ts'
import type { ParcelAction, ParcelState } from './parcel-model.ts'

/** What {@link ActionBar} draws. */
interface ActionBarProps {
  /** The list's state: what is ticked, and whether a delete waits for its confirmation. */
  readonly state: ParcelState
  /** Moves the list on. */
  readonly dispatch: ActionDispatch<[action: ParcelAction]>
}

/**
 * The bulk action bar: it stands at the bottom centre of the window while at least one parcel is ticked, and says how
 * many are, offers the actions that apply to all of them (Archive, Move and Delete) and a Clear button that unticks
 * everything and so takes the bar away. Move is off, and says why in words, while a held parcel is ticked. Delete asks
 * a second question in the bar itself, with the focus on the safe answer, Cancel. Escape, in the bar or in the list,
 * puts away the question first and the selection next.
 *
 * The specimen renders it only while something is ticked.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The bar.
 *
 * @example
 * ```tsx
 * <ActionBar dispatch={dispatch} state={state} />
 * ```
 */
export function ActionBar({ state, dispatch }: ActionBarProps): ReactElement {
  const count = state.selectedIds.length
  const blockedReason = moveBlockedReason(state)
  const deleteRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const { isConfirmingDelete } = state
  const hasAsked = useRef(false)
  // The question takes the focus to its safe answer, and the answer returns it to the Delete that asked
  useEffect(() => {
    // The question is on the bar: Cancel has the focus
    if (isConfirmingDelete) {
      hasAsked.current = true
      cancelRef.current?.focus()
      return
    }
    // The question was put away without a delete: the focus goes back to Delete
    if (hasAsked.current) {
      hasAsked.current = false
      deleteRef.current?.focus()
    }
  }, [isConfirmingDelete])
  return (
    <div
      aria-label="Actions for the ticked parcels"
      className={BAR_CLASS}
      role="region"
    >
      {isConfirmingDelete ? (
        <>
          <p className={COUNT_CLASS}>Delete {parcelsIn(count)}?</p>
          <button
            className={ACTION_CLASS}
            onClick={() => {
              dispatch({ type: 'cancelDelete' })
            }}
            ref={cancelRef}
            type="button"
          >
            Cancel
          </button>
          <button
            className={`${ACTION_CLASS} ${DANGER_CLASS}`}
            onClick={() => {
              dispatch({ type: 'confirmDelete' })
            }}
            type="button"
          >
            Delete {count}
          </button>
          <p className={BAR_NOTE_CLASS}>
            This takes {parcelsIn(count)} out of the list.
          </p>
        </>
      ) : (
        <>
          <p className={COUNT_CLASS}>{count} selected</p>
          <button
            className={ACTION_CLASS}
            onClick={() => {
              dispatch({ type: 'archive' })
            }}
            type="button"
          >
            Archive
          </button>
          <button
            aria-describedby={blockedReason === null ? undefined : 'move-off'}
            aria-disabled={blockedReason === null ? undefined : true}
            className={ACTION_CLASS}
            onClick={() => {
              dispatch({ type: 'move' })
            }}
            type="button"
          >
            Move
          </button>
          <button
            className={`${ACTION_CLASS} ${DANGER_CLASS}`}
            onClick={() => {
              dispatch({ type: 'askDelete' })
            }}
            ref={deleteRef}
            type="button"
          >
            Delete
          </button>
          <button
            className={ACTION_CLASS}
            onClick={() => {
              dispatch({ type: 'clear' })
            }}
            type="button"
          >
            Clear
          </button>
          {blockedReason === null ? null : (
            <p className={BAR_NOTE_CLASS} id="move-off">
              Move is off. {blockedReason}
            </p>
          )}
        </>
      )}
    </div>
  )
}
