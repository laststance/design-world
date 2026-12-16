import { useEffect, useRef } from 'react'
import type { ReactElement, RefObject } from 'react'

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
 * when it is put away without a delete the focus goes back to the Delete button that asked.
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
      cancelRef.current?.focus()
      return
    }
    // The question was put away without a delete: the focus goes back to Delete
    if (hasAsked.current) {
      hasAsked.current = false
      deleteRef.current?.focus()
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
  /**
   * Whether the words (the question and the note) are drawn by the caller, in a place of their own, and only the two
   * buttons are drawn here; not by default. The two buttons then stand Delete first and Cancel second, in the places of
   * the two actions they replace, so that a second press where Delete stood answers Cancel: in the swapped row the
   * confirming Delete came under the pointer that had just pressed Delete (#657).
   */
  readonly isTextApart?: boolean
}

/**
 * The question that takes the place of a bar's actions when Delete is pressed: the question, Cancel, Delete, and a note.
 *
 * The parcel list's bar and the actions of every bulk-selection variant but the floating bar draw it; the floating bar
 * keeps each answer in a cell with the action it replaces ({@link FloatingBarActions}).
 *
 * @param props - The question, the label of Delete, the note, the Cancel ref, the two answers and whether the words are
 *   drawn elsewhere.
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
  isTextApart = false,
}: DeleteQuestionProps): ReactElement {
  const cancel = (
    <button
      className={ACTION_CLASS}
      onClick={onCancel}
      ref={cancelRef}
      type="button"
    >
      Cancel
    </button>
  )
  const confirm = (
    <button className={DANGER_ACTION_CLASS} onClick={onConfirm} type="button">
      {confirmLabel}
    </button>
  )
  // Buttons whose words stand apart take the actions' places, Cancel where Delete was
  if (isTextApart) {
    return (
      <>
        {confirm}
        {cancel}
      </>
    )
  }
  return (
    <>
      <p className={COUNT_CLASS}>{question}</p>
      {cancel}
      {confirm}
      <p className={BAR_NOTE_CLASS}>{note}</p>
    </>
  )
}
