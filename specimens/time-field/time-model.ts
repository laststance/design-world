/** Which clock the field writes the time on: twelve hours with AM or PM, or twenty-four hours. */
export type HourCycle = 12 | 24

/** The editable parts of a time field. */
export type SegmentName = 'hour' | 'minute' | 'period'

/** The half of the day a 12-hour clock names. */
type Period = 'AM' | 'PM'

/**
 * What a time field holds: the hour, the minute and the period in the units of the clock it is on (an hour is 1 to 12 on
 * a 12-hour clock and 0 to 23 on a 24-hour one; the period only exists on the first), each empty until it is entered, and
 * the digits typed into the segment the reader is in and not yet finished.
 */
export interface TimeState {
  /** The clock the field is on. */
  readonly cycle: HourCycle
  /** The hour, or `null` while it is empty. */
  readonly hour: number | null
  /** The minute, 0 to 59, or `null` while it is empty. */
  readonly minute: number | null
  /** AM or PM on a 12-hour clock, or `null` while it is empty and always on a 24-hour clock. */
  readonly period: Period | null
  /** The digits typed into {@link bufferSegment} that have not yet filled it; `''` when none. */
  readonly buffer: string
  /** The segment the digits of {@link buffer} were typed into; `null` when {@link buffer} is empty. */
  readonly bufferSegment: SegmentName | null
}

/** The least and the greatest a segment's number takes. */
interface Limits {
  /** The least. */
  readonly min: number
  /** The greatest. */
  readonly max: number
}

/** What typing one digit did: the new state and whether the segment is full, so that the reader moves on. */
interface TypeResult {
  /** The state after the digit. */
  readonly state: TimeState
  /** Whether no further digit could fit in the segment: focus goes to the next one. */
  readonly advance: boolean
}

/** What switching the clock did: the new state and whether the hour had to be dropped. */
interface SwitchResult {
  /** The state on the new clock. */
  readonly state: TimeState
  /** Whether the hour was emptied because it had no AM or PM to place it on a 24-hour clock. */
  readonly clearedHour: boolean
}

/** The minutes in one hour, and the hours in half a day: the sizes the segments wrap at. */
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24
const HOURS_ON_A_12_HOUR_CLOCK = 12

/** The most digits a segment takes. */
const MAX_DIGITS = 2

/**
 * Lists the segments of a clock in the order they stand and are tabbed through.
 *
 * The field draws one segment for each, and the keys move between them.
 *
 * @param cycle - The clock.
 * @returns Hour and minute, and the period on a 12-hour clock.
 *
 * @example
 * ```ts
 * segmentsOf(12) // => ['hour', 'minute', 'period']
 * ```
 */
export function segmentsOf(cycle: HourCycle): readonly SegmentName[] {
  return cycle === 12 ? ['hour', 'minute', 'period'] : ['hour', 'minute']
}

/**
 * Gives the numbers an hour or a minute segment takes on a clock.
 *
 * Typing, stepping and the keys that jump to an end ask for them.
 *
 * @param cycle - The clock.
 * @param segment - The hour or the minute.
 * @returns The least and the greatest.
 *
 * @example
 * ```ts
 * limitsOf(12, 'hour') // => { min: 1, max: 12 }
 * limitsOf(24, 'hour') // => { min: 0, max: 23 }
 * ```
 */
export function limitsOf(cycle: HourCycle, segment: SegmentName): Limits {
  // A minute is the same on every clock
  if (segment === 'minute') {
    return { min: 0, max: MINUTES_PER_HOUR - 1 }
  }
  return cycle === 12
    ? { min: 1, max: HOURS_ON_A_12_HOUR_CLOCK }
    : { min: 0, max: HOURS_PER_DAY - 1 }
}

/**
 * Makes an empty field on a clock.
 *
 * The field starts from it when nothing is entered, and the Clear button returns to it.
 *
 * @param cycle - The clock.
 * @returns The state with nothing entered.
 *
 * @example
 * ```ts
 * emptyTime(12).hour // => null
 * ```
 */
export function emptyTime(cycle: HourCycle): TimeState {
  return {
    cycle,
    hour: null,
    minute: null,
    period: null,
    buffer: '',
    bufferSegment: null,
  }
}

/**
 * Makes a filled field from a time of day.
 *
 * The specimen starts its fields from times written as minutes after midnight, and the examples fill the field with it.
 *
 * @param minutesOfDay - Minutes after midnight, 0 to 1439.
 * @param cycle - The clock to write it on.
 * @returns The state.
 *
 * @example
 * ```ts
 * timeFromMinutes(870, 12) // => hour 2, minute 30, period 'PM'
 * ```
 */
export function timeFromMinutes(
  minutesOfDay: number,
  cycle: HourCycle,
): TimeState {
  const hour24 = Math.floor(minutesOfDay / MINUTES_PER_HOUR)
  const minute = minutesOfDay % MINUTES_PER_HOUR
  // A 24-hour clock writes the hour as it is
  if (cycle === 24) {
    return { ...emptyTime(24), hour: hour24, minute }
  }
  return {
    ...emptyTime(12),
    hour: hour24 % HOURS_ON_A_12_HOUR_CLOCK || HOURS_ON_A_12_HOUR_CLOCK,
    minute,
    period: hour24 >= HOURS_ON_A_12_HOUR_CLOCK ? 'PM' : 'AM',
  }
}

/**
 * Reads the time of day a field holds, as minutes after midnight.
 *
 * The range check, the written value and the clock switch ask for it.
 *
 * @param state - The field.
 * @returns The minutes, or `null` while a part is still empty.
 *
 * @example
 * ```ts
 * minutesOf({ ...emptyTime(12), hour: 12, minute: 5, period: 'AM' }) // => 5
 * ```
 */
export function minutesOf(state: TimeState): number | null {
  const { hour, minute, period, cycle } = state
  // Every part must be entered
  if (hour === null || minute === null || (cycle === 12 && period === null)) {
    return null
  }
  // On a 12-hour clock 12 AM is hour 0 and 12 PM is hour 12
  const hour24 =
    cycle === 12
      ? (hour % HOURS_ON_A_12_HOUR_CLOCK) +
        (period === 'PM' ? HOURS_ON_A_12_HOUR_CLOCK : 0)
      : hour
  return hour24 * MINUTES_PER_HOUR + minute
}

/**
 * Pads a number to two digits.
 *
 * The written value and the segments' text use it.
 *
 * @param value - The number.
 * @returns The number with a leading zero when it has one digit.
 */
function pad2(value: number): string {
  return String(value).padStart(MAX_DIGITS, '0')
}

/**
 * Writes the time a field holds the way a native time input does: 24-hour `HH:mm`, whatever clock the field shows.
 *
 * The page writes it under the field, as the value a form would send.
 *
 * @param state - The field.
 * @returns The text, or `null` while a part is still empty.
 *
 * @example
 * ```ts
 * valueOf(timeFromMinutes(870, 12)) // => '14:30'
 * ```
 */
export function valueOf(state: TimeState): string | null {
  const minutes = minutesOf(state)
  return minutes === null
    ? null
    : `${pad2(Math.floor(minutes / MINUTES_PER_HOUR))}:${pad2(minutes % MINUTES_PER_HOUR)}`
}

/**
 * Writes a time of day for people, on a clock.
 *
 * The range message and the live region use it.
 *
 * @param minutesOfDay - Minutes after midnight.
 * @param cycle - The clock.
 * @returns "2:30 PM" on a 12-hour clock, "14:30" on a 24-hour one.
 *
 * @example
 * ```ts
 * formatMinutes(540, 12) // => '9:00 AM'
 * formatMinutes(540, 24) // => '09:00'
 * ```
 */
export function formatMinutes(minutesOfDay: number, cycle: HourCycle): string {
  const state = timeFromMinutes(minutesOfDay, cycle)
  const minute = pad2(state.minute ?? 0)
  // A 24-hour clock pads its hour; a 12-hour one does not
  return cycle === 24
    ? `${pad2(state.hour ?? 0)}:${minute}`
    : `${String(state.hour)}:${minute} ${state.period ?? ''}`
}

/**
 * Lists the segments that are still empty.
 *
 * The readout under the field and the live region say what is missing.
 *
 * @param state - The field.
 * @returns The names of the empty segments, in the order they stand.
 *
 * @example
 * ```ts
 * missingOf({ ...emptyTime(12), hour: 9 }) // => ['minute', 'period']
 * ```
 */
export function missingOf(state: TimeState): SegmentName[] {
  return segmentsOf(state.cycle).filter((segment) => {
    // Each segment is empty when its own part is
    if (segment === 'hour') {
      return state.hour === null
    }
    return segment === 'minute' ? state.minute === null : state.period === null
  })
}

/**
 * Writes what a segment shows: its number with two digits, its period, or two dashes while it is empty. Digits typed and
 * not yet finished are shown as they are, padded.
 *
 * Each segment draws it.
 *
 * @param state - The field.
 * @param segment - The segment.
 * @returns The text.
 *
 * @example
 * ```ts
 * textOf(emptyTime(12), 'hour') // => '--'
 * ```
 */
export function textOf(state: TimeState, segment: SegmentName): string {
  // A segment with digits in it shows what was typed
  if (state.bufferSegment === segment && state.buffer !== '') {
    return state.buffer.padStart(MAX_DIGITS, '0')
  }
  // The period shows AM or PM
  if (segment === 'period') {
    return state.period ?? '--'
  }
  const value = segment === 'hour' ? state.hour : state.minute
  return value === null ? '--' : pad2(value)
}

/** What a spinbutton says about itself to assistive technology. */
export interface SpinValue {
  /** The least value. */
  readonly min: number
  /** The greatest value. */
  readonly max: number
  /** The current value, or `undefined` while the segment is empty. */
  readonly now: number | undefined
  /** The value in words: "9", "30", "PM" or "Empty". */
  readonly text: string
}

/**
 * Gives the values a segment's spinbutton reports: its range, its number and the words for it. A period counts AM as 0
 * and PM as 1.
 *
 * Each segment sets `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext` from it.
 *
 * @param state - The field.
 * @param segment - The segment.
 * @returns The values.
 *
 * @example
 * ```ts
 * spinValueOf(timeFromMinutes(870, 12), 'period') // => { min: 0, max: 1, now: 1, text: 'PM' }
 * ```
 */
export function spinValueOf(state: TimeState, segment: SegmentName): SpinValue {
  // The period is a two-way choice
  if (segment === 'period') {
    return {
      min: 0,
      max: 1,
      now: state.period === null ? undefined : Number(state.period === 'PM'),
      text: state.period ?? 'Empty',
    }
  }
  const { min, max } = limitsOf(state.cycle, segment)
  const value = segment === 'hour' ? state.hour : state.minute
  return {
    min,
    max,
    now: value ?? undefined,
    text: value === null ? 'Empty' : String(value),
  }
}

/**
 * Forgets the digits typed into a segment and not finished, so that the next digit starts a new number. The field does it
 * when focus leaves a segment, and every key but a digit does it too.
 *
 * @param state - The field.
 * @returns The same state when no digits are pending, else the state without them.
 *
 * @example
 * ```ts
 * endTyping(emptyTime(12)) // => the very same state
 * ```
 */
export function endTyping(state: TimeState): TimeState {
  // Nothing pending: the very same state, so that a caller does not render for nothing
  if (state.buffer === '') {
    return state
  }
  return { ...state, buffer: '', bufferSegment: null }
}

/**
 * Sets the hour or the minute of a field.
 *
 * The operations below call it.
 *
 * @param state - The field.
 * @param segment - The hour or the minute.
 * @param value - The new number, or `null` to empty it.
 * @returns The new state.
 */
function withNumber(
  state: TimeState,
  segment: SegmentName,
  value: number | null,
): TimeState {
  return segment === 'hour'
    ? { ...state, hour: value }
    : { ...state, minute: value }
}

/**
 * Types one digit into a segment. Digits that follow each other join into a number; a digit that cannot continue the
 * number (13 on a 12-hour clock) starts a new one. The segment is full, and the reader moves on, as soon as no further
 * digit could fit: two digits, or one that cannot be the first of two (a 6 in minutes, a 3 in hours).
 *
 * The segment's key handler calls it for each digit.
 *
 * @param state - The field.
 * @param segment - The segment the digit is typed into.
 * @param digit - One character, `'0'` to `'9'`.
 * @returns The new state and whether to move on. A period takes no digits.
 *
 * @example
 * ```ts
 * typeDigit(emptyTime(12), 'hour', '9') // => { state: hour 9, advance: true }
 * typeDigit(emptyTime(12), 'hour', '1') // => { state: hour 1 (typing), advance: false }
 * ```
 */
export function typeDigit(
  state: TimeState,
  segment: SegmentName,
  digit: string,
): TypeResult {
  // A period is typed with letters
  if (segment === 'period') {
    return { state: endTyping(state), advance: false }
  }
  const { min, max } = limitsOf(state.cycle, segment)
  const pending = state.bufferSegment === segment ? state.buffer : ''
  let buffer = `${pending}${digit}`
  // A number that is over the greatest, or still under the least with two digits, cannot go on: the digit starts a new one
  if (
    Number(buffer) > max ||
    (Number(buffer) < min && buffer.length >= MAX_DIGITS)
  ) {
    buffer = digit
  }
  const candidate = Number(buffer)
  // A number below the least (a 0 on a 12-hour clock) waits for its second digit and is no value yet
  if (candidate < min) {
    return {
      state: {
        ...withNumber(state, segment, null),
        buffer,
        bufferSegment: segment,
      },
      advance: false,
    }
  }
  const isFull = buffer.length >= MAX_DIGITS || candidate * 10 > max
  const next = withNumber(state, segment, candidate)
  // A full segment lets go of its digits, and the reader moves on
  if (isFull) {
    return {
      state: { ...next, buffer: '', bufferSegment: null },
      advance: true,
    }
  }
  return {
    state: { ...next, buffer, bufferSegment: segment },
    advance: false,
  }
}

/**
 * Types a letter into the period segment: A for AM and P for PM, in either letter case. Any other letter changes nothing.
 *
 * The period segment's key handler calls it.
 *
 * @param state - The field.
 * @param letter - One character.
 * @returns The new state.
 *
 * @example
 * ```ts
 * typePeriod(emptyTime(12), 'p').period // => 'PM'
 * ```
 */
export function typePeriod(state: TimeState, letter: string): TimeState {
  const upper = letter.toUpperCase()
  // Only A and P name a period
  if (upper === 'A') {
    return { ...endTyping(state), period: 'AM' }
  }
  return upper === 'P' ? { ...endTyping(state), period: 'PM' } : state
}

/**
 * Steps a segment up or down, wrapping round at its ends without carrying into the segment before it (59 minutes
 * becomes 0 minutes and the hour stays). An empty segment starts from the least when it steps up and from the greatest
 * when it steps down; a period flips between AM and PM, and an empty one becomes AM when it steps up and PM when it steps
 * down.
 *
 * ArrowUp and ArrowDown (by 1) and PageUp and PageDown (by a larger step) call it.
 *
 * @param state - The field.
 * @param segment - The segment.
 * @param delta - How far to step: positive up, negative down.
 * @returns The new state.
 *
 * @example
 * ```ts
 * stepSegment({ ...emptyTime(12), minute: 59 }, 'minute', 1).minute // => 0
 * ```
 */
export function stepSegment(
  state: TimeState,
  segment: SegmentName,
  delta: number,
): TimeState {
  const settled = endTyping(state)
  // A period has two values, so any step flips it
  if (segment === 'period') {
    // An empty period starts from the end the step points to
    if (settled.period === null) {
      return { ...settled, period: delta > 0 ? 'AM' : 'PM' }
    }
    return { ...settled, period: settled.period === 'AM' ? 'PM' : 'AM' }
  }
  const { min, max } = limitsOf(settled.cycle, segment)
  const current = segment === 'hour' ? settled.hour : settled.minute
  // An empty segment starts from an end
  if (current === null) {
    return withNumber(settled, segment, delta > 0 ? min : max)
  }
  const size = max - min + 1
  const wrapped = ((((current - min + delta) % size) + size) % size) + min
  return withNumber(settled, segment, wrapped)
}

/**
 * Sets a segment to the least or the greatest it takes: Home and End. For a period they are AM and PM.
 *
 * The segment's key handler calls it.
 *
 * @param state - The field.
 * @param segment - The segment.
 * @param edge - `'min'` or `'max'`.
 * @returns The new state.
 *
 * @example
 * ```ts
 * jumpSegment(emptyTime(24), 'hour', 'max').hour // => 23
 * ```
 */
export function jumpSegment(
  state: TimeState,
  segment: SegmentName,
  edge: 'min' | 'max',
): TimeState {
  const settled = endTyping(state)
  // A period's ends are AM and PM
  if (segment === 'period') {
    return { ...settled, period: edge === 'min' ? 'AM' : 'PM' }
  }
  const limits = limitsOf(settled.cycle, segment)
  return withNumber(settled, segment, edge === 'min' ? limits.min : limits.max)
}

/**
 * Empties a segment: Backspace and Delete.
 *
 * The segment's key handler calls it.
 *
 * @param state - The field.
 * @param segment - The segment.
 * @returns The new state.
 *
 * @example
 * ```ts
 * clearSegment(timeFromMinutes(870, 12), 'minute').minute // => null
 * ```
 */
export function clearSegment(
  state: TimeState,
  segment: SegmentName,
): TimeState {
  const settled = endTyping(state)
  // The period is emptied on its own
  if (segment === 'period') {
    return { ...settled, period: null }
  }
  return withNumber(settled, segment, null)
}

/**
 * Finds the segment next to another, for ArrowLeft, ArrowRight and the move after a full segment.
 *
 * The field focuses the segment it names.
 *
 * @param cycle - The clock.
 * @param segment - The segment focus is in.
 * @param direction - Which way.
 * @returns The neighbour, or `null` at the end of the field.
 *
 * @example
 * ```ts
 * neighbourOf(12, 'hour', 'next') // => 'minute'
 * neighbourOf(24, 'minute', 'next') // => null
 * ```
 */
export function neighbourOf(
  cycle: HourCycle,
  segment: SegmentName,
  direction: 'next' | 'previous',
): SegmentName | null {
  const segments = segmentsOf(cycle)
  const index = segments.indexOf(segment)
  return segments[direction === 'next' ? index + 1 : index - 1] ?? null
}

/**
 * Moves a field to the other clock and keeps the time. An hour with an AM or a PM goes to the 24-hour hour it names (12 AM
 * is 0, 12 PM is 12); an hour without one cannot be placed on a 24-hour clock and is emptied. Going back, the period comes
 * from the hour.
 *
 * The 24-hour switch calls it for the field.
 *
 * @param state - The field.
 * @param cycle - The clock to move to.
 * @returns The new state and whether the hour was emptied.
 *
 * @example
 * ```ts
 * switchCycle(timeFromMinutes(870, 12), 24).state.hour // => 14
 * ```
 */
export function switchCycle(state: TimeState, cycle: HourCycle): SwitchResult {
  const settled = endTyping(state)
  // The clock it is on already: nothing to convert
  if (settled.cycle === cycle) {
    return { state: settled, clearedHour: false }
  }
  const { hour, minute, period } = settled
  // To a 24-hour clock
  if (cycle === 24) {
    // An hour with no AM or PM has no place on the 24-hour clock
    if (hour !== null && period === null) {
      return {
        state: { ...emptyTime(24), minute },
        clearedHour: true,
      }
    }
    return {
      state: {
        ...emptyTime(24),
        hour:
          hour === null
            ? null
            : (hour % HOURS_ON_A_12_HOUR_CLOCK) +
              (period === 'PM' ? HOURS_ON_A_12_HOUR_CLOCK : 0),
        minute,
      },
      clearedHour: false,
    }
  }
  // To a 12-hour clock
  return {
    state: {
      ...emptyTime(12),
      hour:
        hour === null
          ? null
          : hour % HOURS_ON_A_12_HOUR_CLOCK || HOURS_ON_A_12_HOUR_CLOCK,
      minute,
      period:
        hour === null ? null : hour >= HOURS_ON_A_12_HOUR_CLOCK ? 'PM' : 'AM',
    },
    clearedHour: false,
  }
}

/**
 * Reads a `HH:mm` text into minutes after midnight.
 *
 * The specimen's allowed range is written that way, as the `min` and `max` of a native time input are.
 *
 * @param text - Two digits, a colon and two digits.
 * @returns The minutes, or `null` for any other text.
 *
 * @example
 * ```ts
 * parseClock('09:30') // => 570
 * parseClock('25:00') // => null
 * ```
 */
export function parseClock(text: string): number | null {
  const match = /^(\d{2}):(\d{2})$/u.exec(text)
  // Anything but two digits, a colon and two digits is no time
  if (match === null) {
    return null
  }
  const hour = Number(match[1])
  const minute = Number(match[2])
  return hour < HOURS_PER_DAY && minute < MINUTES_PER_HOUR
    ? hour * MINUTES_PER_HOUR + minute
    : null
}

/** The range a field allows, in minutes after midnight. */
export interface TimeRange {
  /** The earliest time. */
  readonly min: number
  /** The latest time. */
  readonly max: number
}

/**
 * Writes the sentence that says why a time is outside the allowed range.
 *
 * The field shows it under the segments and points to it.
 *
 * @param state - The field.
 * @param range - The earliest and the latest time.
 * @returns The sentence, or `null` while the time is incomplete or inside the range.
 *
 * @example
 * ```ts
 * rangeProblemOf(timeFromMinutes(495, 12), { min: 540, max: 1050 })
 * // => 'Choose a time from 9:00 AM to 5:30 PM.'
 * ```
 */
export function rangeProblemOf(
  state: TimeState,
  range: TimeRange,
): string | null {
  const minutes = minutesOf(state)
  // A time that is not complete cannot be outside the range yet
  if (minutes === null || (minutes >= range.min && minutes <= range.max)) {
    return null
  }
  return `Choose a time from ${formatMinutes(range.min, state.cycle)} to ${formatMinutes(range.max, state.cycle)}.`
}

/** The names of the states a field is in, as the status panel says them. */
type PhaseName = 'Empty' | 'Partly filled' | 'Filled' | 'Invalid'

/**
 * Names the state a field is in: nothing entered, some parts entered, all entered, or all entered and outside the range.
 *
 * The status panel shows it, and the end-to-end spec reads it.
 *
 * @param state - The field.
 * @param range - The earliest and the latest time.
 * @returns The state's name.
 *
 * @example
 * ```ts
 * phaseOf(emptyTime(12), { min: 540, max: 1050 }) // => 'Empty'
 * ```
 */
export function phaseOf(state: TimeState, range: TimeRange): PhaseName {
  const missing = missingOf(state)
  // Nothing entered
  if (missing.length === segmentsOf(state.cycle).length) {
    return 'Empty'
  }
  // Some parts entered
  if (missing.length > 0) {
    return 'Partly filled'
  }
  return rangeProblemOf(state, range) === null ? 'Filled' : 'Invalid'
}
