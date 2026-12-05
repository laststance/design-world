import { useEffect, useRef } from 'react'
import type { Dispatch, KeyboardEvent, ReactElement } from 'react'

import { dateAfterKey, monthWeeks, weekdayHeaders } from './calendar-model.ts'
import type { CalendarAction, CalendarState } from './calendar-model.ts'
import { GRID_CLASS, SPARE_WEEK_CLASS, WEEKDAY_CLASS } from './class-names.ts'
import { DayCell } from './DayCell.tsx'

/** The most weeks a month needs: a month of fewer keeps this many rows of height. */
const WEEKS_IN_TALLEST_MONTH = 6

/** The days of a week, which the spare row spans. */
const DAYS_IN_A_WEEK = 7

/** What {@link MonthGrid} draws. */
interface MonthGridProps {
  /** The calendar's state: the month, the day that holds the keyboard, the week start and the choice. */
  readonly state: CalendarState
  /** The reducer's dispatch. */
  readonly dispatch: Dispatch<CalendarAction>
  /** The id of the element that names the month, which names the grid. */
  readonly headingId: string
}

/**
 * The grid of one month: a table with the role `grid`, a header for each weekday and a row for each week. Each day of
 * the month is a button in a cell, and exactly one of them is a tab stop (roving tabindex), so that a Tab goes through
 * the whole month once. The arrow keys, Home, End, Page Up and Page Down move the keyboard from day to day and from
 * month to month, as the ARIA Authoring Practices date picker does.
 *
 * A day of the month before or after, drawn only so that every week is whole, is a faint number that no key and no
 * finger can reach. A closed day is a button that says `aria-disabled`: it takes the keyboard, so that the arrows never
 * jump over it, and a press on it only says that it is unavailable.
 *
 * The booking calendar specimen draws it once.
 *
 * @param props - The state, the dispatch and the id of the heading.
 * @returns The grid.
 *
 * @example
 * ```tsx
 * <MonthGrid dispatch={dispatch} headingId="month-title" state={state} />
 * ```
 */
export function MonthGrid({
  state,
  dispatch,
  headingId,
}: MonthGridProps): ReactElement {
  const { visibleMonth, focusDate, weekStart, selection } = state
  const weeks = monthWeeks(visibleMonth, weekStart)
  const gridRef = useRef<HTMLTableElement>(null)
  // Only a key moves the browser's focus; the buttons around the grid keep theirs
  const hasKeyMovedFocus = useRef(false)

  useEffect(() => {
    // The day the keyboard moved to is a button that this render may just have drawn, so it takes the focus now
    if (!hasKeyMovedFocus.current) {
      return
    }
    hasKeyMovedFocus.current = false
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-date="${focusDate}"]`)
      ?.focus()
  }, [focusDate, visibleMonth])

  const pressKey = (event: KeyboardEvent<HTMLTableElement>): void => {
    const next = dateAfterKey(focusDate, event.key, event.shiftKey, weekStart)
    // A key that is not the grid's keeps its own meaning, a Tab above all
    if (next === null) {
      return
    }
    // The arrows and the paging keys would scroll the page
    event.preventDefault()
    hasKeyMovedFocus.current = true
    dispatch({ type: 'move-focus', date: next })
  }

  return (
    <table
      aria-labelledby={headingId}
      className={GRID_CLASS}
      onKeyDown={pressKey}
      ref={gridRef}
      role="grid"
    >
      <thead>
        <tr>
          {weekdayHeaders(weekStart).map((header) => (
            <th
              aria-label={header.name}
              className={WEEKDAY_CLASS}
              key={header.name}
              scope="col"
            >
              {header.short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]}>
            {week.map((date) => (
              <DayCell
                date={date}
                dispatch={dispatch}
                focusDate={focusDate}
                key={date}
                selection={selection}
                visibleMonth={visibleMonth}
              />
            ))}
          </tr>
        ))}
        {/* A month of five weeks keeps the height of six, so that what stands under the grid does not jump as the months turn */}
        {weeks.length < WEEKS_IN_TALLEST_MONTH ? (
          <tr aria-hidden="true">
            <td className={SPARE_WEEK_CLASS} colSpan={DAYS_IN_A_WEEK} />
          </tr>
        ) : null}
      </tbody>
    </table>
  )
}
