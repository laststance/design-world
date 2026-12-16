import { useEffect, useRef } from 'react'
import type { ReactElement, RefObject } from 'react'

import { handFocusWherePressed } from '../shared/hand-focus.ts'

import {
  ACTION_CLASS,
  BAR_NOTE_CLASS,
  COUNT_CLASS,
  DANGER_ACTION_CLASS,
} from './class-names.ts'

/** What {@link useDeleteQuestionFocus} gives a bar or a header that asks before it deletes. */
interface DeleteQuestionRefs {
  /** The Delete button that asked: the focus returns to it when the question is put away. */
  readonly deleteRef: RefObject<HTMLButtonElement | null>
  /** The Cancel button of the question: the safe answer, which has the focus while the question stands. */
  readonly cancelRef: RefObject<HTMLButtonElement | null>
}

/**
 * Looks after the focus around a delete question: while the question stands the focus is on Cancel, the safe answer, and
 * when it is put away without a delete the focus goes back to the Delete button that asked. After a press the focus
 * moves with no scroll and no keyboard ring; after a key the browser brings it into view with the ring
 * ({@link handFocusWherePressed}). A bare `focus()` made WebKit reveal Cancel with the specimen's 64 px scroll padding
 * around it: in the entry page's stage, where the floating bar's Cancel stands 25 px over the frame's foot, the entry
 * page scrolled 35 to 38 px under the pointer, and a second press where Delete stood landed on a row (tlwp-dr-1).
 *
 * The parcel list's bar and every bulk-selection variant's actions call it.
 *
 * @param isConfirming - Whether the question is on the bar.
 * @returns The refs of the Delete and Cancel buttons.
 *
 * @example
 * ```tsx
 * const { deleteRef, cancelRef } = useDeleteQuestionFocus(state.isConfirmingDelete)
 * ```
 */
export function useDeleteQuestionFocus(
  isConfirming: boolean,
): DeleteQuestionRefs {
  const deleteRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const hasAsked = useRef(false)
  useEffect(() => {
    // The question is on: Cancel has the focus
    if (isConfirming) {
      hasAsked.current = true
      handFocusWherePressed(cancelRef.current)
      return
    }
    // The question was put away without a delete: the focus goes back to Delete
    if (hasAsked.current) {
      hasAsked.current = false
      handFocusWherePressed(deleteRef.current)
    }
  }, [isConfirming])
  return { deleteRef, cancelRef }
}

/** What {@link DeleteQuestion} draws. */
interface DeleteQuestionProps {
  /** The question in words: `Delete 3 parcels?`. */
  readonly question: string
  /** The words of the Delete button: `Delete 3`. */
  readonly confirmLabel: string
  /** The sentence that says what the delete will do, or what it will leave alone. */
  readonly note: string
  /** The Cancel button's ref, from {@link useDeleteQuestionFocus}. */
  readonly cancelRef: RefObject<HTMLButtonElement | null>
  /** Called when the reader answers Cancel. */
  readonly onCancel: () => void
  /** Called when the reader answers Delete. */
  readonly onConfirm: () => void
}

/**
 * The question that takes the place of a bar's actions when Delete is pressed: the question, Cancel, Delete, and a note.
 *
 * The parcel list's bar and the inspector's actions draw it. The toolbar swap, the smart select, the sticky header and
 * the floating bar draw the question's words apart and keep each answer in a cell with the action it replaces
 * ({@link SelectionActions}).
 *
 * @param props - The question, the label of Delete, the note, the Cancel ref and the two answers.
 * @returns The question's parts, for a row that wraps.
 *
 * @example
 * ```tsx
 * <DeleteQuestion cancelRef={cancelRef} confirmLabel="Delete 3" note="..." onCancel={cancel} onConfirm={confirm} question="Delete 3 packs?" />
 * ```
 */
export function DeleteQuestion({
  question,
  confirmLabel,
  note,
  cancelRef,
  onCancel,
  onConfirm,
}: DeleteQuestionProps): ReactElement {
  return (
    <>
      <p className={COUNT_CLASS}>{question}</p>
      <button
        className={ACTION_CLASS}
        onClick={onCancel}
        ref={cancelRef}
        type="button"
      >
        Cancel
      </button>
      <button className={DANGER_ACTION_CLASS} onClick={onConfirm} type="button">
        {confirmLabel}
      </button>
      <p className={BAR_NOTE_CLASS}>{note}</p>
    </>
  )
}
