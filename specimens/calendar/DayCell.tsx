import type { Dispatch, ReactElement } from 'react'

import { eventsOn, markOf, startOfMonth } from './calendar-model.ts'
import type { CalendarAction, IsoDate, Selection } from './calendar-model.ts'
import { DAY_CLASS, EVENT_DOT_CLASS, OUTSIDE_DAY_CLASS } from './class-names.ts'
import { dayAttributes } from './day-attributes.ts'

/** What {@link DayCell} draws. */
interface DayCellProps {
  /** The day. */
  readonly date: IsoDate
  /** The first day of the month on the screen: a day of another month is only drawn to keep the week whole. */
  readonly visibleMonth: IsoDate
  /** The day that has the keyboard. */
  readonly focusDate: IsoDate
  /** What is chosen. */
  readonly selection: Selection
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<CalendarAction>
}

/**
 * One cell of the grid. A day of the month is a button with the day's whole name, a dot when it has events and the
 * looks its attributes hold; a day of the month before or after is a faint number that nothing can reach, hidden from
 * assistive technology.
 *
 * {@link MonthGrid} draws one for each day of each week.
 *
 * @param props - The day, the month on the screen, the day with the keyboard, the choice and the dispatch.
 * @returns The cell.
 *
 * @example
 * ```tsx
 * <DayCell date="2026-12-09" dispatch={dispatch} focusDate="2026-12-09" selection={{ kind: 'none' }} visibleMonth="2026-12-01" />
 * ```
 */
export function DayCell({
  date,
  visibleMonth,
  focusDate,
  selection,
  dispatch,
}: DayCellProps): ReactElement {
  const dayNumber = Number(date.slice(-2))
  // A day of a neighbouring month is only there to keep the week whole
  if (startOfMonth(date) !== visibleMonth) {
    return (
      <td className="p-0.5" role="gridcell">
        <span aria-hidden="true" className={OUTSIDE_DAY_CLASS}>
          {dayNumber}
        </span>
      </td>
    )
  }
  const attributes = dayAttributes(date, focusDate, selection)
  return (
    <td
      aria-selected={markOf(selection, date) !== null}
      className="p-0.5"
      role="gridcell"
    >
      <button
        {...attributes}
        className={DAY_CLASS}
        onClick={() => {
          dispatch({ type: 'press-day', date })
        }}
        type="button"
      >
        {dayNumber}
        {eventsOn(date).length > 0 ? (
          <span aria-hidden="true" className={EVENT_DOT_CLASS} />
        ) : null}
      </button>
    </td>
  )
}
