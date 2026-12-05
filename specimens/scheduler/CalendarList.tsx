import type { ReactElement } from 'react'

import {
  SCHEDULER_CALENDAR_ROW_CLASS,
  SCHEDULER_CHECK_CLASS,
  SCHEDULER_DOT_CLASS,
} from './class-names.ts'
import { CALENDARS, EVENTS } from './scheduler-model.ts'
import type { CalendarId } from './scheduler-model.ts'

/** What {@link CalendarList} draws. */
interface CalendarListProps {
  /** The calendars the reader has hidden. */
  readonly hidden: readonly CalendarId[]
  /** What happens when the reader shows or hides a calendar. */
  readonly onToggle: (calendar: CalendarId) => void
}

/**
 * The list of calendars: a line for each, with a check box, a dot in the calendar's colour, its name and how many events
 * it owns. Ticking a calendar shows its events on the grid and clearing it hides them. A hidden calendar's dot is an empty
 * ring, so that the state shows by shape as well as by fill.
 *
 * The rail of the specimen draws it.
 *
 * @param props - The hidden calendars and the toggle handler.
 * @returns The list.
 *
 * @example
 * ```tsx
 * <CalendarList hidden={[]} onToggle={toggle} />
 * ```
 */
export function CalendarList({
  hidden,
  onToggle,
}: CalendarListProps): ReactElement {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="px-2 pb-1 text-sm font-semibold text-white">
        My calendars
      </legend>
      <ul className="m-0 flex list-none flex-col p-0">
        {CALENDARS.map((calendar) => {
          const isHidden = hidden.includes(calendar.id)
          const count = EVENTS.filter(
            (event) => event.calendar === calendar.id,
          ).length
          return (
            <li key={calendar.id}>
              <label className={SCHEDULER_CALENDAR_ROW_CLASS}>
                <input
                  checked={!isHidden}
                  className={SCHEDULER_CHECK_CLASS}
                  onChange={() => {
                    onToggle(calendar.id)
                  }}
                  type="checkbox"
                />
                <span
                  aria-hidden="true"
                  className={SCHEDULER_DOT_CLASS}
                  style={{
                    backgroundColor: isHidden ? 'transparent' : calendar.fill,
                    borderColor: calendar.fill,
                  }}
                />
                <span className="text-sm">{calendar.name}</span>
                <span className="ml-auto text-xs text-white/90">{count}</span>
              </label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
