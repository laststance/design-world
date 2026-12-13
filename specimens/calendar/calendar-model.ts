/** A day as text, year first and each part padded: `2026-12-09`. Text sorts the way days do, so no date object is kept. */
export type IsoDate = string

/** The day a week starts on: 0 is Sunday and 1 is Monday. */
export type WeekStart = 0 | 1

/** What a press on a day chooses: one day, or the two ends of a range. */
export type SelectionMode = 'single' | 'range'

/**
 * What is chosen. A range that has its first day and waits for its last is a state of its own, so that a half-made range
 * is never read as a finished one.
 */
export type Selection =
  | { readonly kind: 'none' }
  | { readonly kind: 'day'; readonly day: IsoDate }
  | { readonly kind: 'range-start'; readonly start: IsoDate }
  | { readonly kind: 'range'; readonly start: IsoDate; readonly end: IsoDate }

/** What the specimen remembers. */
export interface CalendarState {
  /** The first day of the month on the screen. The focused day always belongs to this month. */
  readonly visibleMonth: IsoDate
  /** The day that holds the keyboard: the one tab stop of the grid. */
  readonly focusDate: IsoDate
  /**
   * The day whose events the list names: the last day the reader stood on or pressed. The month buttons move the keyboard's
   * day with the month, and leave this one where it was, so that the list never names a day nobody went to.
   */
  readonly detailDate: IsoDate
  /** The day the week starts on. */
  readonly weekStart: WeekStart
  /** Whether a press chooses one day or the ends of a range. */
  readonly mode: SelectionMode
  /** The day or the range that is chosen. */
  readonly selection: Selection
  /** The sentence the live region says: what the last action did. */
  readonly message: string
}

/** What a reader can do. */
export type CalendarAction =
  | { readonly type: 'move-focus'; readonly date: IsoDate }
  | { readonly type: 'show-month'; readonly step: -1 | 1 }
  | { readonly type: 'go-today' }
  | { readonly type: 'press-day'; readonly date: IsoDate }
  | { readonly type: 'set-week-start'; readonly weekStart: WeekStart }
  | { readonly type: 'set-mode'; readonly mode: SelectionMode }

/** The made-up day the specimen treats as today, so that every run and every still shows the same month. */
export const PRETEND_TODAY: IsoDate = '2026-12-09'

/** The made-up days that cannot be chosen (a booked day, a closed day). */
const UNAVAILABLE_DAYS: ReadonlySet<IsoDate> = new Set([
  '2026-11-26',
  '2026-12-03',
  '2026-12-14',
  '2026-12-15',
  '2026-12-24',
  '2026-12-25',
  '2026-12-26',
  '2027-01-01',
])

/** The made-up events of some days, by day: what a dot under a number stands for. */
const EVENTS: Readonly<Record<IsoDate, readonly string[]>> = {
  '2026-11-30': ['Invoice run'],
  '2026-12-02': ['Pottery class'],
  '2026-12-09': ['Team lunch', 'Book club'],
  '2026-12-11': ['Dentist'],
  '2026-12-18': ['Choir', 'Market stall', 'Late shift'],
  '2026-12-22': ['Garden swap'],
  '2027-01-05': ['Kick-off'],
}

/** The names of the months, in order, for the heading and the days' names. */
const MONTH_NAMES: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/** The names of the weekdays from Sunday, which a header cell shortens to its first letters. */
const WEEKDAY_NAMES: readonly string[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

/** The days in a week. */
const DAYS_IN_WEEK = 7

/** The months in a year. */
const MONTHS_IN_YEAR = 12

/** How long a day is in milliseconds, for stepping a date by days. */
const MS_PER_DAY = 86_400_000

/** The sentence the live region starts with, before anything is pressed. */
const FIRST_MESSAGE = 'Nothing chosen yet.'

/** How many letters of a weekday the header cell shows. */
const SHORT_WEEKDAY_LETTERS = 3

/**
 * Pads a number to two digits, as a day and a month are written in a date's text.
 *
 * @param value - A day or a month.
 * @returns The value with a leading zero when it has one digit.
 *
 * @example
 * ```ts
 * twoDigits(7) // => '07'
 * ```
 */
function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * Writes a year, a month and a day as a date's text.
 *
 * @param year - The year.
 * @param month - The month, 1 to 12.
 * @param day - The day of the month.
 * @returns The date as `YYYY-MM-DD`.
 *
 * @example
 * ```ts
 * formatIso(2026, 12, 9) // => '2026-12-09'
 * ```
 */
function formatIso(year: number, month: number, day: number): IsoDate {
  return `${year}-${twoDigits(month)}-${twoDigits(day)}`
}

/**
 * Reads a date's text into its parts.
 *
 * @param iso - A date as `YYYY-MM-DD`.
 * @returns The year, the month (1 to 12) and the day of the month.
 *
 * @example
 * ```ts
 * partsOf('2026-12-09') // => { year: 2026, month: 12, day: 9 }
 * ```
 */
function partsOf(iso: IsoDate): {
  readonly year: number
  readonly month: number
  readonly day: number
} {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number)
  return { year, month, day }
}

/**
 * Counts the days of a month.
 *
 * @param year - The year, which tells a leap February.
 * @param month - The month, 1 to 12.
 * @returns How many days the month has.
 *
 * @example
 * ```ts
 * daysInMonth(2028, 2) // => 29
 * ```
 */
function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this one
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Moves a date by whole days. A calendar day has no clock time, so the step is in UTC and a change of the clocks
 * never shifts it.
 *
 * @param iso - The date.
 * @param count - The days to add; negative goes back.
 * @returns The date `count` days later.
 *
 * @example
 * ```ts
 * addDays('2026-12-31', 1) // => '2027-01-01'
 * ```
 */
export function addDays(iso: IsoDate, count: number): IsoDate {
  const { year, month, day } = partsOf(iso)
  const moved = new Date(Date.UTC(year, month - 1, day) + count * MS_PER_DAY)
  return formatIso(
    moved.getUTCFullYear(),
    moved.getUTCMonth() + 1,
    moved.getUTCDate(),
  )
}

/**
 * Moves a date by whole months and keeps the day of the month when the target month has it, otherwise the last day.
 *
 * @param iso - The date.
 * @param count - The months to add; negative goes back. Twelve of them are a year.
 * @returns The date `count` months later.
 *
 * @example
 * ```ts
 * addMonths('2026-12-31', 2) // => '2027-02-28'
 * ```
 */
export function addMonths(iso: IsoDate, count: number): IsoDate {
  const { year, month, day } = partsOf(iso)
  const monthIndex = year * MONTHS_IN_YEAR + (month - 1) + count
  const targetYear = Math.floor(monthIndex / MONTHS_IN_YEAR)
  const targetMonth = (monthIndex % MONTHS_IN_YEAR) + 1
  return formatIso(
    targetYear,
    targetMonth,
    Math.min(day, daysInMonth(targetYear, targetMonth)),
  )
}

/**
 * Gives the first day of the month a date is in.
 *
 * @param iso - The date.
 * @returns The first of its month.
 *
 * @example
 * ```ts
 * startOfMonth('2026-12-09') // => '2026-12-01'
 * ```
 */
export function startOfMonth(iso: IsoDate): IsoDate {
  const { year, month } = partsOf(iso)
  return formatIso(year, month, 1)
}

/**
 * Tells the weekday of a date.
 *
 * @param iso - The date.
 * @returns 0 for Sunday up to 6 for Saturday.
 *
 * @example
 * ```ts
 * weekdayOf('2026-12-09') // => 3
 * ```
 */
function weekdayOf(iso: IsoDate): number {
  const { year, month, day } = partsOf(iso)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/**
 * Gives the month and year a date is in, as the heading writes them.
 *
 * @param iso - A date.
 * @returns The month's name and the year.
 *
 * @example
 * ```ts
 * monthTitle('2026-12-09') // => 'December 2026'
 * ```
 */
export function monthTitle(iso: IsoDate): string {
  const { year, month } = partsOf(iso)
  return `${MONTH_NAMES[month - 1]} ${year}`
}

/**
 * Writes a day in full, weekday first, the way a screen reader should hear it.
 *
 * @param iso - The day.
 * @returns The weekday, the day, the month and the year.
 *
 * @example
 * ```ts
 * dayName('2026-12-09') // => 'Wednesday 9 December 2026'
 * ```
 */
export function dayName(iso: IsoDate): string {
  const { year, month, day } = partsOf(iso)
  return `${WEEKDAY_NAMES[weekdayOf(iso)]} ${day} ${MONTH_NAMES[month - 1]} ${year}`
}

/**
 * Tells whether a day cannot be chosen.
 *
 * @param iso - The day.
 * @returns Whether the day is booked or closed.
 *
 * @example
 * ```ts
 * isUnavailable('2026-12-25') // => true
 * ```
 */
export function isUnavailable(iso: IsoDate): boolean {
  return UNAVAILABLE_DAYS.has(iso)
}

/**
 * Lists the events of a day.
 *
 * @param iso - The day.
 * @returns The made-up event names, none for a day with no event.
 *
 * @example
 * ```ts
 * eventsOn('2026-12-09') // => ['Team lunch', 'Book club']
 * ```
 */
export function eventsOn(iso: IsoDate): readonly string[] {
  return EVENTS[iso] ?? []
}

/**
 * Writes what a day is as one name: the day in full, then whatever is true of it. The grid gives it to the day's button,
 * so the dot under a number, the ring of today and the strike through a closed day each have words too.
 *
 * @param iso - The day.
 * @returns The day's name with `today`, the number of events and `unavailable` when they apply.
 *
 * @example
 * ```ts
 * describeDay('2026-12-09') // => 'Wednesday 9 December 2026, today, 2 events'
 * ```
 */
export function describeDay(iso: IsoDate): string {
  const eventCount = eventsOn(iso).length
  const facts = [
    ...(iso === PRETEND_TODAY ? ['today'] : []),
    ...(eventCount > 0
      ? [`${eventCount} ${eventCount === 1 ? 'event' : 'events'}`]
      : []),
    ...(isUnavailable(iso) ? ['unavailable'] : []),
  ]
  return [dayName(iso), ...facts].join(', ')
}

/**
 * Lays out a month as whole weeks: the days of the month and, to keep every row seven long, the last days of the month
 * before and the first days of the one after.
 *
 * @param visibleMonth - The first day of the month to lay out.
 * @param weekStart - The day the week starts on.
 * @returns The weeks, each of seven days in order.
 *
 * @example
 * ```ts
 * monthWeeks('2026-12-01', 0)[0] // => ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']
 * ```
 */
export function monthWeeks(
  visibleMonth: IsoDate,
  weekStart: WeekStart,
): IsoDate[][] {
  const { year, month } = partsOf(visibleMonth)
  const leadingDays =
    (weekdayOf(visibleMonth) - weekStart + DAYS_IN_WEEK) % DAYS_IN_WEEK
  const weekCount = Math.ceil(
    (leadingDays + daysInMonth(year, month)) / DAYS_IN_WEEK,
  )
  const firstCell = addDays(visibleMonth, -leadingDays)
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: DAYS_IN_WEEK }, (_unused, column) =>
      addDays(firstCell, week * DAYS_IN_WEEK + column),
    ),
  )
}

/**
 * Lists the headers of the week's columns, from the day the week starts on.
 *
 * @param weekStart - The day the week starts on.
 * @returns For each column, the weekday's full name and its short form.
 *
 * @example
 * ```ts
 * weekdayHeaders(1)[0] // => { name: 'Monday', short: 'Mon' }
 * ```
 */
export function weekdayHeaders(
  weekStart: WeekStart,
): { readonly name: string; readonly short: string }[] {
  return Array.from({ length: DAYS_IN_WEEK }, (_, column) => {
    const name = WEEKDAY_NAMES[(weekStart + column) % DAYS_IN_WEEK] ?? ''
    return { name, short: name.slice(0, SHORT_WEEKDAY_LETTERS) }
  })
}

/**
 * Finds the day the keyboard goes to for a key pressed on a day of the grid: the arrows step a day or a week, Home and
 * End go to the ends of the week, Page Up and Page Down to the month before and after, and with Shift to the year.
 *
 * The grid asks it for every key down, and treats a `null` as a key that is not its own.
 *
 * @param focusDate - The day that has the keyboard.
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param hasShift - Whether Shift is held.
 * @param weekStart - The day the week starts on, which Home and End depend on.
 * @returns The day to move to, or `null` for a key that does not move.
 *
 * @example
 * ```ts
 * dateAfterKey('2026-12-09', 'ArrowDown', false, 0) // => '2026-12-16'
 * dateAfterKey('2026-12-09', 'PageUp', true, 0) // => '2025-12-09'
 * ```
 */
export function dateAfterKey(
  focusDate: IsoDate,
  key: string,
  hasShift: boolean,
  weekStart: WeekStart,
): IsoDate | null {
  const daysSinceWeekStart =
    (weekdayOf(focusDate) - weekStart + DAYS_IN_WEEK) % DAYS_IN_WEEK
  const monthStep = hasShift ? MONTHS_IN_YEAR : 1
  // One place to go for each key the grid takes
  const places: Readonly<Record<string, () => IsoDate>> = {
    ArrowLeft: () => addDays(focusDate, -1),
    ArrowRight: () => addDays(focusDate, 1),
    ArrowUp: () => addDays(focusDate, -DAYS_IN_WEEK),
    ArrowDown: () => addDays(focusDate, DAYS_IN_WEEK),
    Home: () => addDays(focusDate, -daysSinceWeekStart),
    End: () => addDays(focusDate, DAYS_IN_WEEK - 1 - daysSinceWeekStart),
    PageUp: () => addMonths(focusDate, -monthStep),
    PageDown: () => addMonths(focusDate, monthStep),
  }
  return places[key]?.() ?? null
}

/**
 * Finds the first unavailable day from one day to another, both included.
 *
 * @param start - The first day of the stretch.
 * @param end - The last day of the stretch, on or after `start`.
 * @returns The first day that cannot be chosen, or `null` when every day can.
 *
 * @example
 * ```ts
 * firstUnavailableBetween('2026-12-13', '2026-12-16') // => '2026-12-14'
 * ```
 */
function firstUnavailableBetween(start: IsoDate, end: IsoDate): IsoDate | null {
  // Text of one length sorts like the days, so the walk stops on the last day
  for (let day = start; day <= end; day = addDays(day, 1)) {
    // The first closed day is the one the refusal names
    if (isUnavailable(day)) {
      return day
    }
  }
  return null
}

/**
 * Counts the days of a range, both ends included.
 *
 * @param start - The first day.
 * @param end - The last day, on or after `start`.
 * @returns The number of days.
 *
 * @example
 * ```ts
 * rangeLength('2026-12-07', '2026-12-09') // => 3
 * ```
 */
function rangeLength(start: IsoDate, end: IsoDate): number {
  const first = partsOf(start)
  const last = partsOf(end)
  const span =
    Date.UTC(last.year, last.month - 1, last.day) -
    Date.UTC(first.year, first.month - 1, first.day)
  return Math.round(span / MS_PER_DAY) + 1
}

/**
 * Tells how a day takes part in what is chosen: as the day itself or an end of a range (a cap, drawn filled), or as a day
 * between the ends (drawn tinted).
 *
 * The grid asks it for every day, to set the day's look and its `aria-selected`.
 *
 * @param selection - What is chosen.
 * @param iso - The day.
 * @returns `cap` for the chosen day, the first day of a range or its last, `inside` for a day between them, and `null`
 * for a day that is not part of the choice.
 *
 * @example
 * ```ts
 * markOf({ kind: 'range', start: '2026-12-07', end: '2026-12-09' }, '2026-12-08') // => 'inside'
 * ```
 */
export function markOf(
  selection: Selection,
  iso: IsoDate,
): 'cap' | 'inside' | null {
  // One chosen day is a cap on its own
  if (selection.kind === 'day') {
    return selection.day === iso ? 'cap' : null
  }
  // A range that waits for its last day marks the first day alone
  if (selection.kind === 'range-start') {
    return selection.start === iso ? 'cap' : null
  }
  // Without a choice no day is marked
  if (selection.kind === 'none') {
    return null
  }
  // The two ends are caps, and the days between them are inside
  if (iso === selection.start || iso === selection.end) {
    return 'cap'
  }
  return iso > selection.start && iso < selection.end ? 'inside' : null
}

/**
 * Gives the state the specimen starts in.
 *
 * @returns The month of the made-up today with the keyboard on it, weeks from Sunday, one day chosen at a time and
 * nothing chosen.
 *
 * @example
 * ```ts
 * initialCalendarState().focusDate // => '2026-12-09'
 * ```
 */
export function initialCalendarState(): CalendarState {
  return {
    visibleMonth: startOfMonth(PRETEND_TODAY),
    focusDate: PRETEND_TODAY,
    detailDate: PRETEND_TODAY,
    weekStart: 0,
    mode: 'single',
    selection: { kind: 'none' },
    message: FIRST_MESSAGE,
  }
}

/**
 * Applies a press on a day to what is chosen, in the mode the calendar is in.
 *
 * @param state - The state before the press.
 * @param date - The day pressed.
 * @returns The state with the new selection and the sentence that says what happened.
 *
 * @example
 * ```ts
 * pressDay(initialCalendarState(), '2026-12-08').selection // => { kind: 'day', day: '2026-12-08' }
 * ```
 */
function pressDay(state: CalendarState, date: IsoDate): CalendarState {
  const focused = { ...state, focusDate: date, detailDate: date }
  // A closed day takes the keyboard but is never chosen
  if (isUnavailable(date)) {
    return { ...focused, message: `${dayName(date)} is unavailable.` }
  }
  // One day at a time: the pressed day is the choice
  if (state.mode === 'single') {
    return {
      ...focused,
      selection: { kind: 'day', day: date },
      message: `Chosen ${dayName(date)}.`,
    }
  }
  const { selection } = state
  // The second press of a range closes it, unless it falls before the first or crosses a closed day
  if (selection.kind === 'range-start' && date >= selection.start) {
    const blocker = firstUnavailableBetween(selection.start, date)
    // A range never holds a day that cannot be chosen
    if (blocker !== null) {
      return {
        ...focused,
        message: `The range would cross ${dayName(blocker)}, which is unavailable.`,
      }
    }
    const days = rangeLength(selection.start, date)
    return {
      ...focused,
      selection: { kind: 'range', start: selection.start, end: date },
      // A range of one day says it in the singular (#957)
      message: `Range ${dayName(selection.start)} to ${dayName(date)}, ${String(days)} ${days === 1 ? 'day' : 'days'}.`,
    }
  }
  // Any other press starts a range: the first press, a press after a finished range, or a press before the first day
  return {
    ...focused,
    selection: { kind: 'range-start', start: date },
    message: `Range starts ${dayName(date)}. Press the last day.`,
  }
}

/**
 * The calendar's reducer: every change of the month, the keyboard, the choice and the settings goes through it.
 *
 * The specimen runs it with `useReducer`.
 *
 * @param state - The state before.
 * @param action - What the reader did.
 * @returns The state after, with the sentence for the live region.
 *
 * @example
 * ```ts
 * calendarReducer(initialCalendarState(), { type: 'show-month', step: 1 }).visibleMonth // => '2027-01-01'
 * ```
 */
export function calendarReducer(
  state: CalendarState,
  action: CalendarAction,
): CalendarState {
  // One answer for each thing a reader can do
  switch (action.type) {
    case 'move-focus':
      // The month on the screen follows the keyboard, so that the focused day is always in it
      return {
        ...state,
        focusDate: action.date,
        detailDate: action.date,
        visibleMonth: startOfMonth(action.date),
        message:
          startOfMonth(action.date) === state.visibleMonth
            ? state.message
            : `Showing ${monthTitle(action.date)}.`,
      }
    case 'show-month': {
      const focusDate = addMonths(state.focusDate, action.step)
      return {
        ...state,
        focusDate,
        visibleMonth: startOfMonth(focusDate),
        message: `Showing ${monthTitle(focusDate)}.`,
      }
    }
    case 'go-today':
      return {
        ...state,
        focusDate: PRETEND_TODAY,
        detailDate: PRETEND_TODAY,
        visibleMonth: startOfMonth(PRETEND_TODAY),
        message: `Showing today, ${dayName(PRETEND_TODAY)}.`,
      }
    case 'press-day':
      return pressDay(state, action.date)
    case 'set-week-start':
      return {
        ...state,
        weekStart: action.weekStart,
        message: `Weeks start on ${WEEKDAY_NAMES[action.weekStart]}.`,
      }
    case 'set-mode':
      return {
        ...state,
        mode: action.mode,
        selection: { kind: 'none' },
        message:
          action.mode === 'single'
            ? 'Choosing one day.'
            : 'Choosing a range. Press the first day.',
      }
  }
}
