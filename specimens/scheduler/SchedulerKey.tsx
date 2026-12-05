import { memo } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon, PreviousLevelIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SCHEDULER_DATE_CLASS,
  SCHEDULER_DOT_CLASS,
  SCHEDULER_PINNED_DISABLED_CLASS,
  SCHEDULER_PINNED_FOCUS_CLASS,
  SCHEDULER_PINNED_HOVER_CLASS,
  SCHEDULER_PINNED_OPEN_CLASS,
  SCHEDULER_PINNED_PRESS_CLASS,
  SCHEDULER_TODAY_DATE_CLASS,
} from './class-names.ts'
import { calendarOf } from './scheduler-model.ts'

/** The calendar the samples are drawn in. */
const SAMPLE_CALENDAR = calendarOf('studio')

/** What {@link SampleEvent} draws. */
interface SampleEventProps {
  /** Extra classes that hold the look on: the pointer, the keyboard, a press or an open event. */
  readonly pinned: string
}

/**
 * An event block held in one look, for the key: the same colour and words as a real block, with the look held on by plain
 * classes instead of by the pointer, the keyboard or a press. It is a drawing, so it takes no focus.
 *
 * @param props - The classes that pin the look.
 * @returns The sample block.
 *
 * @example
 * ```tsx
 * <SampleEvent pinned="brightness-110" />
 * ```
 */
function SampleEvent({ pinned }: SampleEventProps): ReactElement {
  return (
    <span
      className={`block w-36 rounded-md px-1.5 py-0.5 ${pinned}`}
      style={{
        backgroundColor: SAMPLE_CALENDAR.fill,
        color: SAMPLE_CALENDAR.ink,
      }}
    >
      <span className="block text-[13px] leading-tight font-semibold">
        Roadmap
      </span>
      <span className="block text-xs leading-tight whitespace-nowrap">
        09:30–11:00
      </span>
    </span>
  )
}

/** What {@link SampleCalendar} draws. */
interface SampleCalendarProps {
  /** Whether the calendar is hidden. */
  readonly isHidden: boolean
}

/**
 * A line of the calendar list held shown or hidden, for the key: a dot that is filled or an empty ring, and a box that is
 * ticked or clear.
 *
 * @param props - Whether the calendar is hidden.
 * @returns The sample line.
 *
 * @example
 * ```tsx
 * <SampleCalendar isHidden />
 * ```
 */
function SampleCalendar({ isHidden }: SampleCalendarProps): ReactElement {
  return (
    <span className="flex items-center gap-3">
      <span
        className="flex size-5 items-center justify-center rounded-sm border border-white/70 text-xs leading-none font-bold text-neutral-950"
        style={{ backgroundColor: isHidden ? 'transparent' : '#ffffff' }}
      >
        {isHidden ? null : <CheckIcon className="size-3.5" />}
      </span>
      <span
        className={SCHEDULER_DOT_CLASS}
        style={{
          backgroundColor: isHidden ? 'transparent' : SAMPLE_CALENDAR.fill,
          borderColor: SAMPLE_CALENDAR.fill,
        }}
      />
      <span className="text-sm text-neutral-100">Studio</span>
    </span>
  )
}

/** The states of the scheduler, named. The board above is the real thing; here each look is held still beside its name. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'event-rest',
    name: 'Event at rest',
    description:
      'A block in the colour of its calendar, as tall as the event lasts. Its title shows, and its time too from an hour up.',
    sample: <SampleEvent pinned="" />,
  },
  {
    id: 'event-hover',
    name: 'Event, hover',
    description:
      'The pointer is over a block: it brightens a little. A touch screen has no hover.',
    sample: <SampleEvent pinned={SCHEDULER_PINNED_HOVER_CLASS} />,
  },
  {
    id: 'event-focus',
    name: 'Event, focus',
    description:
      'The keyboard is on a block: a white outline stands off it. Enter or Space opens it.',
    sample: <SampleEvent pinned={SCHEDULER_PINNED_FOCUS_CLASS} />,
  },
  {
    id: 'event-press',
    name: 'Event, press',
    description:
      'A mouse button or a finger is down on a block: it turns darker while it is held.',
    sample: <SampleEvent pinned={SCHEDULER_PINNED_PRESS_CLASS} />,
  },
  {
    id: 'event-open',
    name: 'Event, open',
    description:
      'The block carries a white ring, and the sentence under the calendars says its title, calendar, day and times.',
    sample: <SampleEvent pinned={SCHEDULER_PINNED_OPEN_CLASS} />,
  },
  {
    id: 'calendar-shown',
    name: 'Calendar shown',
    description:
      'The box is ticked and the dot is filled: the events of the calendar are on the grid.',
    sample: <SampleCalendar isHidden={false} />,
  },
  {
    id: 'calendar-hidden',
    name: 'Calendar hidden',
    description:
      'The box is clear and the dot is an empty ring: the events of the calendar have left the grid.',
    sample: <SampleCalendar isHidden />,
  },
  {
    id: 'today',
    name: 'Today',
    description:
      "Today's date is a filled circle, and a screen reader hears the word Today with it.",
    sample: (
      <span className="flex items-center gap-3 text-xs text-neutral-100">
        Tue
        <span className={`${SCHEDULER_DATE_CLASS} text-neutral-100`}>10</span>
        Wed
        <span className={SCHEDULER_TODAY_DATE_CLASS}>11</span>
      </span>
    ),
  },
  {
    id: 'arrow-at-the-end',
    name: 'Arrow at the end of the week',
    description:
      'On the day view the arrow that has nowhere to go is dashed and dim, and it is not a tab stop.',
    sample: (
      <span className={SCHEDULER_PINNED_DISABLED_CLASS}>
        <PreviousLevelIcon className="size-5" />
      </span>
    ),
  },
]

/**
 * The key of the scheduler's states: a list with a held picture of each look beside its name and a sentence. The board
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press on the board re-renders the page on its own and
 * leaves the key alone. The specimen draws it under the board.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <SchedulerKey />
 * ```
 */
export const SchedulerKey = memo(function SchedulerKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the board, the calendar list and the toolbar, held still and named. Press an event, a calendar or an arrow above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
