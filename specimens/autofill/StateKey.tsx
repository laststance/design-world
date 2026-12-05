import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { savedEntryOf } from './autofill-model.ts'
import {
  ERROR_CLASS,
  NOTE_CLASS,
  PINNED_FOCUS_CLASS,
  SAMPLE_INPUT_CLASS,
  SAMPLE_MENU_CLASS,
  SAMPLE_STACK_CLASS,
  SAVED_NOTE_CLASS,
  SUGGESTION_DETAIL_CLASS,
  SUGGESTION_NAME_CLASS,
} from './class-names.ts'

/** What {@link SampleField} draws. */
interface SampleFieldProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What the field holds: nothing for an empty one. */
  readonly value?: string
  /** The note under the field, or none. */
  readonly note?: string
  /** The error sentence under the field, or none. */
  readonly error?: string
  /** Which look the field is pinned in. */
  readonly look?: 'tinted' | 'invalid' | 'disabled' | 'focus' | 'plain'
}

/**
 * A field pinned in one state, for the state key: the control's box with the look a `data-` attribute gives it, and the
 * note or the error under it. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - The sample's id, its value, its note or error, and its look.
 * @returns The sample.
 */
function SampleField({
  id,
  value = '',
  note,
  error,
  look = 'plain',
}: SampleFieldProps): ReactElement {
  return (
    <div className={SAMPLE_STACK_CLASS} data-sample={id}>
      <span
        className={`${SAMPLE_INPUT_CLASS} ${look === 'focus' ? PINNED_FOCUS_CLASS : ''}`}
        data-autofilled={look === 'tinted' ? '' : undefined}
        data-disabled={look === 'disabled' ? '' : undefined}
        data-invalid={look === 'invalid' ? '' : undefined}
      >
        {value}
      </span>
      {note === undefined ? null : <span className={NOTE_CLASS}>{note}</span>}
      {error === undefined ? null : (
        <span className={ERROR_CLASS}>Error: {error}</span>
      )}
    </div>
  )
}

/**
 * The browser's menu pinned open under an empty field, for the state key.
 *
 * @returns The sample.
 */
function SampleMenu(): ReactElement {
  const { name, firstLine } = savedEntryOf()
  return (
    <div className={SAMPLE_STACK_CLASS} data-sample="suggestion-offered">
      <span className={SAMPLE_INPUT_CLASS} />
      <span className={SAMPLE_MENU_CLASS}>
        <span className={SUGGESTION_NAME_CLASS}>{name}</span>
        <span className={SUGGESTION_DETAIL_CLASS}>
          {firstLine} · saved details (simulated)
        </span>
      </span>
    </div>
  )
}

/**
 * The states of the contact form, named. The form above shows each of them as it happens; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'No field holds a value. Each field names the token it carries, and the form has nothing to say about where a value came from.',
    sample: <SampleField id="empty" note="Nothing typed yet" />,
  },
  {
    id: 'suggestion-offered',
    name: 'Suggestion offered',
    description:
      'The browser shows its saved entry under the Given name field, as it does when an empty field gets the focus. Picking it fills the form.',
    sample: <SampleMenu />,
  },
  {
    id: 'typed',
    name: 'Typed by hand',
    description:
      'The reader typed into an empty field. The field looks like any other: the browser did not fill it.',
    sample: <SampleField id="typed" value="Orlef" />,
  },
  {
    id: 'autofilled',
    name: 'Autofilled',
    description:
      'The fill put its value in the field and the field wears the pale blue tint of a browser. The words under it say so too, so colour is not the only sign.',
    sample: (
      <SampleField
        id="autofilled"
        look="tinted"
        note="Filled by the browser"
        value="Tamsin"
      />
    ),
  },
  {
    id: 'edited-after-fill',
    name: 'Edited after fill',
    description:
      'The reader changed a value the browser filled. The tint ends at once, as it does for a real filled field, and the note says what happened.',
    sample: (
      <SampleField
        id="edited-after-fill"
        note="Edited after the browser filled it"
        value="Tamsyn"
      />
    ),
  },
  {
    id: 'error',
    name: 'Error',
    description:
      'Save refused a field. It gets a dashed rose border and a sentence that starts with the word Error and says what to change.',
    sample: (
      <SampleField
        error="Write the email address with an @ and a dot, such as name@mail.test."
        id="error"
        look="invalid"
        value="tamsin"
      />
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'The Phone field is switched off. It is dashed and dim and takes no value, and a fill leaves it empty.',
    sample: (
      <SampleField
        id="disabled"
        look="disabled"
        note="Disabled: a fill leaves this field empty"
      />
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is in a field or on a button: a white outline stands off its edge.',
    sample: <SampleField id="focus" look="focus" value="Tamsin" />,
  },
  {
    id: 'saved',
    name: 'Saved',
    description:
      'Every enabled field passed, and Save said so in words. Changing a field takes the state away again.',
    sample: (
      <span className={SAVED_NOTE_CLASS} data-sample="saved">
        Saved. Nothing was sent: this is a pretend form.
      </span>
    ),
  },
]

/**
 * The key of the contact form's states: a list with a pinned sample of each state beside its name and a sentence. The
 * form above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke re-renders the page on its own and leaves
 * the key alone. The specimen draws it under the form.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the contact form, held still and named. Use the buttons and the fields above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
