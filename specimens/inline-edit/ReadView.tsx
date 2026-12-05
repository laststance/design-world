import type { ReactElement, RefObject } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import { READ_BUTTON_CLASS, SAVED_MARK_CLASS } from './class-names.ts'
import { PencilIcon } from './PencilIcon.tsx'

/** The key that opens the editor from the keyboard, as a spreadsheet and a file manager use it. */
const EDIT_KEY = 'F2'

/** What {@link ReadView} draws. */
interface ReadViewProps {
  /** The value to show; an empty string shows {@link ReadViewProps.emptyText} instead. */
  readonly value: string
  /** What the view says while the value is empty, such as "Add a note". */
  readonly emptyText: string
  /** Whether the value was just saved, which draws the green edge and the Saved mark. */
  readonly isSaved: boolean
  /** Whether this is the control the stage's frame puts the focus on first. */
  readonly isStart: boolean
  /** The ids that name the button: the row's label and the value's own words. */
  readonly labelId: string
  /** The id of the words of the value, which the button's name ends with. */
  readonly valueId: string
  /** The id of the hint line, which describes the button. */
  readonly hintId: string
  /** The button, so that the row can put the focus back on it. */
  readonly buttonRef: RefObject<HTMLButtonElement | null>
  /** Opens the editor: called by a click, Enter, Space and F2. */
  readonly onBegin: () => void
}

/**
 * The read view of a value: its text in a button with a pencil that is always drawn. A click, Enter or Space opens the
 * editor, and so does F2. The button's name is the row's label followed by the value, so a screen reader says what the
 * value is of before what it holds.
 *
 * {@link InlineEditRow} draws it while the row is not open.
 *
 * @param props - The value, its empty text, whether it was just saved, the ids, the ref and the handler.
 * @returns The button.
 *
 * @example
 * ```tsx
 * <ReadView buttonRef={ref} emptyText="Add a note" hintId="h" isSaved={false} isStart={false} labelId="l" onBegin={open} value="" valueId="v" />
 * ```
 */
export function ReadView({
  value,
  emptyText,
  isSaved,
  isStart,
  labelId,
  valueId,
  hintId,
  buttonRef,
  onBegin,
}: ReadViewProps): ReactElement {
  return (
    <button
      aria-describedby={hintId}
      aria-labelledby={`${labelId} ${valueId}`}
      className={READ_BUTTON_CLASS}
      data-empty={value === '' ? '' : undefined}
      data-saved={isSaved ? '' : undefined}
      data-specimen-start={isStart ? '' : undefined}
      onClick={onBegin}
      onKeyDown={(event) => {
        // F2 opens the editor, as it does in a spreadsheet
        if (event.key === EDIT_KEY) {
          event.preventDefault()
          onBegin()
        }
      }}
      ref={buttonRef}
      type="button"
    >
      <span className="min-w-0 break-words" id={valueId}>
        {value === '' ? emptyText : value}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {isSaved ? (
          <span className={SAVED_MARK_CLASS}>
            <CheckIcon className="size-3.5" />
            Saved
          </span>
        ) : null}
        <PencilIcon />
      </span>
    </button>
  )
}
