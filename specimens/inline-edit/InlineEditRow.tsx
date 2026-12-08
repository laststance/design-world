import { useId } from 'react'
import type { ReactElement } from 'react'

import { ROW_CLASS, ROW_HINT_CLASS, ROW_LABEL_CLASS } from './class-names.ts'
import type { EditRules } from './edit-model.ts'
import { EditView } from './EditView.tsx'
import { ReadView } from './ReadView.tsx'
import { useInlineEdit } from './use-inline-edit.ts'

/** What {@link InlineEditRow} draws. */
interface InlineEditRowProps {
  /** The label of the value, which names both the button and the input. */
  readonly label: string
  /** The value the row starts with; an empty string starts it empty. */
  readonly initialValue: string
  /** What the read view says while the value is empty, such as "Add a note". */
  readonly emptyText: string
  /** The rules of the value: whether it is required, how long it may be, and what it is called in a sentence. */
  readonly rules: EditRules
  /** Whether this row holds the control the stage's frame puts the focus on first; not by default. */
  readonly isStart?: boolean
}

/**
 * One value that reads as text and becomes an input in the same place. A click, Enter or Space on the read view, or F2
 * from the keyboard, opens the input with the value selected. Enter or the Save button keeps the change, Escape or the
 * Cancel button throws it away, and leaving the input keeps it too. A value that is empty where one is required, or too
 * long, stays open with an error line and is never saved. A kept change takes a moment to save, then the row shows a
 * Saved mark and the keyboard's focus returns to the read view. A line under the row says each step in words.
 *
 * The project details specimen draws one row for each value it lets the reader edit.
 *
 * @param props - The label, the starting value, the empty text, the rules and whether this row starts the focus.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <InlineEditRow emptyText="Add a note" initialValue="" label="Note" rules={{ isRequired: false, maxLength: 80, noun: 'note' }} />
 * ```
 */
export function InlineEditRow({
  label,
  initialValue,
  emptyText,
  rules,
  isStart = false,
}: InlineEditRowProps): ReactElement {
  const edit = useInlineEdit(rules, initialValue)
  const labelId = useId()
  const valueId = useId()
  const hintId = useId()
  const errorId = useId()
  const { state } = edit
  const isOpen = state.phase === 'editing' || state.phase === 'saving'

  return (
    <div className={ROW_CLASS} data-phase={state.phase} data-row={rules.noun}>
      <p className={ROW_LABEL_CLASS} id={labelId}>
        {label}
      </p>
      <div className="min-h-24 sm:min-h-11">
        {isOpen ? (
          <EditView
            edit={edit}
            errorId={errorId}
            hintId={hintId}
            labelId={labelId}
          />
        ) : (
          <ReadView
            buttonRef={edit.readRef}
            emptyText={emptyText}
            hintId={hintId}
            isSaved={state.phase === 'saved'}
            isStart={isStart}
            labelId={labelId}
            onBegin={edit.begin}
            value={state.saved}
            valueId={valueId}
          />
        )}
      </div>
      <p className={ROW_HINT_CLASS} id={hintId}>
        Click the value, or press Enter or F2, to edit. Enter saves, Escape
        cancels, and leaving the box saves.
      </p>
      <p className={ROW_HINT_CLASS} data-row-status="" role="status">
        {state.message}
      </p>
    </div>
  )
}
