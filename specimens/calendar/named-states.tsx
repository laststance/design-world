import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  DAY_LOOK_CLASS,
  DAY_SHAPE_CLASS,
  EVENT_DOT_CLASS,
  OUTSIDE_DAY_CLASS,
  PINNED_DAY_CLASS,
  SAMPLE_DAY_BOX_CLASS,
  SAMPLE_RANGE_CLASS,
} from './class-names.ts'

/** What {@link DaySample} draws. */
interface DaySampleProps {
  /** The number on the day. */
  readonly number: number
  /** The pinned look of the pointer or the keyboard on it: a key of {@link PINNED_DAY_CLASS}; none by default. */
  readonly pinned?: keyof typeof PINNED_DAY_CLASS
  /** Whether the day is today: it takes a ring and a heavier number. */
  readonly isToday?: boolean
  /** Whether the day is chosen, or an end of a range: it fills. */
  readonly isChosen?: boolean
  /** Whether the day is between the ends of a range: it is tinted. */
  readonly isInRange?: boolean
  /** Whether the day cannot be chosen: it dims and is struck through. */
  readonly isUnavailable?: boolean
  /** Whether the day has events: a dot stands under its number. */
  readonly hasEvents?: boolean
}

/**
 * A day pinned in one state: the shape and the words of the real day button, with the state held on by the same
 * `data-` attributes the grid sets, or by plain classes for what only a pointer or a key makes.
 *
 * The state key draws one for each state of a day.
 *
 * @param props - The number and the state held on.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <DaySample isToday number={9} />
 * ```
 */
function DaySample({
  number,
  pinned = 'rest',
  isToday = false,
  isChosen = false,
  isInRange = false,
  isUnavailable = false,
  hasEvents = false,
}: DaySampleProps): ReactElement {
  return (
    <span className={SAMPLE_DAY_BOX_CLASS}>
      <span
        className={`${DAY_SHAPE_CLASS} ${DAY_LOOK_CLASS} ${PINNED_DAY_CLASS[pinned]}`}
        data-chosen={isChosen ? '' : undefined}
        data-in-range={isInRange ? '' : undefined}
        data-today={isToday ? '' : undefined}
        data-unavailable={isUnavailable ? '' : undefined}
      >
        {number}
        {hasEvents ? <span className={EVENT_DOT_CLASS} /> : null}
      </span>
    </span>
  )
}

/**
 * The states of the calendar, named. The grid above shows each of them as they are used; the key under it holds each
 * still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A plain number on a day that is open: no fill and no edge, so that a month of them reads as a grid.',
    sample: <DaySample number={12} />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a day: its surface gets lighter. A touch screen has no hover.',
    sample: <DaySample number={12} pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'The day that holds the keyboard has a white outline inside its edge. The arrows, Home, End and Page Up or Down move it.',
    sample: <DaySample number={12} pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the day: its surface is at its lightest until it is let go.',
    sample: <DaySample number={12} pinned="press" />,
  },
  {
    id: 'today',
    name: 'Today',
    description:
      'Today has a ring and a heavier number, and its button says aria-current="date". Here it is made-up: 9 December 2026.',
    sample: <DaySample isToday number={9} />,
  },
  {
    id: 'chosen',
    name: 'Chosen',
    description:
      'The chosen day fills with a light surface and a dark number, and its cell says aria-selected, so that the choice is never only a colour.',
    sample: <DaySample isChosen number={8} />,
  },
  {
    id: 'range',
    name: 'Range',
    description:
      'In range mode the first and last day fill and the days between are tinted. A range never holds a day that is unavailable.',
    sample: (
      <span className={SAMPLE_RANGE_CLASS}>
        <DaySample isChosen number={7} />
        <DaySample isInRange number={8} />
        <DaySample isChosen number={9} />
      </span>
    ),
  },
  {
    id: 'unavailable',
    name: 'Unavailable',
    description:
      'A booked or closed day is dim and struck through. It still takes the keyboard, so that the arrows never skip it, and a press only says it is unavailable.',
    sample: <DaySample isUnavailable number={14} />,
  },
  {
    id: 'outside',
    name: 'Outside the month',
    description:
      'The last days of the month before and the first days of the next keep every week whole. They are faint numbers, not buttons.',
    sample: (
      <span className={SAMPLE_DAY_BOX_CLASS}>
        <span className={OUTSIDE_DAY_CLASS}>29</span>
      </span>
    ),
  },
  {
    id: 'events',
    name: 'Has events',
    description:
      "A dot under the number marks a day with events. The dot is only a picture: the day's name says how many, and the list beside the grid names them.",
    sample: <DaySample hasEvents number={11} />,
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen every day is at least 44 px tall, and so is each button above the grid.',
    sample: (
      <span className="grid size-11 place-items-center rounded-md border border-dashed border-white/40 text-sm text-neutral-100">
        12
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of a day, held still and named. Use the calendar above to see each one as it happens.'
