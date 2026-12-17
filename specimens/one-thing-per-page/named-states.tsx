import type { ReactElement } from 'react'

import { SpinnerIcon } from '../shared/form-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_OK_CLASS,
  SAMPLE_AGAIN_CLASS,
  SAMPLE_ERROR_CLASS,
  SAMPLE_FIELD_FOCUS_CLASS,
  SAMPLE_FIELD_REST_CLASS,
  SAMPLE_FIELD_WRONG_CLASS,
  SAMPLE_OK_CLASS,
  SAMPLE_OK_SENDING_CLASS,
  SAMPLE_PROMPT_CLASS,
  SAMPLE_SCREEN_CLASS,
} from './class-names.ts'

/** The sentence under the States heading: what the key is of, and where the live screen is. */
export const STATES_INTRO =
  'Each look of the screen above, held still and named. The screen above is the live one: answer it with Enter, or with the two arrows in its corner.'

/** What {@link SampleScreen} draws. */
interface SampleScreenProps {
  /** The question's words, or the words of the done screen. */
  readonly words: string
  /** The field and what stands under it. */
  readonly children: ReactElement
}

/**
 * A screen of the form held still, small: the question and one thing under it. It is a picture, so that the key's
 * states are never a Tab stop.
 *
 * {@link NAMED_STATES} draws one for each look of the screen.
 *
 * @param props - The words and what stands under them.
 * @returns The sample screen.
 *
 * @example
 * ```tsx
 * <SampleScreen words="What should we call you?"><p>Field</p></SampleScreen>
 * ```
 */
function SampleScreen({ words, children }: SampleScreenProps): ReactElement {
  return (
    <div className={SAMPLE_SCREEN_CLASS}>
      <p className={SAMPLE_PROMPT_CLASS}>{words}</p>
      {children}
    </div>
  )
}

/**
 * The OK button of a sample, in the look the state holds (rest by default), with the live button's word.
 *
 * Every sample of a question draws it under the field.
 *
 * @returns The sample button.
 *
 * @example
 * ```tsx
 * <SampleOk />
 * ```
 */
function SampleOk(): ReactElement {
  return (
    <span className={`${SAMPLE_OK_CLASS} ${PINNED_OK_CLASS.rest}`}>OK</span>
  )
}

/** The states of the one-question screen, named. The screen above is the real thing; here each look is held still. */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'question',
    name: 'Question at rest',
    description:
      'One question, one bare field and the OK button. Nothing else on the screen asks for an answer.',
    sample: (
      <SampleScreen words="What should we call you?">
        <>
          <p className={SAMPLE_FIELD_REST_CLASS}>Your first name</p>
          <SampleOk />
        </>
      </SampleScreen>
    ),
  },
  {
    id: 'hover',
    name: 'OK hovered',
    description:
      'Under a mouse the OK button turns a step darker. A touch screen has no hover.',
    sample: (
      <span className={`${SAMPLE_OK_CLASS} ${PINNED_OK_CLASS.hover}`}>OK</span>
    ),
  },
  {
    id: 'focus',
    name: 'Field focused',
    description:
      'The keyboard is in the field: its line turns white and a ring stands off it. The focus is a shape, not a colour alone.',
    sample: (
      <SampleScreen words="What should we call you?">
        <>
          <p className={SAMPLE_FIELD_FOCUS_CLASS}>Mira</p>
          <SampleOk />
        </>
      </SampleScreen>
    ),
  },
  {
    id: 'press',
    name: 'OK pressed',
    description:
      'While the button is held down it is darker than it is under a mouse, with or without reduced motion.',
    sample: (
      <span className={`${SAMPLE_OK_CLASS} ${PINNED_OK_CLASS.press}`}>OK</span>
    ),
  },
  {
    id: 'wrong',
    name: 'Wrong answer',
    description:
      'An address with no domain stays on its question. The line turns rose and a message under it says what to change.',
    sample: (
      <SampleScreen words="Where can we send your invitation?">
        <>
          <p className={SAMPLE_FIELD_WRONG_CLASS}>mira.example.org</p>
          <SampleOk />
          <p className={SAMPLE_ERROR_CLASS}>
            That address needs an @ sign and a domain.
          </p>
        </>
      </SampleScreen>
    ),
  },
  {
    id: 'sending',
    name: 'Sending the last answer',
    description:
      'The field is read-only, the button says Sending and cannot be pressed again, and the form is marked busy.',
    sample: (
      <SampleScreen words="What would you plan with Tarnquoll first?">
        <>
          <p className={SAMPLE_FIELD_REST_CLASS}>A week of choir rehearsals</p>
          <span
            className={`${SAMPLE_OK_CLASS} ${PINNED_OK_CLASS.rest} ${SAMPLE_OK_SENDING_CLASS}`}
          >
            <SpinnerIcon className="size-3" isStill />
            Sending
          </span>
        </>
      </SampleScreen>
    ),
  },
  {
    id: 'previous',
    name: 'Going back',
    description:
      'The up arrow returns to the question before. Nothing is asked of the answer that is on screen, and the answer given earlier is still in the field.',
    sample: (
      <SampleScreen words="What should we call you?">
        <>
          <p className={SAMPLE_FIELD_REST_CLASS}>Mira</p>
          <SampleOk />
        </>
      </SampleScreen>
    ),
  },
  {
    id: 'done',
    name: 'Done',
    description:
      'After the last answer the screen says so and offers Answer again, so that the form never ends on a blank page.',
    sample: (
      <SampleScreen words="You are on the list">
        <span className={SAMPLE_AGAIN_CLASS}>Answer again</span>
      </SampleScreen>
    ),
  },
]
