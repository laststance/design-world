import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
  PINNED_FORM_BUTTON_CLASS,
  PINNED_TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon } from '../shared/form-icons.tsx'
import { CheckIcon, CrossMarkIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  EDIT_BOX_CLASS,
  EDIT_BUTTONS_CLASS,
  EDIT_SAMPLE_CLASS,
  PINNED_READ_CLASS,
  SAMPLE_BUTTON_WORD_CLASS,
  SAMPLE_CANCEL_ICON_CLASS,
  SAVED_MARK_CLASS,
  SELECTED_TEXT_CLASS,
} from './class-names.ts'
import { statusSentencesOf } from './edit-model.ts'
import { PencilIcon } from './PencilIcon.tsx'
import { SavingIcon } from './SavingIcon.tsx'

/** What {@link ReadSample} draws. */
interface ReadSampleProps {
  /** The pinned look of the read view: a key of {@link PINNED_READ_CLASS}. */
  readonly look: keyof typeof PINNED_READ_CLASS
  /** The words of the value. */
  readonly text: string
  /** Whether the value is empty, which draws it as a quiet italic call to action; not by default. */
  readonly isEmpty?: boolean
}

/**
 * The read view pinned in one state: the same shape, words and pencil as the real button, with the state held on by
 * plain classes instead of by the pointer, the keyboard or a save. It holds no control and takes no focus.
 *
 * The state key below calls it for each look of the read view.
 *
 * @param props - The pinned look, the words and whether the value is empty.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ReadSample look="hover" text="Harbour Cup regatta" />
 * ```
 */
function ReadSample({
  look,
  text,
  isEmpty = false,
}: ReadSampleProps): ReactElement {
  return (
    <div className={`${PINNED_READ_CLASS[look]} flex-wrap gap-y-1`}>
      <span className={isEmpty ? 'italic text-neutral-300' : undefined}>
        {text}
      </span>
      <span className="flex items-center gap-2">
        {look === 'saved' ? (
          <span className={SAVED_MARK_CLASS}>
            <CheckIcon className="size-3.5" />
            Saved
          </span>
        ) : null}
        <PencilIcon />
      </span>
    </div>
  )
}

/** What {@link EditSample} draws. */
interface EditSampleProps {
  /** The pinned look of the input: a key of {@link PINNED_TEXT_CONTROL_CLASS}. */
  readonly look: keyof typeof PINNED_TEXT_CONTROL_CLASS
  /** What the input holds. */
  readonly value: string
  /** Whether a save is on its way: the input dims, a still spinner stands in Save, and both buttons are off; not by default. */
  readonly isSaving?: boolean
  /** The error that stands in the hint's place under the input; none by default. */
  readonly error?: string
  /** Whether the value's text is selected, as the live input selects it when it opens; not by default. */
  readonly isSelected?: boolean
}

/**
 * The edit view pinned in one state, as the live row draws it: the input with Save and Cancel beside it on its line
 * (their words where the sample has room for them, the marks of a phone in a narrower column), and an error, when there is one, in the hint's place under it. It holds no
 * control and takes no focus. The review of #566 (`pr566-dr-108`) found the key still drawing the input alone, with a
 * saving line under it, after the live row had moved Save and Cancel beside the input.
 *
 * The state key below calls it for the editing, saving and error states.
 *
 * @param props - The pinned look, the value, whether a save is on its way and the error.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <EditSample look="focus" value="Harbour Cup regatta" />
 * ```
 */
function EditSample({
  look,
  value,
  isSaving = false,
  error,
  isSelected = false,
}: EditSampleProps): ReactElement {
  // A save on its way dims the input as `read-only` does, and turns both buttons off
  const inputOff = isSaving ? 'opacity-70' : ''
  const buttonOff = isSaving ? 'opacity-60' : ''
  return (
    <div className={EDIT_SAMPLE_CLASS}>
      <div className={EDIT_BOX_CLASS}>
        <div
          className={`${PINNED_TEXT_CONTROL_CLASS[look]} flex items-center ${inputOff}`}
        >
          {/* An empty input keeps its line; a value opened for editing is drawn selected, in the live input's colours */}
          {value === '' ? (
            <span className="text-neutral-400">&nbsp;</span>
          ) : (
            <span className={isSelected ? SELECTED_TEXT_CLASS : undefined}>
              {value}
            </span>
          )}
        </div>
        <div className={EDIT_BUTTONS_CLASS}>
          <span className={`${PINNED_FORM_BUTTON_CLASS.primary} ${buttonOff}`}>
            {/* The spinner of a save stands where the check stands, held still as every sample is */}
            {isSaving ? (
              <SavingIcon isStill />
            ) : (
              <CheckIcon className="size-4" />
            )}
            <span className={SAMPLE_BUTTON_WORD_CLASS}>Save</span>
          </span>
          <span
            className={`${PINNED_FORM_BUTTON_CLASS.secondary} ${buttonOff}`}
          >
            <CrossMarkIcon className={SAMPLE_CANCEL_ICON_CLASS} />
            <span className={SAMPLE_BUTTON_WORD_CLASS}>Cancel</span>
          </span>
        </div>
      </div>
      {/* Only the error state has a line in the hint's place */}
      {error === undefined ? null : (
        <p className={FIELD_ERROR_CLASS}>
          <ErrorIcon className={ERROR_ICON_CLASS} />
          <span>Error: {error}</span>
        </p>
      )}
    </div>
  )
}

/**
 * The states of the inline edit, named. The rows above show each of them as they are used; the key under them holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'read',
    name: 'Read',
    description:
      'The value reads as plain text with a pencil at its end. The pencil is always drawn, because a hover-only signifier is missing for a finger.',
    sample: <ReadSample look="rest" text="Harbour Cup regatta" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the value: a faint surface and an edge appear, so that text that can be edited does not look like text that cannot.',
    sample: <ReadSample look="hover" text="Harbour Cup regatta" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the value: a white outline stands off it. Enter, Space or F2 opens the input. The read view is a button, 44 px tall, so a finger can open it too.',
    sample: <ReadSample look="focus" text="Harbour Cup regatta" />,
  },
  {
    id: 'editing',
    name: 'Editing',
    description:
      "The input takes the value's place with the text selected and the focus on it, and Save and Cancel stand on its line. Enter or Save keeps the change, Escape or Cancel throws it away.",
    sample: <EditSample isSelected look="focus" value="Harbour Cup regatta" />,
  },
  {
    id: 'saving',
    name: 'Saving',
    description:
      'A kept change is on its way: the input is read-only but keeps the focus, a spinner turns in Save, and the line under the row says Saving. Save and Cancel are off.',
    sample: <EditSample isSaving look="rest" value="Harbour Cup 2027" />,
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'A project name cannot be empty. The input stays open with a rose edge, an error line with an icon takes the place of the hint, and nothing is saved until it is fixed.',
    sample: (
      <EditSample
        error="Enter a project name. It cannot be empty."
        look="invalid"
        value=""
      />
    ),
  },
  {
    id: 'saved',
    name: 'Saved',
    description:
      'The row is plain text again, with a green edge and a Saved mark for a moment. A status line says the value is saved, and the focus is back on the value.',
    sample: <ReadSample look="saved" text="Harbour Cup 2027" />,
  },
  {
    id: 'empty',
    name: 'Empty value',
    description:
      'An empty value says what to do instead: Add a note, in a quiet italic. It is a button like any other value.',
    sample: <ReadSample isEmpty look="rest" text="Add a note" />,
  },
  {
    id: 'cancelled',
    name: 'Cancelled',
    description:
      'Escape or Cancel throws the draft away, closes the input and says so. The old value is back, untouched, and the focus returns to it.',
    sample: (
      <div className="grid gap-2">
        <ReadSample look="rest" text="Harbour Cup regatta" />
        <p className="text-sm text-neutral-200">
          {statusSentencesOf('project name').cancelled}
        </p>
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the inline edit, held still and named. Use the rows above to see each one as it happens.'
