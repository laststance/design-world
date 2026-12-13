import { expect, test } from 'vitest'

import {
  addDays,
  addMonths,
  calendarReducer,
  dateAfterKey,
  dayName,
  describeDay,
  eventsOn,
  initialCalendarState,
  isUnavailable,
  markOf,
  monthTitle,
  monthWeeks,
  startOfMonth,
  weekdayHeaders,
} from './calendar-model.ts'
import type { CalendarState } from './calendar-model.ts'

/**
 * Presses days one after the other, the way a reader would.
 *
 * @param state - The state to start from.
 * @param dates - The days to press, in order.
 * @returns The state after the last press.
 */
function pressDays(
  state: CalendarState,
  dates: readonly string[],
): CalendarState {
  return dates.reduce(
    (current, date) => calendarReducer(current, { type: 'press-day', date }),
    state,
  )
}

test('December 2026 starting on Sunday is five whole weeks that borrow two days of November and two of January', () => {
  // Arrange
  const month = '2026-12-01'

  // Act
  const weeks = monthWeeks(month, 0)

  // Assert
  expect(weeks).toHaveLength(5)
  expect(weeks[0]).toEqual([
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ])
  expect(weeks[4]?.at(-1)).toBe('2027-01-02')
})

test('the same month starting on Monday begins with one day of November and ends on a Sunday in January', () => {
  // Arrange
  const month = '2026-12-01'

  // Act
  const weeks = monthWeeks(month, 1)

  // Assert
  expect(weeks[0]?.[0]).toBe('2026-11-30')
  expect(weeks[4]?.at(-1)).toBe('2027-01-03')
})

test('February 2026 starting on Sunday fills exactly four weeks with no day of another month', () => {
  // Arrange
  const month = '2026-02-01'

  // Act
  const weeks = monthWeeks(month, 0)

  // Assert
  expect(weeks).toHaveLength(4)
  expect(weeks[0]?.[0]).toBe('2026-02-01')
  expect(weeks[3]?.at(-1)).toBe('2026-02-28')
})

test('the column headers begin with the day the week starts on', () => {
  // Arrange
  const weekStart = 1

  // Act
  const headers = weekdayHeaders(weekStart)

  // Assert
  expect(headers.map((header) => header.short)).toEqual([
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun',
  ])
  expect(headers[0]?.name).toBe('Monday')
})

test('a day is written in full with its weekday, and a month with its year', () => {
  // Arrange
  const day = '2026-12-09'

  // Act
  const written = [dayName(day), monthTitle(day)]

  // Assert
  expect(written).toEqual(['Wednesday 9 December 2026', 'December 2026'])
})

test('a day with events, today or closed says so in its name, so that a dot is never the only sign', () => {
  // Arrange
  const days = ['2026-12-09', '2026-12-11', '2026-12-25', '2026-12-08']

  // Act
  const names = days.map((day) => describeDay(day))

  // Assert
  expect(names).toEqual([
    'Wednesday 9 December 2026, today, 2 events',
    'Friday 11 December 2026, 1 event',
    'Friday 25 December 2026, unavailable',
    'Tuesday 8 December 2026',
  ])
})

test('moving by months keeps the day of the month, and the last day of a shorter month stands in for a missing one', () => {
  // Arrange
  const lastOfDecember = '2026-12-31'

  // Act
  const results = [
    addMonths(lastOfDecember, 2),
    addMonths('2026-01-15', -2),
    addMonths('2028-02-29', 12),
    addDays('2026-12-31', 1),
  ]

  // Assert
  expect(results).toEqual([
    '2027-02-28',
    '2025-11-15',
    '2029-02-28',
    '2027-01-01',
  ])
  expect(startOfMonth('2026-12-09')).toBe('2026-12-01')
})

test('the arrows move a day or a week, and Home and End go to the ends of the week that starts on Sunday', () => {
  // Arrange
  const wednesday = '2026-12-09'

  // Act
  const results = [
    dateAfterKey(wednesday, 'ArrowLeft', false, 0),
    dateAfterKey(wednesday, 'ArrowRight', false, 0),
    dateAfterKey(wednesday, 'ArrowUp', false, 0),
    dateAfterKey(wednesday, 'ArrowDown', false, 0),
    dateAfterKey(wednesday, 'Home', false, 0),
    dateAfterKey(wednesday, 'End', false, 0),
  ]

  // Assert
  expect(results).toEqual([
    '2026-12-08',
    '2026-12-10',
    '2026-12-02',
    '2026-12-16',
    '2026-12-06',
    '2026-12-12',
  ])
})

test('with the week starting on Monday Home and End go to Monday and Sunday', () => {
  // Arrange
  const wednesday = '2026-12-09'

  // Act
  const results = [
    dateAfterKey(wednesday, 'Home', false, 1),
    dateAfterKey(wednesday, 'End', false, 1),
  ]

  // Assert
  expect(results).toEqual(['2026-12-07', '2026-12-13'])
})

test("Page Up and Page Down move a month and with Shift a year, and a key that is not the grid's moves nothing", () => {
  // Arrange
  const day = '2026-12-09'

  // Act
  const results = [
    dateAfterKey(day, 'PageUp', false, 0),
    dateAfterKey(day, 'PageDown', false, 0),
    dateAfterKey(day, 'PageUp', true, 0),
    dateAfterKey(day, 'PageDown', true, 0),
    dateAfterKey(day, 'Tab', false, 0),
  ]

  // Assert
  expect(results).toEqual([
    '2026-11-09',
    '2027-01-09',
    '2025-12-09',
    '2027-12-09',
    null,
  ])
})

test('the calendar starts on the made-up today with nothing chosen', () => {
  // Arrange
  const state = initialCalendarState()

  // Act
  const summary = [
    state.visibleMonth,
    state.focusDate,
    state.selection.kind,
    state.message,
  ]

  // Assert
  expect(summary).toEqual([
    '2026-12-01',
    '2026-12-09',
    'none',
    'Nothing chosen yet.',
  ])
})

test('moving the keyboard into the next month shows that month and says so', () => {
  // Arrange
  const state = { ...initialCalendarState(), focusDate: '2026-12-31' }

  // Act
  const next = calendarReducer(state, {
    type: 'move-focus',
    date: '2027-01-01',
  })

  // Assert
  expect(next.visibleMonth).toBe('2027-01-01')
  expect(next.focusDate).toBe('2027-01-01')
  expect(next.message).toBe('Showing January 2027.')
})

test('moving the keyboard inside the month keeps the last sentence', () => {
  // Arrange
  const state = pressDays(initialCalendarState(), ['2026-12-08'])

  // Act
  const next = calendarReducer(state, {
    type: 'move-focus',
    date: '2026-12-10',
  })

  // Assert
  expect(next.focusDate).toBe('2026-12-10')
  expect(next.message).toBe('Chosen Tuesday 8 December 2026.')
})

test('the next and previous month buttons keep the day of the month for the keyboard', () => {
  // Arrange
  const state = initialCalendarState()

  // Act
  const forward = calendarReducer(state, { type: 'show-month', step: 1 })
  const back = calendarReducer(state, { type: 'show-month', step: -1 })

  // Assert
  expect([forward.visibleMonth, forward.focusDate]).toEqual([
    '2027-01-01',
    '2027-01-09',
  ])
  expect([back.visibleMonth, back.focusDate]).toEqual([
    '2026-11-01',
    '2026-11-09',
  ])
  expect(back.message).toBe('Showing November 2026.')
})

test('the Today button brings back the month and the day of the made-up today', () => {
  // Arrange
  const away = calendarReducer(initialCalendarState(), {
    type: 'move-focus',
    date: '2027-03-20',
  })

  // Act
  const state = calendarReducer(away, { type: 'go-today' })

  // Assert
  expect([state.visibleMonth, state.focusDate]).toEqual([
    '2026-12-01',
    '2026-12-09',
  ])
  expect(state.message).toBe('Showing today, Wednesday 9 December 2026.')
})

test('pressing an open day chooses it, and pressing a closed day chooses nothing and says it is unavailable', () => {
  // Arrange
  const state = initialCalendarState()

  // Act
  const chosen = pressDays(state, ['2026-12-08'])
  const refused = pressDays(chosen, ['2026-12-14'])

  // Assert
  expect(chosen.selection).toEqual({ kind: 'day', day: '2026-12-08' })
  expect(refused.selection).toEqual({ kind: 'day', day: '2026-12-08' })
  expect(refused.focusDate).toBe('2026-12-14')
  expect(refused.message).toBe('Monday 14 December 2026 is unavailable.')
})

test('in range mode the first press starts a range and the second ends it with its length', () => {
  // Arrange
  const state = calendarReducer(initialCalendarState(), {
    type: 'set-mode',
    mode: 'range',
  })

  // Act
  const started = pressDays(state, ['2026-12-07'])
  const finished = pressDays(state, ['2026-12-07', '2026-12-09'])

  // Assert
  expect(started.selection).toEqual({
    kind: 'range-start',
    start: '2026-12-07',
  })
  expect(started.message).toBe(
    'Range starts Monday 7 December 2026. Press the last day.',
  )
  expect(finished.selection).toEqual({
    kind: 'range',
    start: '2026-12-07',
    end: '2026-12-09',
  })
  expect(finished.message).toBe(
    'Range Monday 7 December 2026 to Wednesday 9 December 2026, 3 days.',
  )
})

test('a range that would cross a closed day is refused and the first day stays chosen', () => {
  // Arrange
  const state = calendarReducer(initialCalendarState(), {
    type: 'set-mode',
    mode: 'range',
  })

  // Act
  const refused = pressDays(state, ['2026-12-12', '2026-12-17'])

  // Assert
  expect(refused.selection).toEqual({
    kind: 'range-start',
    start: '2026-12-12',
  })
  expect(refused.message).toBe(
    'The range would cross Monday 14 December 2026, which is unavailable.',
  )
})

test('a press before the first day or after a finished range starts a new range', () => {
  // Arrange
  const state = calendarReducer(initialCalendarState(), {
    type: 'set-mode',
    mode: 'range',
  })

  // Act
  const earlier = pressDays(state, ['2026-12-09', '2026-12-07'])
  const again = pressDays(state, ['2026-12-07', '2026-12-09', '2026-12-10'])

  // Assert
  expect(earlier.selection).toEqual({
    kind: 'range-start',
    start: '2026-12-07',
  })
  expect(again.selection).toEqual({
    kind: 'range-start',
    start: '2026-12-10',
  })
})

test('changing the mode clears the choice, and changing the week start says which day it is', () => {
  // Arrange
  const chosen = pressDays(initialCalendarState(), ['2026-12-08'])

  // Act
  const range = calendarReducer(chosen, { type: 'set-mode', mode: 'range' })
  const single = calendarReducer(range, { type: 'set-mode', mode: 'single' })
  const monday = calendarReducer(single, {
    type: 'set-week-start',
    weekStart: 1,
  })

  // Assert
  expect(range.selection).toEqual({ kind: 'none' })
  expect(range.message).toBe('Choosing a range. Press the first day.')
  expect(single.message).toBe('Choosing one day.')
  expect(monday.weekStart).toBe(1)
  expect(monday.message).toBe('Weeks start on Monday.')
})

test('a chosen day and the two ends of a range are caps, the days between are inside, and the rest are not part of the choice', () => {
  // Arrange
  const range = {
    kind: 'range',
    start: '2026-12-07',
    end: '2026-12-09',
  } as const
  const waiting = { kind: 'range-start', start: '2026-12-07' } as const
  const single = { kind: 'day', day: '2026-12-08' } as const

  // Act
  const results = [
    markOf(range, '2026-12-06'),
    markOf(range, '2026-12-07'),
    markOf(range, '2026-12-08'),
    markOf(range, '2026-12-09'),
    markOf(waiting, '2026-12-07'),
    markOf(waiting, '2026-12-08'),
    markOf(single, '2026-12-08'),
    markOf(single, '2026-12-09'),
    markOf({ kind: 'none' }, '2026-12-09'),
  ]

  // Assert
  expect(results).toEqual([
    null,
    'cap',
    'inside',
    'cap',
    'cap',
    null,
    'cap',
    null,
    null,
  ])
})

test('the made-up closed days and events are the ones the dots and strikes stand for', () => {
  // Arrange
  const days = ['2026-12-03', '2026-12-04']

  // Act
  const results = [
    days.map((day) => isUnavailable(day)),
    eventsOn('2026-12-18'),
    eventsOn('2026-12-04'),
  ]

  // Assert
  expect(results).toEqual([
    [true, false],
    ['Choir', 'Market stall', 'Late shift'],
    [],
  ])
})

test('a range that ends on the day it starts says its length in the singular, 1 day', () => {
  // Arrange
  const state = calendarReducer(initialCalendarState(), {
    type: 'set-mode',
    mode: 'range',
  })

  // Act
  const finished = pressDays(state, ['2026-12-07', '2026-12-07'])

  // Assert
  expect(finished.message).toBe(
    'Range Monday 7 December 2026 to Monday 7 December 2026, 1 day.',
  )
})
