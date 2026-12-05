import type { ReactElement } from 'react'

import {
  ERROR_ICON_CLASS,
  FIELD_ERROR_CLASS,
  FIELD_HINT_CLASS,
  FIELD_LABEL_CLASS,
  PINNED_PRIMARY_BUTTON_CLASS,
  PINNED_TEXT_CONTROL_CLASS,
} from '../shared/form-class-names.ts'
import { ErrorIcon, SpinnerIcon } from '../shared/form-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SUCCESS_CLASS,
  SUCCESS_TITLE_CLASS,
  SUMMARY_CLASS,
  SUMMARY_SAMPLE_ROW_CLASS,
  SUMMARY_TITLE_CLASS,
} from './class-names.ts'

/** What {@link FieldSample} draws. */
interface FieldSampleProps {
  /** The pinned look of the control: a key of {@link PINNED_TEXT_CONTROL_CLASS}. */
  readonly look: keyof typeof PINNED_TEXT_CONTROL_CLASS
  /** What the control shows; an empty string draws a quiet placeholder. */
  readonly value: string
  /** The error line under the control; none by default. */
  readonly error?: string
}

/**
 * A field pinned in one state: the same label, helper line and control as the real field, drawn from plain classes so
 * that it holds no control and takes no focus. The page hides it from assistive technology.
 *
 * The state key below calls it once for each look of a field.
 *
 * @param props - The pinned look, the value and the error line.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <FieldSample look="rest" value="" />
 * ```
 */
function FieldSample({ look, value, error }: FieldSampleProps): ReactElement {
  return (
    <div className="grid gap-1.5">
      <p className={FIELD_LABEL_CLASS}>Email</p>
      <p className={FIELD_HINT_CLASS}>The welcome note is sent here.</p>
      <div className={`${PINNED_TEXT_CONTROL_CLASS[look]} flex items-center`}>
        {value === '' ? (
          <span className="text-neutral-400">name@example.com</span>
        ) : (
          value
        )}
      </div>
      {error === undefined ? null : (
        <p className={FIELD_ERROR_CLASS}>
          <ErrorIcon className={ERROR_ICON_CLASS} />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

/**
 * The states of the form, named. The form above shows each of them as it is used; the key under it holds each still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'pristine',
    name: 'Pristine',
    description:
      'Nothing is entered and nothing is wrong yet. A form that shows errors before the first press scolds a reader who has not started.',
    sample: <FieldSample look="rest" value="" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'Tab onto a field: a white outline stands off its edge. The label, the helper line and the error are tied to it, so a screen reader reads them with it.',
    sample: <FieldSample look="focus" value="mira@" />,
  },
  {
    id: 'invalid',
    name: 'Invalid after Join',
    description:
      'The press of Join judges every field. A wrong one takes a rose edge and an error line with an icon and the word Error, and the focus moves to the first one.',
    sample: (
      <FieldSample
        error="Error: Write the email like name@example.com."
        look="invalid"
        value="mira@"
      />
    ),
  },
  {
    id: 'summary',
    name: 'Error summary',
    description:
      'At the top of the form a panel counts the problems and lists each as a row that takes the focus to its field. It follows the fields: fix one and its row goes.',
    sample: (
      <div className={SUMMARY_CLASS}>
        <p className={SUMMARY_TITLE_CLASS}>
          <ErrorIcon className={ERROR_ICON_CLASS} />
          There are 2 problems
        </p>
        <p className={SUMMARY_SAMPLE_ROW_CLASS}>
          Full name: Enter your full name.
        </p>
        <p className={SUMMARY_SAMPLE_ROW_CLASS}>
          Email: Enter your email address.
        </p>
      </div>
    ),
  },
  {
    id: 'sending',
    name: 'Sending',
    description:
      'While the server answers the fields and the button are off, the button shows a spinner and says Joining, and the form is marked busy. A second press cannot send twice.',
    sample: (
      <span className={PINNED_PRIMARY_BUTTON_CLASS}>
        <SpinnerIcon className="size-4" />
        Joining…
      </span>
    ),
  },
  {
    id: 'server-error',
    name: 'Server error',
    description:
      'The server can refuse what the form accepted. Its words land beside the same field and in the summary, and the focus goes to that field. Editing it takes the error away.',
    sample: (
      <FieldSample
        error="Error: That crew code is already taken. Ask your coach for another."
        look="invalid"
        value="ORCA"
      />
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A field that cannot be changed now is dim, shows the not-allowed cursor and takes no focus. The signup turns every field off while it sends.',
    sample: <FieldSample look="disabled" value="mira@example.com" />,
  },
  {
    id: 'success',
    name: 'Success',
    description:
      'A signup the server takes replaces the form with a welcome. The focus lands on its heading, and a status line says the member number.',
    sample: (
      <div className={SUCCESS_CLASS}>
        <p className={SUCCESS_TITLE_CLASS}>Welcome aboard, Mira</p>
        <p className="text-sm text-neutral-100">
          Your member number is HRC-1043.
        </p>
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the form, held still and named. Use the signup above to see each one as it happens.'
