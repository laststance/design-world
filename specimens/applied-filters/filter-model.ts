/** The categories of a finished job, each also a word, so that no colour stands alone. */
export type CategoryId = 'garden' | 'studio' | 'home' | 'learning'

/** What the category control picks: one category, or every one. */
export type CategoryChoice = 'all' | CategoryId

/** The periods the preset variants offer. */
export type PeriodId = 'all' | 'week' | 'month' | 'year' | 'last30'

/** One finished job of the made-up list. */
export interface Job {
  /** The job's id, unique in the list. */
  readonly id: number
  /** What was done. */
  readonly title: string
  /** The day it was finished, as `YYYY-MM-DD`. */
  readonly doneOn: string
  /** The time of day, as `HH:MM`. */
  readonly doneAt: string
  /** The job's category. */
  readonly category: CategoryId
}

/** What the preset, selects, chips and menu variants hold: a period and a category. */
export interface FilterState {
  /** The period in force. */
  readonly period: PeriodId
  /** The category in force. */
  readonly category: CategoryChoice
}

/** What the navigator holds: a week or a month, the day it is anchored on, and a category. */
export interface NavigatorState {
  /** Whether the navigator steps by a week or by a month. */
  readonly span: 'week' | 'month'
  /** A day inside the week or the month shown, as `YYYY-MM-DD`. */
  readonly anchor: string
  /** The category in force. */
  readonly category: CategoryChoice
}

/** The made-up "today" of every specimen, so that "this week" and "this month" mean the same on every visit: a Wednesday. */
export const TODAY = '2026-12-09'

/** The categories, in the order the controls list them. */
export const CATEGORIES: readonly {
  readonly id: CategoryId
  readonly label: string
}[] = [
  { id: 'garden', label: 'Garden' },
  { id: 'studio', label: 'Studio' },
  { id: 'home', label: 'Home' },
  { id: 'learning', label: 'Learning' },
]

/** The words of every period. */
export const PERIOD_LABELS: Readonly<Record<PeriodId, string>> = {
  all: 'All',
  week: 'This week',
  month: 'This month',
  year: 'This year',
  last30: 'Last 30 days',
}

/** The periods in the order a list of choices shows them. */
export const PERIODS: readonly PeriodId[] = [
  'all',
  'week',
  'month',
  'year',
  'last30',
]

/** The made-up finished jobs, as a day, a time, a title and a category: no real product, person or task. */
const ROWS: readonly (readonly [string, string, string, CategoryId])[] = [
  ['2026-12-09', '09:20', 'Repot the lemon seedlings', 'garden'],
  ['2026-12-09', '08:05', 'Sketch the cover for the zine', 'studio'],
  ['2026-12-08', '17:40', 'Mend the loose shelf bracket', 'home'],
  ['2026-12-08', '10:15', 'Read two chapters on type scales', 'learning'],
  ['2026-12-07', '14:30', 'Mulch the herb bed', 'garden'],
  ['2026-12-05', '11:00', 'Print the test sheets', 'studio'],
  ['2026-12-04', '19:10', 'Descale the kettle', 'home'],
  ['2026-12-03', '16:25', 'Prune the climbing rose', 'garden'],
  ['2026-12-02', '09:45', 'Finish the colour notes', 'studio'],
  ['2026-12-01', '20:00', 'Practise the scale exercises', 'learning'],
  ['2026-11-29', '15:20', 'Clear the gutters', 'home'],
  ['2026-11-26', '10:30', 'Sow the winter lettuce', 'garden'],
  ['2026-11-24', '13:50', 'Bind the sample book', 'studio'],
  ['2026-11-20', '18:05', 'Write up the workshop notes', 'learning'],
  ['2026-11-17', '12:10', 'Oil the garden gate', 'garden'],
  ['2026-11-13', '17:35', 'Sort the paint shelf', 'studio'],
  ['2026-11-09', '09:00', 'Bleed the radiators', 'home'],
  ['2026-11-04', '16:45', 'Plant the spring bulbs', 'garden'],
  ['2026-10-30', '11:25', 'Draft the poster layout', 'studio'],
  ['2026-10-22', '19:40', 'Watch the lecture on grids', 'learning'],
  ['2026-10-15', '14:00', 'Wash the windows', 'home'],
  ['2026-10-08', '10:10', 'Divide the iris clumps', 'garden'],
  ['2026-09-18', '15:55', 'Stretch the new canvases', 'studio'],
  ['2026-08-27', '18:20', 'Finish the pottery course', 'learning'],
  ['2026-07-12', '09:35', 'Paint the fence', 'garden'],
  ['2026-05-30', '13:15', 'Frame the spring prints', 'studio'],
  ['2026-03-14', '11:45', 'Fit the draught strips', 'home'],
  ['2026-02-21', '17:00', 'Learn the basics of lettering', 'learning'],
  ['2025-11-19', '10:50', 'Build the compost bay', 'garden'],
  ['2025-09-06', '16:10', 'Set up the print table', 'studio'],
]

/** The made-up finished jobs, newest first when sorted: no real product, person or task. */
const JOBS: readonly Job[] = ROWS.map(
  ([doneOn, doneAt, title, category], place) => ({
    id: place + 1,
    title,
    doneOn,
    doneAt,
    category,
  }),
)

/**
 * Turns a `YYYY-MM-DD` day into a date at midnight UTC, so that no time zone changes a day.
 *
 * @param day - The day.
 * @returns The date.
 */
function dateOf(day: string): Date {
  return new Date(`${day}T00:00:00Z`)
}

/**
 * Writes a date as a `YYYY-MM-DD` day.
 *
 * @param date - The date, at midnight UTC.
 * @returns The day.
 */
function dayOf(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/**
 * Moves a day by a number of days.
 *
 * @param day - The day.
 * @param days - How many days to move, back when negative.
 * @returns The new day.
 *
 * @example
 * ```ts
 * addDays('2026-12-31', 1) // => '2027-01-01'
 * ```
 */
export function addDays(day: string, days: number): string {
  const date = dateOf(day)
  date.setUTCDate(date.getUTCDate() + days)
  return dayOf(date)
}

/**
 * Finds the Monday of the week a day is in: weeks run Monday to Sunday.
 *
 * @param day - The day.
 * @returns The Monday on or before it.
 *
 * @example
 * ```ts
 * startOfWeek('2026-12-09') // => '2026-12-07'
 * ```
 */
export function startOfWeek(day: string): string {
  const weekday = dateOf(day).getUTCDay()
  return addDays(day, -((weekday + 6) % 7))
}

/**
 * Finds the first day of the month a day is in.
 *
 * @param day - The day.
 * @returns The first of the month.
 *
 * @example
 * ```ts
 * startOfMonth('2026-12-09') // => '2026-12-01'
 * ```
 */
export function startOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`
}

/**
 * Moves a day by a number of months, to the first of the month it lands in.
 *
 * @param day - The day.
 * @param months - How many months to move, back when negative.
 * @returns The first day of the month reached.
 *
 * @example
 * ```ts
 * addMonths('2026-12-09', 1) // => '2027-01-01'
 * ```
 */
export function addMonths(day: string, months: number): string {
  const date = dateOf(startOfMonth(day))
  date.setUTCMonth(date.getUTCMonth() + months)
  return dayOf(date)
}

/** A range of days: from the first day, up to but not including the day after the last. */
interface DayRange {
  /** The first day in the range. */
  readonly from: string
  /** The first day after the range. */
  readonly before: string
}

/**
 * Finds the range of days a period means on {@link TODAY}: This week and This month are calendar periods, not the last seven or
 * thirty days, and Last 30 days is the thirty days that end today.
 *
 * @param period - The period.
 * @returns The range, or `null` for All, which has no limit.
 *
 * @example
 * ```ts
 * rangeOfPeriod('month') // => { from: '2026-12-01', before: '2027-01-01' }
 * ```
 */
export function rangeOfPeriod(period: PeriodId): DayRange | null {
  // Each period is a half-open range of days
  switch (period) {
    case 'all':
      return null
    case 'week':
      return {
        from: startOfWeek(TODAY),
        before: addDays(startOfWeek(TODAY), 7),
      }
    case 'month':
      return { from: startOfMonth(TODAY), before: addMonths(TODAY, 1) }
    case 'year':
      return {
        from: `${TODAY.slice(0, 4)}-01-01`,
        before: `${String(Number(TODAY.slice(0, 4)) + 1)}-01-01`,
      }
    case 'last30':
      return { from: addDays(TODAY, -29), before: addDays(TODAY, 1) }
  }
}

/**
 * Finds the range of days a navigator shows: the week or the month its anchor day is in.
 *
 * @param state - The navigator's state.
 * @returns The range.
 *
 * @example
 * ```ts
 * rangeOfNavigator({ span: 'week', anchor: '2026-12-09', category: 'all' }) // => { from: '2026-12-07', before: '2026-12-14' }
 * ```
 */
export function rangeOfNavigator(state: NavigatorState): DayRange {
  // A week starts on its Monday, and a month on its first day
  return state.span === 'week'
    ? {
        from: startOfWeek(state.anchor),
        before: addDays(startOfWeek(state.anchor), 7),
      }
    : { from: startOfMonth(state.anchor), before: addMonths(state.anchor, 1) }
}

/**
 * Lists the jobs inside a range of days and of a category, newest first.
 *
 * @param range - The range, or `null` for no limit.
 * @param category - The category, or `all`.
 * @returns The jobs that match both, newest first.
 *
 * @example
 * ```ts
 * jobsIn(rangeOfPeriod('week'), 'garden').length // => 2
 * ```
 */
export function jobsIn(
  range: DayRange | null,
  category: CategoryChoice,
): readonly Job[] {
  return JOBS.filter(
    (job) =>
      (range === null ||
        (job.doneOn >= range.from && job.doneOn < range.before)) &&
      (category === 'all' || job.category === category),
  ).toSorted((first, second) =>
    `${second.doneOn}${second.doneAt}`.localeCompare(
      `${first.doneOn}${first.doneAt}`,
    ),
  )
}

/**
 * Lists the jobs a period and category show.
 *
 * @param state - The period and the category.
 * @returns The jobs that match, newest first.
 *
 * @example
 * ```ts
 * jobsOf({ period: 'month', category: 'all' }).length // => 10
 * ```
 */
export function jobsOf(state: FilterState): readonly Job[] {
  return jobsIn(rangeOfPeriod(state.period), state.category)
}

/**
 * Tells whether a filter is in force: a period or a category other than All.
 *
 * @param state - The period and the category.
 * @returns How many of the two are narrowing the list.
 *
 * @example
 * ```ts
 * activeCountOf({ period: 'month', category: 'all' }) // => 1
 * ```
 */
export function activeCountOf(state: FilterState): number {
  return (state.period === 'all' ? 0 : 1) + (state.category === 'all' ? 0 : 1)
}

/**
 * Writes the label of a category choice.
 *
 * @param category - The choice.
 * @returns `All categories`, or the category's name.
 *
 * @example
 * ```ts
 * categoryLabelOf('garden') // => 'Garden'
 * ```
 */
export function categoryLabelOf(category: CategoryChoice): string {
  return (
    CATEGORIES.find((candidate) => candidate.id === category)?.label ??
    'All categories'
  )
}

/**
 * Writes a count of finished jobs, with the right noun.
 *
 * @param count - How many.
 * @returns `1 win`, `6 wins`.
 *
 * @example
 * ```ts
 * winsIn(6) // => '6 wins'
 * ```
 */
export function winsIn(count: number): string {
  return `${String(count)} ${count === 1 ? 'win' : 'wins'}`
}

/** The names of the weekdays, Sunday first, as `Date.getUTCDay` counts them. */
const WEEKDAYS: readonly string[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

/**
 * Writes a day for the heading of a group of jobs.
 *
 * @param day - The day, as `YYYY-MM-DD`.
 * @returns The weekday, the day of the month, the month and the year.
 *
 * @example
 * ```ts
 * dayLabelOf('2026-12-09') // => 'Wednesday, 9 December 2026'
 * ```
 */
export function dayLabelOf(day: string): string {
  const weekday = WEEKDAYS[dateOf(day).getUTCDay()] ?? ''
  const month = MONTHS[Number(day.slice(5, 7)) - 1] ?? ''
  return `${weekday}, ${String(Number(day.slice(8)))} ${month} ${day.slice(0, 4)}`
}

/** The names of the months, for a navigator's label. */
const MONTHS: readonly string[] = [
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

/**
 * Writes the label of what a navigator shows: `December 2026`, or `7 Dec to 13 Dec 2026` for a week.
 *
 * @param state - The navigator's state.
 * @returns The label.
 *
 * @example
 * ```ts
 * navigatorLabelOf({ span: 'month', anchor: '2026-12-09', category: 'all' }) // => 'December 2026'
 * ```
 */
export function navigatorLabelOf(state: NavigatorState): string {
  const range = rangeOfNavigator(state)
  const monthName = MONTHS[Number(range.from.slice(5, 7)) - 1] ?? ''
  // A month is named, and a week is its first and last day
  if (state.span === 'month') {
    return `${monthName} ${range.from.slice(0, 4)}`
  }
  const last = addDays(range.before, -1)
  const lastMonth = (MONTHS[Number(last.slice(5, 7)) - 1] ?? '').slice(0, 3)
  return `${String(Number(range.from.slice(8)))} ${monthName.slice(0, 3)} to ${String(Number(last.slice(8)))} ${lastMonth} ${last.slice(0, 4)}`
}

/**
 * Steps a navigator one week or one month back or forward, or back to today.
 *
 * @param state - The navigator's state.
 * @param move - `-1` for the one before, `1` for the one after, `0` for the one that holds today.
 * @returns The state after.
 *
 * @example
 * ```ts
 * stepNavigator({ span: 'month', anchor: '2026-12-09', category: 'all' }, -1).anchor // => '2026-11-01'
 * ```
 */
export function stepNavigator(
  state: NavigatorState,
  move: -1 | 0 | 1,
): NavigatorState {
  // Today is a move of its own: it ignores what was shown
  if (move === 0) {
    return { ...state, anchor: TODAY }
  }
  return {
    ...state,
    anchor:
      state.span === 'week'
        ? addDays(state.anchor, move * 7)
        : addMonths(state.anchor, move),
  }
}
