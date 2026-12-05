import {
  angleOfHour,
  angleOfMinute,
  hourOfAngle,
  minuteOfAngle,
  nearestEquivalentAngle,
} from './dial-geometry.ts'

/** Before noon or after. */
export type Period = 'AM' | 'PM'

/** The two steps of the picker: the hour first, then the minute. */
export type Step = 'hour' | 'minute'

/** A time of day as the face and the fields show it. */
interface ClockTime {
  /** The hour, from 1 to 12. */
  readonly hour: number
  /** The minute, from 0 to 59. */
  readonly minute: number
  /** Before noon or after. */
  readonly period: Period
}

/** The first hour of the day (24-hour clock) that a time may start in: the made-up desk opens at 7. */
const OPENS_AT_HOUR = 7

/** The last hour of the day (24-hour clock) that a time may start in: the made-up desk takes bookings until 23:59. */
const LAST_HOUR = 23

/** The words that tell a reader which hours are closed, shown under the face. */
export const CLOSED_HOURS_NOTE =
  'Bookings run from 7:00 AM to 11:59 PM. Struck-out hours are closed.'

/**
 * Turns an hour of the face into the hour of a 24-hour day.
 *
 * @param hour - The hour, from 1 to 12.
 * @param period - Before noon or after.
 * @returns The hour from 0 to 23.
 *
 * @example
 * ```ts
 * hourOf24(12, 'AM') // => 0
 * ```
 */
export function hourOf24(hour: number, period: Period): number {
  return (hour % 12) + (period === 'PM' ? 12 : 0)
}

/**
 * Tells whether a booking can start in an hour.
 *
 * @param hour - The hour, from 1 to 12.
 * @param period - Before noon or after.
 * @returns Whether the made-up desk is open in that hour.
 *
 * @example
 * ```ts
 * isHourOpen(6, 'AM') // => false
 * ```
 */
export function isHourOpen(hour: number, period: Period): boolean {
  const hourOfDay = hourOf24(hour, period)
  return hourOfDay >= OPENS_AT_HOUR && hourOfDay <= LAST_HOUR
}

/**
 * Wraps an hour round the face, so that going on from 12 comes to 1 and back from 1 comes to 12.
 *
 * @param hour - Any whole number.
 * @returns The hour, from 1 to 12.
 */
function wrapHour(hour: number): number {
  return ((((hour - 1) % 12) + 12) % 12) + 1
}

/**
 * Finds the open hour nearest to an hour, looking one hour to either side before two and so on.
 *
 * @param hour - The hour to start from, from 1 to 12.
 * @param period - Before noon or after.
 * @returns The hour itself when it is open, else the nearest open one; the hour itself when none is open.
 *
 * @example
 * ```ts
 * nearestOpenHour(3, 'AM') // => 7
 * ```
 */
export function nearestOpenHour(hour: number, period: Period): number {
  // Wider and wider, until an hour is open
  for (let distance = 0; distance <= 6; distance += 1) {
    const candidates = [wrapHour(hour + distance), wrapHour(hour - distance)]
    const open = candidates.find((candidate) => isHourOpen(candidate, period))
    // The nearest open hour found
    if (open !== undefined) {
      return open
    }
  }
  return hour
}

/**
 * Finds the next open hour in a direction, wrapping round the face.
 *
 * @param hour - The hour to start from, from 1 to 12.
 * @param period - Before noon or after.
 * @param direction - 1 to go on, -1 to go back.
 * @returns The next open hour in that direction; the hour itself when none is.
 *
 * @example
 * ```ts
 * nextOpenHour(11, 'AM', 1) // => 7
 * ```
 */
export function nextOpenHour(
  hour: number,
  period: Period,
  direction: 1 | -1,
): number {
  // Each hour round the face in turn, until one is open
  for (let distance = 1; distance <= 12; distance += 1) {
    const candidate = wrapHour(hour + direction * distance)
    // The first open hour in that direction
    if (isHourOpen(candidate, period)) {
      return candidate
    }
  }
  return hour
}

/**
 * Writes a time the way a reader says it.
 *
 * @param time - The time.
 * @returns The time as `9:05 AM`.
 *
 * @example
 * ```ts
 * wordsOfTime({ hour: 9, minute: 5, period: 'AM' }) // => '9:05 AM'
 * ```
 */
export function wordsOfTime(time: ClockTime): string {
  return `${String(time.hour)}:${String(time.minute).padStart(2, '0')} ${time.period}`
}

/** What the picker holds. */
export interface PickerState {
  /** The time on the fields and the face. */
  readonly time: ClockTime
  /** Which of the two the face sets now. */
  readonly step: Step
  /** The angle the hand is drawn at, kept whole (it may pass 360) so that it turns the short way. */
  readonly handAngle: number
  /** Whether a pointer is down on the face. */
  readonly isDragging: boolean
  /** What the hour field shows: what was typed, or the hour. */
  readonly hourText: string
  /** What the minute field shows: what was typed, or the minute. */
  readonly minuteText: string
  /** The field that holds text that is no time, or `null`. */
  readonly invalidField: Step | null
  /** Whether the last pick was refused, because the desk is closed in the hour. */
  readonly isRefused: boolean
  /** The sentence the live region says: what the last move did. */
  readonly message: string
}

/** What a reader does to the picker. */
export type PickerAction =
  | { readonly type: 'pick'; readonly step: Step; readonly value: number }
  | { readonly type: 'step'; readonly step: Step }
  | { readonly type: 'drag'; readonly isDragging: boolean }
  | { readonly type: 'release' }
  | { readonly type: 'period'; readonly period: Period }
  | {
      readonly type: 'type'
      readonly field: Step
      readonly text: string
    }
  | { readonly type: 'tidy' }
  | { readonly type: 'confirm' }

/**
 * Gives the angle the hand points at for a step of a time.
 *
 * @param time - The time.
 * @param step - Which of the two the face sets.
 * @returns The angle in degrees, from 0 up to but not including 360.
 */
function angleOfStep(time: ClockTime, step: Step): number {
  return step === 'hour' ? angleOfHour(time.hour) : angleOfMinute(time.minute)
}

/**
 * Writes the fields' text for a time: the hour as it is, the minute with two digits.
 *
 * @param time - The time.
 * @returns The text of both fields.
 */
function textOfTime(time: ClockTime): {
  readonly hourText: string
  readonly minuteText: string
} {
  return {
    hourText: String(time.hour),
    minuteText: String(time.minute).padStart(2, '0'),
  }
}

/**
 * The state the picker starts in: 9:30 AM, the hand on the hour.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialPickerState().time // => { hour: 9, minute: 30, period: 'AM' }
 * ```
 */
export function initialPickerState(): PickerState {
  const time: ClockTime = { hour: 9, minute: 30, period: 'AM' }
  return {
    time,
    step: 'hour',
    handAngle: angleOfHour(time.hour),
    isDragging: false,
    ...textOfTime(time),
    invalidField: null,
    isRefused: false,
    message: '',
  }
}

/**
 * Turns the face from the hour to the minute: the hand goes to the minute and the live region says the hour is set.
 *
 * @param state - The state, on the hour step.
 * @returns The state on the minute step.
 */
function moveToMinute(state: PickerState): PickerState {
  return {
    ...state,
    step: 'minute',
    handAngle: nearestEquivalentAngle(
      state.handAngle,
      angleOfMinute(state.time.minute),
    ),
    message: `Hour ${String(state.time.hour)} set. Now the minute.`,
  }
}

/**
 * Sets one part of the time, from the face, a key or a field, and turns the hand to it the short way round.
 *
 * @param state - The state before.
 * @param step - The part to set.
 * @param value - The hour (1 to 12) or the minute (0 to 59).
 * @returns The state after; the state before, with a message, for an hour the desk is closed in.
 */
function setPart(state: PickerState, step: Step, value: number): PickerState {
  // A closed hour is refused and the reader is told, so that the face never holds a time that cannot be booked
  if (step === 'hour' && !isHourOpen(value, state.time.period)) {
    return {
      ...state,
      isRefused: true,
      message: `${String(value)} ${state.time.period} is closed.`,
    }
  }
  const time: ClockTime =
    step === 'hour'
      ? { ...state.time, hour: value }
      : { ...state.time, minute: value }
  return {
    ...state,
    time,
    step,
    handAngle: nearestEquivalentAngle(state.handAngle, angleOfStep(time, step)),
    ...textOfTime(time),
    invalidField: null,
    isRefused: false,
    message: `${step === 'hour' ? 'Hour' : 'Minute'} ${step === 'hour' ? String(value) : String(value).padStart(2, '0')}.`,
  }
}

/**
 * Reads what was typed in a field: a whole number in the field's range, or nothing.
 *
 * @param field - The field.
 * @param text - What was typed.
 * @returns The number, or `null` when the text is no hour or minute.
 */
function numberOfText(field: Step, text: string): number | null {
  // Only digits make a number
  if (!/^\d{1,2}$/u.test(text)) {
    return null
  }
  const value = Number(text)
  const isInRange = field === 'hour' ? value >= 1 && value <= 12 : value <= 59
  return isInRange ? value : null
}

/**
 * Takes what was typed in a field: a good number sets the time, anything else is kept as typed and marked as wrong.
 *
 * @param state - The state before.
 * @param field - The field typed in.
 * @param text - What the field holds now.
 * @returns The state after.
 */
function typeInField(
  state: PickerState,
  field: Step,
  text: string,
): PickerState {
  const value = numberOfText(field, text)
  const keep = field === 'hour' ? { hourText: text } : { minuteText: text }
  // An empty field waits for what comes next, without an error
  if (text === '') {
    return { ...state, ...keep, step: field, invalidField: null, message: '' }
  }
  // Text that is no time is kept as typed, and the field says what it wants
  if (value === null) {
    return {
      ...state,
      ...keep,
      step: field,
      invalidField: field,
      message:
        field === 'hour'
          ? 'Type an hour from 1 to 12.'
          : 'Type a minute from 0 to 59.',
    }
  }
  const set = setPart(state, field, value)
  // A closed hour is kept as typed and marked, because the face refused it
  return set.isRefused
    ? { ...set, ...keep, invalidField: field }
    : { ...set, ...keep }
}

/**
 * Moves the picker on one step.
 *
 * The specimen's component runs it for every press, key and typed character.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * pickerReducer(initialPickerState(), { type: 'pick', step: 'hour', value: 3 }).time.hour // => 3
 * ```
 */
export function pickerReducer(
  state: PickerState,
  action: PickerAction,
): PickerState {
  // One case for each thing a reader can do
  switch (action.type) {
    case 'pick':
      return setPart(state, action.step, action.value)
    case 'step':
      return {
        ...state,
        step: action.step,
        handAngle: nearestEquivalentAngle(
          state.handAngle,
          angleOfStep(state.time, action.step),
        ),
      }
    case 'drag':
      return { ...state, isDragging: action.isDragging }
    case 'release': {
      const released = { ...state, isDragging: false }
      // Lifting the pointer after an hour that was accepted moves on to the minute
      return released.step === 'hour' && !released.isRefused
        ? moveToMinute(released)
        : released
    }
    case 'period': {
      const hour = nearestOpenHour(state.time.hour, action.period)
      const time: ClockTime = { ...state.time, hour, period: action.period }
      return {
        ...state,
        time,
        handAngle: nearestEquivalentAngle(
          state.handAngle,
          angleOfStep(time, state.step),
        ),
        ...textOfTime(time),
        invalidField: null,
        message:
          hour === state.time.hour
            ? `${action.period}.`
            : `${action.period}. Moved to ${String(hour)} because ${String(state.time.hour)} ${action.period} is closed.`,
      }
    }
    case 'type':
      return typeInField(state, action.field, action.text)
    case 'tidy':
      return {
        ...state,
        ...textOfTime(state.time),
        invalidField: null,
      }
    case 'confirm':
      // The hour is set: the face turns to the minute
      if (state.step === 'hour') {
        return moveToMinute(state)
      }
      return { ...state, message: `Time set to ${wordsOfTime(state.time)}.` }
  }
}

/**
 * Finds the value a step takes for the angle of the pointer.
 *
 * @param step - Which of the two the face sets.
 * @param angle - The pointer's angle round the face, as {@link angleOfPoint} gives it.
 * @returns The hour (1 to 12) or the minute (0 to 59) nearest to the angle.
 *
 * @example
 * ```ts
 * valueOfAngle('minute', 180) // => 30
 * ```
 */
export function valueOfAngle(step: Step, angle: number): number {
  return step === 'hour' ? hourOfAngle(angle) : minuteOfAngle(angle)
}

/** How far each stepping key moves the face: its direction, and how many hours or minutes it steps. */
const STEP_KEYS: Readonly<
  Record<
    string,
    {
      readonly direction: 1 | -1
      readonly hours: number
      readonly minutes: number
    }
  >
> = {
  ArrowRight: { direction: 1, hours: 1, minutes: 1 },
  ArrowUp: { direction: 1, hours: 1, minutes: 1 },
  ArrowLeft: { direction: -1, hours: 1, minutes: 1 },
  ArrowDown: { direction: -1, hours: 1, minutes: 1 },
  PageUp: { direction: 1, hours: 3, minutes: 5 },
  PageDown: { direction: -1, hours: 3, minutes: 5 },
}

/**
 * Finds the hour a key press gives the face on the hour step: the next open hour, once or three times, or an end of the
 * face (the first open hour counting up from 1, the last counting down from 12).
 *
 * @param key - The key's name.
 * @param time - The time on the face.
 * @returns The new hour, or `null` for a key the face does not take.
 */
function hourForKey(key: string, time: ClockTime): number | null {
  // The two ends of the face
  if (key === 'Home' || key === 'End') {
    return key === 'Home'
      ? nextOpenHour(12, time.period, 1)
      : nextOpenHour(1, time.period, -1)
  }
  const step = STEP_KEYS[key]
  // Not a key of the face
  if (step === undefined) {
    return null
  }
  return Array.from({ length: step.hours }).reduce<number>(
    (current) => nextOpenHour(current, time.period, step.direction),
    time.hour,
  )
}

/**
 * Finds the minute a key press gives the face on the minute step: one or five minutes on or back, wrapping round the
 * hour, or an end of the hour.
 *
 * @param key - The key's name.
 * @param minute - The minute on the face.
 * @returns The new minute, or `null` for a key the face does not take.
 */
function minuteForKey(key: string, minute: number): number | null {
  // The two ends of the hour
  if (key === 'Home' || key === 'End') {
    return key === 'Home' ? 0 : 59
  }
  const step = STEP_KEYS[key]
  // Not a key of the face
  if (step === undefined) {
    return null
  }
  return (minute + step.direction * step.minutes + 60) % 60
}

/**
 * Finds the value a key press gives the face. The arrows step by one (an hour skips the closed ones and wraps from 12
 * to 1), Page Up and Page Down step by three hours or five minutes, and Home and End go to the first and last value.
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param state - The picker's state.
 * @returns The new hour or minute, or `null` for a key the face does not take.
 *
 * @example
 * ```ts
 * valueForKey('ArrowRight', initialPickerState()) // => 10
 * ```
 */
export function valueForKey(key: string, state: PickerState): number | null {
  return state.step === 'hour'
    ? hourForKey(key, state.time)
    : minuteForKey(key, state.time.minute)
}
