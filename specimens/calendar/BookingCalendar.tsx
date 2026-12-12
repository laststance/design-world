import { useId, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  STATUS_LABEL_CLASS,
  STATUS_LINE_CLASS,
} from '../shared/popup-class-names.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import { PopupDemoPage } from '../shared/PopupDemoPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'

import {
  addMonths,
  calendarReducer,
  dayName,
  eventsOn,
  initialCalendarState,
  monthTitle,
} from './calendar-model.ts'
import type { SelectionMode, WeekStart } from './calendar-model.ts'
import {
  CALENDAR_PANEL_CLASS,
  EVENT_LIST_CLASS,
  HEADER_ROW_CLASS,
  MONTH_HEADING_CLASS,
  NAV_BUTTON_CLASS,
  NO_EVENT_CLASS,
  TODAY_BUTTON_CLASS,
} from './class-names.ts'
import { MonthGrid } from './MonthGrid.tsx'
import { NAMED_STATES, STATES_INTRO } from './named-states.tsx'

/** The two choices of the week's first day, as the radio row shows them. */
const WEEK_START_CHOICES: readonly {
  readonly value: `${WeekStart}`
  readonly label: string
}[] = [
  { value: '0', label: 'Sunday' },
  { value: '1', label: 'Monday' },
]

/** The two things a press on a day can do, as the radio row shows them. */
const MODE_CHOICES: readonly {
  readonly value: SelectionMode
  readonly label: string
}[] = [
  { value: 'single', label: 'One day' },
  { value: 'range', label: 'Range' },
]

/**
 * Calendar, Booking month: a made-up booking page with one month on the screen. The grid follows the ARIA Authoring
 * Practices date picker: one tab stop, the arrows move a day or a week, Home and End go to the ends of the week,
 * Page Up and Page Down step a month back or on, and with Shift a whole year. Today, the chosen day and a range are drawn
 * apart, a closed day is struck through and refuses a press in words, and a dot under a number has its words in the
 * day's name and in the list beside the grid. The week can start on Sunday or Monday. Nothing is saved or sent.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `calendar--booking-month`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The page with the month, its settings, the events of the day last stood on, the status line and the key of states.
 *
 * @example
 * ```tsx
 * <BookingCalendar />
 * ```
 */
export default function BookingCalendar(): ReactElement {
  const [state, dispatch] = useReducer(
    calendarReducer,
    undefined,
    initialCalendarState,
  )
  const headingId = useId()
  const events = eventsOn(state.detailDate)

  return (
    <AppScreen>
      <PopupDemoPage
        lead="Choose a day or a range for a visit. Tab into the month, then use the arrows, Home, End and Page Up or Down; Shift with Page Up or Down moves a year. Nothing is saved."
        states={NAMED_STATES}
        statesIntro={STATES_INTRO}
        title="Booking calendar"
      >
        <div className="grid gap-6 md:grid-cols-[24rem_1fr] md:items-start">
          <section aria-label="Month" className={CALENDAR_PANEL_CLASS}>
            <div className={HEADER_ROW_CLASS}>
              <button
                aria-label={`Previous month, ${monthTitle(addMonths(state.visibleMonth, -1))}`}
                className={NAV_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'show-month', step: -1 })
                }}
                type="button"
              >
                <ChevronDownIcon className="size-4 rotate-90" />
              </button>
              <h2 className={MONTH_HEADING_CLASS} id={headingId}>
                {monthTitle(state.visibleMonth)}
              </h2>
              <button
                aria-label={`Next month, ${monthTitle(addMonths(state.visibleMonth, 1))}`}
                className={NAV_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'show-month', step: 1 })
                }}
                type="button"
              >
                <ChevronDownIcon className="size-4 -rotate-90" />
              </button>
              <button
                className={TODAY_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'go-today' })
                }}
                type="button"
              >
                Today
              </button>
            </div>
            <MonthGrid
              dispatch={dispatch}
              headingId={headingId}
              state={state}
            />
          </section>
          <div className="flex flex-col gap-4">
            <RadioRow
              choices={WEEK_START_CHOICES}
              label="Week starts on"
              onChange={(value) => {
                dispatch({
                  type: 'set-week-start',
                  weekStart: value === '1' ? 1 : 0,
                })
              }}
              value={`${state.weekStart}`}
            />
            <RadioRow
              choices={MODE_CHOICES}
              label="A press chooses"
              onChange={(mode) => {
                dispatch({ type: 'set-mode', mode })
              }}
              value={state.mode}
            />
            <section aria-label="Events of the day">
              <h3 className="mb-2 text-sm font-semibold text-neutral-50">
                {dayName(state.detailDate)}
              </h3>
              {events.length === 0 ? (
                <p className={NO_EVENT_CLASS}>No events on this day.</p>
              ) : (
                <ul aria-label="Events" className={EVENT_LIST_CLASS}>
                  {events.map((event) => (
                    <li className="px-3 py-2" key={event}>
                      {event}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
        <p className={STATUS_LINE_CLASS} role="status">
          <span className={STATUS_LABEL_CLASS}>Last action: </span>
          {state.message}
        </p>
      </PopupDemoPage>
    </AppScreen>
  )
}
