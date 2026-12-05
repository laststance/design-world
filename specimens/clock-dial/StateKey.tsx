import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  DIAL_CLASS,
  PINNED_DIAL_FOCUS_CLASS,
  PINNED_FIELD_CLASS,
  PINNED_NUMBER_HOVER_CLASS,
  PINNED_PERIOD_CLASS,
  SAMPLE_DIAL_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_NUMBER_CLASS,
  SAMPLE_PERIOD_CLASS,
} from './class-names.ts'
import { DialFace } from './Dial.tsx'

/** What {@link SampleDial} draws. */
interface SampleDialProps {
  /** Which of the two the face sets. */
  readonly step: 'hour' | 'minute'
  /** The angle of the hand. */
  readonly handAngle: number
  /** The words of the knob. */
  readonly knobWords: string
  /** Before noon or after. */
  readonly period?: 'AM' | 'PM'
  /** Whether the face is pinned as dragged. */
  readonly isDragging?: boolean
  /** Whether the face is pinned as having the keyboard. */
  readonly hasKeyboard?: boolean
}

/**
 * A small face pinned in one state, for the state key: the same drawing as the real face, with nothing to press.
 *
 * @param props - The step, the hand, the words of the knob and the pinned look.
 * @returns The sample face.
 */
function SampleDial({
  step,
  handAngle,
  knobWords,
  period = 'AM',
  isDragging = false,
  hasKeyboard = false,
}: SampleDialProps): ReactElement {
  return (
    <div className={SAMPLE_DIAL_CLASS}>
      <DialFace
        className={`${DIAL_CLASS} ${hasKeyboard ? PINNED_DIAL_FOCUS_CLASS : ''}`}
        handAngle={handAngle}
        isDragging={isDragging}
        knobWords={knobWords}
        period={period}
        step={step}
      />
    </div>
  )
}

/**
 * The states of the clock dial, named. The fields and the face above are the real thing; here each state is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'hour-step',
    name: 'Hour step',
    description:
      'The face shows the twelve hours and the field of the hour is lit. A press or a drag sets the hour under the pointer.',
    sample: (
      <SampleDial handAngle={270} knobWords="9" period="PM" step="hour" />
    ),
  },
  {
    id: 'minute-step',
    name: 'Minute step',
    description:
      'After the hour the face shows the minutes in fives, and the field of the minute is lit. The hand may stop between two marks.',
    sample: <SampleDial handAngle={198} knobWords="33" step="minute" />,
  },
  {
    id: 'dragging',
    name: 'Dragging',
    description:
      'A pointer has hold of the face: the knob gets a ring and the hand follows the pointer without easing.',
    sample: (
      <SampleDial
        handAngle={90}
        isDragging
        knobWords="3"
        period="PM"
        step="hour"
      />
    ),
  },
  {
    id: 'face-focus',
    name: 'Focus',
    description:
      'The keyboard is on the face: a white outline stands off its edge, and the arrow keys step the value.',
    sample: (
      <SampleDial handAngle={270} hasKeyboard knobWords="9" step="hour" />
    ),
  },
  {
    id: 'number-hover',
    name: 'Hover',
    description:
      'The pointer is over a number: a pale disc lights it. A touch screen has no hover.',
    sample: (
      <div className={`${SAMPLE_NUMBER_CLASS} ${PINNED_NUMBER_HOVER_CLASS}`}>
        7
      </div>
    ),
  },
  {
    id: 'closed-hours',
    name: 'Closed hours',
    description:
      'Hours the desk is closed in are struck out and quieter. Pressing one does nothing but say it is closed.',
    sample: (
      <SampleDial handAngle={210} knobWords="7" period="AM" step="hour" />
    ),
  },
  {
    id: 'field-active',
    name: 'Field the face sets',
    description:
      'The field of the step the face is on has a white border and a lighter surface.',
    sample: (
      <div className={`${SAMPLE_FIELD_CLASS} ${PINNED_FIELD_CLASS.active}`}>
        9
      </div>
    ),
  },
  {
    id: 'field-invalid',
    name: 'Field with no time in it',
    description:
      'Text that is no hour or minute stays as typed, the border turns dashed, and a sentence under the fields says what is wanted.',
    sample: (
      <div className={`${SAMPLE_FIELD_CLASS} ${PINNED_FIELD_CLASS.invalid}`}>
        27
      </div>
    ),
  },
  {
    id: 'period-pressed',
    name: 'AM or PM',
    description:
      'The pressed period is white; the other waits dark. Changing it moves an hour that would be closed to the nearest open one.',
    sample: (
      <div className="flex gap-2">
        <span
          className={`${SAMPLE_PERIOD_CLASS} ${PINNED_PERIOD_CLASS.pressed}`}
        >
          AM
        </span>
        <span className={`${SAMPLE_PERIOD_CLASS} ${PINNED_PERIOD_CLASS.rest}`}>
          PM
        </span>
      </div>
    ),
  },
]

/**
 * The key of the clock dial's states: a list with a pinned sample of each state beside its name and a sentence. The
 * picker above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: the picker re-renders on every pointer move and leaves
 * the key alone.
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
      intro="Every state of the picker, held still and named. Use the fields and the face above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
