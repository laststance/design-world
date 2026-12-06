import type { ReactElement } from 'react'

import {
  SCHEDULER_DATE_CLASS,
  SCHEDULER_DAY_HEADER_CLASS,
  SCHEDULER_EVENT_CLASS,
  SCHEDULER_HOURS_CLASS,
  SCHEDULER_TODAY_DATE_CLASS,
} from './class-names.ts'
import {
  DAYS,
  FIRST_HOUR,
  LAST_HOUR,
  TODAY_INDEX,
  blockOf,
  calendarOf,
  formatTime,
  rangeOf,
  showsTime,
  titleLinesOf,
} from './scheduler-model.ts'
import type { SchedulerEvent } from './scheduler-model.ts'

/**
 * The height of the grid under a day's header: the hours the grid shows, each as tall as `--hour`, which the board sets
 * (84 px for a pointer that hovers, where a half hour must be 40 px tall; 96 px for a touch screen, where it must be 44).
 */
const GRID_HEIGHT = `calc(var(--hour) * ${String(LAST_HOUR - FIRST_HOUR)})`

/** The hairlines of the hours: one at the foot of every hour, drawn by a gradient so that no element is made for each. */
const HOUR_LINES =
  'repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--hour) - 1px), rgba(255, 255, 255, 0.18) calc(var(--hour) - 1px), rgba(255, 255, 255, 0.18) var(--hour))'

/** What {@link EventBlock} draws. */
interface EventBlockProps {
  /** The event. */
  readonly event: SchedulerEvent
  /** Whether the reader has opened it. */
  readonly isOpen: boolean
  /** What happens when the reader presses it. */
  readonly onPress: (eventId: string) => void
}

/**
 * One event: a block in the colour of its calendar, as tall as it lasts, with its title and, from an hour up, its time. It
 * is a real button that says whether it is open. Its name holds the title, the time and the calendar in words, so that the
 * colour is never the only word for the calendar.
 *
 * {@link DayColumn} draws one for each event of its day.
 *
 * @param props - The event, whether it is open and the press handler.
 * @returns The block.
 *
 * @example
 * ```tsx
 * <EventBlock event={EVENTS[5]} isOpen={false} onPress={open} />
 * ```
 */
function EventBlock({ event, isOpen, onPress }: EventBlockProps): ReactElement {
  const calendar = calendarOf(event.calendar)
  const hasTime = showsTime(event)
  const range = rangeOf(event)
  return (
    <button
      aria-pressed={isOpen}
      className={SCHEDULER_EVENT_CLASS}
      data-event={event.id}
      onClick={() => {
        onPress(event.id)
      }}
      style={{ backgroundColor: calendar.fill, color: calendar.ink }}
      type="button"
    >
      <span
        className={`block text-[13px] leading-tight font-semibold ${titleLinesOf(event) === 2 ? 'line-clamp-2' : 'truncate'}`}
      >
        {event.title}
      </span>
      {/* An hour or more is tall enough to show its time under the title */}
      {hasTime ? (
        <span className="block text-xs leading-tight whitespace-nowrap">
          {range}
        </span>
      ) : null}
      <span className="sr-only">
        {hasTime ? '' : `${range}, `}
        {calendar.name} calendar
      </span>
    </button>
  )
}

/** What {@link DayColumn} draws. */
interface DayColumnProps {
  /** The day of the week, 0 for Monday. */
  readonly day: number
  /** The events to draw in it: those of this day that are not hidden. */
  readonly events: readonly SchedulerEvent[]
  /** The id of the event the reader has opened, or `null`. */
  readonly openId: string | null
  /** What happens when the reader presses an event. */
  readonly onPress: (eventId: string) => void
}

/**
 * One day of the grid: a header with its short name and date (today's date is a filled circle with the word "Today" under
 * it), and below it a column whose blocks stand at their start time. Its events come in time order, which is also the order
 * the keyboard visits them.
 *
 * The board draws seven of them in the week view and one in the day view.
 *
 * @param props - The day, its events, the one that is open and the press handler.
 * @returns The column.
 *
 * @example
 * ```tsx
 * <DayColumn day={2} events={wednesday} onPress={open} openId={null} />
 * ```
 */
export function DayColumn({
  day,
  events,
  openId,
  onPress,
}: DayColumnProps): ReactElement {
  const info = DAYS[day]
  const isToday = day === TODAY_INDEX
  return (
    <section
      aria-label={info?.full}
      className="min-w-0 flex-1 border-l border-white/20"
    >
      <h3
        aria-current={isToday ? 'date' : undefined}
        className={SCHEDULER_DAY_HEADER_CLASS}
      >
        <span>{info?.short}</span>
        <span
          className={
            isToday ? SCHEDULER_TODAY_DATE_CLASS : SCHEDULER_DATE_CLASS
          }
        >
          {info?.date}
        </span>
        {/* Today is named in words as well as marked by the circle */}
        {isToday ? <span className="sr-only">Today</span> : null}
      </h3>
      <ol
        className="relative m-0 list-none p-0"
        style={{ backgroundImage: HOUR_LINES, height: GRID_HEIGHT }}
      >
        {events.map((event) => {
          const block = blockOf(event)
          return (
            <li
              className="absolute inset-x-0.5"
              key={event.id}
              style={{
                top: `calc(var(--hour) * ${String(block.top)})`,
                height: `calc(var(--hour) * ${String(block.height)} - 2px)`,
              }}
            >
              <EventBlock
                event={event}
                isOpen={openId === event.id}
                onPress={onPress}
              />
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/**
 * The column of hour labels at the left of the grid: one label at the top of each hour, drawn for the eye and hidden from
 * assistive technology, since every block names its own time.
 *
 * The board draws it before the first day.
 *
 * @returns The column.
 *
 * @example
 * ```tsx
 * <HoursColumn />
 * ```
 */
export function HoursColumn(): ReactElement {
  const hours = Array.from(
    { length: LAST_HOUR - FIRST_HOUR },
    (_, index) => FIRST_HOUR + index,
  )
  return (
    <div aria-hidden="true" className={SCHEDULER_HOURS_CLASS}>
      {/* The header of the days is 56 px tall: the labels start under it */}
      <div className="h-14" />
      <div className="relative" style={{ height: GRID_HEIGHT }}>
        {hours.map((hour) => (
          <span
            className="absolute right-2 -translate-y-1/2 leading-none"
            key={hour}
            style={{ top: `calc(var(--hour) * ${String(hour - FIRST_HOUR)})` }}
          >
            {formatTime(hour * 60)}
          </span>
        ))}
      </div>
    </div>
  )
}
