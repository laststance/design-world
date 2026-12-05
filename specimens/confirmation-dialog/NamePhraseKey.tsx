import type { ReactElement } from 'react'

import { SampleSizedButton } from '../shared/SampleSizedButton.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_FIELD_CLASS,
  SAMPLE_FIELD_MATCHED_CLASS,
} from './class-names.ts'
import {
  SAMPLE_DELETE_OFF_CLASS,
  SAMPLE_DELETE_ON_CLASS,
  SAMPLE_DIALOG_CLASS,
  SAMPLE_FAILURE_CLASS,
  SAMPLE_LABEL_CLASS,
  SAMPLE_NOTE_CLASS,
} from './name-phrase-class-names.ts'
import { CONFIRM_PHRASE, PROJECT_NAME } from './name-phrase-model.ts'

/** How a sample dialog's Delete button looks. */
type SampleDelete = 'off' | 'on' | 'working'

/** What {@link SampleDialog} draws. */
interface SampleDialogProps {
  /** What the sample's name field holds. */
  readonly name: string
  /** What the sample's phrase field holds. */
  readonly phrase: string
  /** How the Delete button looks. */
  readonly button: SampleDelete
  /** A line under the fields: a message or a failure; none by default. */
  readonly note?: string
  /** Whether the note is a failure, which is drawn in rose; not by default. */
  readonly isFailure?: boolean
}

/**
 * The delete confirmation held still and small: the two fields as boxes (green while exact) and the Delete button in
 * one of its three looks, with a note under them where the state has one. It is a picture inside the key, so nothing in
 * it takes focus.
 *
 * {@link NamePhraseKey} draws one for each look of the dialog.
 *
 * @param props - The two typed values, the button's look and the note.
 * @returns The sample dialog.
 *
 * @example
 * ```tsx
 * <SampleDialog button="on" name="ledger-notes" phrase="delete my project" />
 * ```
 */
function SampleDialog({
  name,
  phrase,
  button,
  note,
  isFailure = false,
}: SampleDialogProps): ReactElement {
  return (
    <div className={SAMPLE_DIALOG_CLASS}>
      <p className={SAMPLE_LABEL_CLASS}>Project name</p>
      <p
        className={
          name === PROJECT_NAME
            ? SAMPLE_FIELD_MATCHED_CLASS
            : SAMPLE_FIELD_CLASS
        }
      >
        {name === '' ? ' ' : name}
      </p>
      <p className={SAMPLE_LABEL_CLASS}>Phrase</p>
      <p
        className={
          phrase === CONFIRM_PHRASE
            ? SAMPLE_FIELD_MATCHED_CLASS
            : SAMPLE_FIELD_CLASS
        }
      >
        {phrase === '' ? ' ' : phrase}
      </p>
      {note === undefined ? null : (
        <p className={isFailure ? SAMPLE_FAILURE_CLASS : SAMPLE_NOTE_CLASS}>
          {note}
        </p>
      )}
      <span
        className={
          button === 'off' ? SAMPLE_DELETE_OFF_CLASS : SAMPLE_DELETE_ON_CLASS
        }
      >
        {button === 'working' ? 'Deleting' : 'Delete project'}
      </span>
    </div>
  )
}

/** The sentence under the States heading: what the key is of, and where the live dialog is. */
const STATES_INTRO =
  'Each look of the confirmation, held still and named. The Delete project button above is the live one, and the switch under it makes the next delete fail so that the failed state can be reached.'

/** The states of the confirmation, named. The dialog is the real thing; here each look is held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Both fields empty',
    description:
      'Delete is dashed and dim, and the line under the fields says what turns it on. Both labels show the text to type.',
    sample: <SampleDialog button="off" name="" phrase="" />,
  },
  {
    id: 'name-only',
    name: 'Name typed only',
    description:
      'The name field turns green and its label gets a tick. The phrase is still wrong, so Delete stays off, and the line says which one.',
    sample: <SampleDialog button="off" name={PROJECT_NAME} phrase="" />,
  },
  {
    id: 'both',
    name: 'Both exact',
    description:
      'Both fields are green and Delete is on. A capital letter or a space off is no match.',
    sample: (
      <SampleDialog button="on" name={PROJECT_NAME} phrase={CONFIRM_PHRASE} />
    ),
  },
  {
    id: 'hover',
    name: 'Delete hovered',
    description:
      'Under a mouse the red turns a step lighter. A touch screen has no hover.',
    sample: (
      <SampleSizedButton look="hover" tone="danger">
        Delete project
      </SampleSizedButton>
    ),
  },
  {
    id: 'focus',
    name: 'Delete focused',
    description:
      'The keyboard is on Delete: a white ring stands off it. Focus never starts here: it starts in the name field.',
    sample: (
      <SampleSizedButton look="focus" tone="danger">
        Delete project
      </SampleSizedButton>
    ),
  },
  {
    id: 'press',
    name: 'Delete pressed',
    description:
      'While it is held down the button is darker than it is under a mouse, with or without reduced motion.',
    sample: (
      <SampleSizedButton look="press" tone="danger">
        Delete project
      </SampleSizedButton>
    ),
  },
  {
    id: 'working',
    name: 'Deleting',
    description:
      'What was typed stays in the fields, now read-only. Delete says Deleting with a spinner, cannot be pressed twice, and a line says what is happening.',
    sample: (
      <SampleDialog
        button="working"
        name={PROJECT_NAME}
        note="Deleting ledger-notes. Please wait."
        phrase={CONFIRM_PHRASE}
      />
    ),
  },
  {
    id: 'failed',
    name: 'Delete failed',
    description:
      'The dialog stays open with both fields as they were, and a message says nothing was removed and what to press.',
    sample: (
      <SampleDialog
        button="on"
        isFailure
        name={PROJECT_NAME}
        note="Could not delete. Nothing was removed."
        phrase={CONFIRM_PHRASE}
      />
    ),
  },
  {
    id: 'silent-reset',
    name: 'The fault to avoid: a silent reset',
    description:
      'A dialog that empties both fields and dims Delete the moment it is pressed, with no spinner and no words, leaves the reader guessing for as long as the work takes. This is never the working state.',
    sample: (
      <SampleDialog button="off" name="" note="Nothing says why." phrase="" />
    ),
  },
]

/**
 * The key of the name-and-phrase confirmation's states, named, under the page's danger zone.
 *
 * {@link NamePhraseConfirm} draws it at the end of the page.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <NamePhraseKey />
 * ```
 */
export function NamePhraseKey(): ReactElement {
  return <StateKeyList intro={STATES_INTRO} states={NAMED_STATES} />
}
