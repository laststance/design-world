import {
  describeDay,
  isUnavailable,
  markOf,
  PRETEND_TODAY,
} from './calendar-model.ts'
import type { IsoDate, Selection } from './calendar-model.ts'

/** What a day's button carries: the words for assistive technology and the attributes its look reads. */
interface DayAttributes {
  /** `date` on today, so that a screen reader says it is the current date. */
  readonly 'aria-current'?: 'date'
  /** `true` on a day that cannot be chosen: the button stays on the keyboard's path but says it is off. */
  readonly 'aria-disabled'?: true
  /** The day's whole name: weekday, day, month, year, and what is true of it. */
  readonly 'aria-label': string
  /** Present on the chosen day and on each end of a range: the day fills. */
  readonly 'data-chosen'?: ''
  /** The day's date, which the grid finds the button to focus by. */
  readonly 'data-date': IsoDate
  /** Present on a day between the ends of a range: the day is tinted. */
  readonly 'data-in-range'?: ''
  /** Present on the day that has the keyboard, where the stage puts the reader's focus when it lets them in. */
  readonly 'data-specimen-start'?: ''
  /** Present on today: the day takes a ring. */
  readonly 'data-today'?: ''
  /** Present on a day that cannot be chosen: the day dims and is struck through. */
  readonly 'data-unavailable'?: ''
  /** 0 on the day that has the keyboard, the one tab stop of the grid, and -1 on every other. */
  readonly tabIndex: 0 | -1
}

/**
 * Works out what a day's button carries from the day, the day that has the keyboard and what is chosen. The grid spreads
 * it on each button, so that every look and every word of a day comes from one place.
 *
 * {@link DayCell} calls it for each day of the month on the screen.
 *
 * @param date - The day.
 * @param focusDate - The day that has the keyboard.
 * @param selection - What is chosen.
 * @returns The attributes of the day's button.
 *
 * @example
 * ```ts
 * dayAttributes('2026-12-09', '2026-12-09', { kind: 'none' })['data-today'] // => ''
 * ```
 */
export function dayAttributes(
  date: IsoDate,
  focusDate: IsoDate,
  selection: Selection,
): DayAttributes {
  const mark = markOf(selection, date)
  const isToday = date === PRETEND_TODAY
  const isClosed = isUnavailable(date)
  const hasKeyboard = date === focusDate
  return {
    'aria-current': isToday ? 'date' : undefined,
    'aria-disabled': isClosed ? true : undefined,
    'aria-label': describeDay(date),
    'data-chosen': mark === 'cap' ? '' : undefined,
    'data-date': date,
    'data-in-range': mark === 'inside' ? '' : undefined,
    'data-specimen-start': hasKeyboard ? '' : undefined,
    'data-today': isToday ? '' : undefined,
    'data-unavailable': isClosed ? '' : undefined,
    tabIndex: hasKeyboard ? 0 : -1,
  }
}
