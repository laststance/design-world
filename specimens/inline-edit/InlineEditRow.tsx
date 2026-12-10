import { useId } from 'react'
import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { ReservedLines } from '../shared/ReservedLines.tsx'
import { ReservedNote } from '../shared/ReservedNote.tsx'

import { ROW_CLASS, ROW_HINT_CLASS, ROW_LABEL_CLASS } from './class-names.ts'
import { errorSentencesOf, statusSentencesOf } from './edit-model.ts'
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
 * No step moves what lies under the row (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep
 * their room from the start"): the input is as tall as the read view, an error takes the hint's place over a reserve of
 * every error the value can have, and the status line keeps the room of its longest sentence. Before, the saving line
 * and the error line came between the input and the hint, and the status line grew to two lines on a phone, so the rows
 * below dropped 16 to 46px (the review of #566).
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
  const hasError = state.error !== null

  return (
    <div className={ROW_CLASS} data-phase={state.phase} data-row={rules.noun}>
      <p className={ROW_LABEL_CLASS} id={labelId}>
        {label}
      </p>
      <div className="min-h-11">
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
      {/* The hint's place: the error stands over the hint while the draft is wrong, and the place keeps the room of every error the value can have */}
      <ReservedLines
        lines={[
          errorSentencesOf(rules).map((sentence) => `Error: ${sentence}`),
        ]}
      >
        <div className="grid">
          <p
            className={`${ROW_HINT_CLASS} col-start-1 row-start-1 ${hasError ? 'invisible' : ''}`}
            id={hintId}
          >
            Click the value, or press Enter or F2, to edit. Enter saves, Escape
            cancels, and leaving the box saves.
          </p>
          {/* The live region stands from the start, so that the error that comes into it is said; empty, it is no paragraph */}
          <div aria-live="polite" className="col-start-1 row-start-1">
            {hasError ? (
              <p className={FIELD_ERROR_CLASS} id={errorId}>
                <ErrorIcon className={ERROR_ICON_CLASS} />
                <span>Error: {state.error}</span>
              </p>
            ) : null}
          </div>
        </div>
      </ReservedLines>
      <ReservedNote
        sentences={Object.values(statusSentencesOf(rules.noun))}
        words={state.message}
      />
    </div>
  )
}
