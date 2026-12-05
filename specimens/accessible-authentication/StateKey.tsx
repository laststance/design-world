import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import type { Tone } from './authentication-model.ts'
import {
  FORM_STATUS_CLASS,
  PASTE_NOTE_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BUTTON_BASE_CLASS,
  SAMPLE_INPUT_CLASS,
} from './class-names.ts'

/**
 * A field's live region pinned in one verdict, for the state key.
 *
 * @param props - The sample's id, the verdict and the words.
 * @returns The sample note.
 */
function SampleNote({
  id,
  verdict,
  words,
}: {
  readonly id: string
  readonly verdict: 'accepted' | 'blocked'
  readonly words: string
}): ReactElement {
  return (
    <p className={PASTE_NOTE_CLASS} data-paste={verdict} data-sample={id}>
      {words}
    </p>
  )
}

/**
 * A form's live region pinned in one tone, for the state key.
 *
 * @param props - The sample's id, the tone and the words.
 * @returns The sample status.
 */
function SampleStatus({
  id,
  tone,
  words,
}: {
  readonly id: string
  readonly tone: Tone
  readonly words: string
}): ReactElement {
  return (
    <p className={FORM_STATUS_CLASS} data-sample={id} data-tone={tone}>
      {words}
    </p>
  )
}

/**
 * A button pinned in one state the pointer or the keyboard gives it, for the state key.
 *
 * @param props - The sample's id and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleButton({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_BASE_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      Sign in
    </span>
  )
}

/**
 * The states of the three sign-in forms, named. The forms above show each of them as it happens; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'Nothing is typed or pasted yet. Each field says it has had no paste, and how to try one.',
    sample: <span className={SAMPLE_INPUT_CLASS} data-sample="empty" />,
  },
  {
    id: 'filled',
    name: 'Filled',
    description:
      'Something is typed or pasted and no button has been pressed. A password shows as dots until Show password is on.',
    sample: (
      <span className={SAMPLE_INPUT_CLASS} data-sample="filled">
        ••••••••••••
      </span>
    ),
  },
  {
    id: 'paste-accepted',
    name: 'Paste accepted',
    description:
      'The field took the paste, and its live region says how many characters arrived and why that worked.',
    sample: (
      <SampleNote
        id="paste-accepted"
        verdict="accepted"
        words="Paste accepted: 16 characters arrived in one piece."
      />
    ),
  },
  {
    id: 'paste-blocked',
    name: 'Paste blocked',
    description:
      'The field cancelled the paste. The note turns dashed and says nothing arrived, and what that costs the person.',
    sample: (
      <SampleNote
        id="paste-blocked"
        verdict="blocked"
        words="Paste blocked: this field cancels the paste."
      />
    ),
  },
  {
    id: 'puzzle-not-solved',
    name: 'Puzzle not solved',
    description:
      'The answer to the puzzle of form A was wrong. The form has no other way in, and says so.',
    sample: (
      <SampleStatus
        id="puzzle-not-solved"
        tone="bad"
        words="Puzzle not solved: that answer is not right."
      />
    ),
  },
  {
    id: 'wrong-code',
    name: 'Wrong code',
    description:
      'The code does not match the one on the device. The form says what was wrong and what to do, and keeps what was typed.',
    sample: (
      <SampleStatus
        id="wrong-code"
        tone="bad"
        words="Wrong code: that code does not match."
      />
    ),
  },
  {
    id: 'code-resent',
    name: 'Code resent',
    description:
      'Send a new code was pressed. The device shows a new code, the old one stops working, and the field is empty again.',
    sample: (
      <SampleStatus
        id="code-resent"
        tone="info"
        words="Code resent: a new code is on the device."
      />
    ),
  },
  {
    id: 'signed-in',
    name: 'Signed in',
    description:
      'The form is replaced by a panel that takes focus, says the person is in, and offers Start again. Nothing was sent anywhere.',
    sample: (
      <SampleStatus
        id="signed-in"
        tone="good"
        words="Signed in. Nothing was sent anywhere."
      />
    ),
  },
  {
    id: 'password-shown',
    name: 'Password shown',
    description:
      'Show password is pressed: the dots turn into the characters, so that a person can check what a manager or a paste put there.',
    sample: (
      <span className={SAMPLE_INPUT_CLASS} data-sample="password-shown">
        plum-harbor-4821
      </span>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SampleButton id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button or an input: a white outline stands off its edge.',
    sample: <SampleButton id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <SampleButton id="press" pinned="press" />,
  },
]

/**
 * The key of the sign-in forms' states: a list with a pinned sample of each state beside its name and a sentence. The
 * forms above it are the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a keystroke re-renders the page on its own and leaves the
 * key alone. The specimen draws it under the forms.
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
      intro="Every state of the forms, held still and named. Paste into the fields and press the buttons above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
