import { expect, test } from 'vitest'

import {
  clearSegment,
  emptyTime,
  endTyping,
  formatMinutes,
  jumpSegment,
  limitsOf,
  minutesOf,
  missingOf,
  neighbourOf,
  parseClock,
  phaseOf,
  rangeProblemOf,
  segmentsOf,
  spinValueOf,
  stepSegment,
  switchCycle,
  textOf,
  timeFromMinutes,
  typeDigit,
  typePeriod,
  valueOf,
} from './time-model.ts'
import type { SegmentName, TimeState } from './time-model.ts'

/** The range the specimen allows: 9:00 AM to 5:30 PM. */
const OFFICE_HOURS = { min: 540, max: 1050 }

/**
 * Types a run of digits into a segment, the way a person does, and follows the focus the way the field does: a full
 * segment moves on to the next one.
 *
 * @param start - The field before.
 * @param digits - The digits, in the order typed.
 * @param first - The segment the typing starts in.
 * @returns The field after, and the segment focus is in.
 */
function typeRun(
  start: TimeState,
  digits: string,
  first: SegmentName,
): { state: TimeState; segment: SegmentName } {
  let state = start
  let segment = first
  // Each digit is typed in turn
  for (const digit of digits) {
    const result = typeDigit(state, segment, digit)
    state = result.state
    // A full segment moves focus on, if there is a segment after it
    if (result.advance) {
      segment = neighbourOf(state.cycle, segment, 'next') ?? segment
    }
  }
  return { state, segment }
}

test('a 12-hour clock has three segments and a 24-hour clock two, in the order they stand', () => {
  // Arrange
  const twelveHourClock = 12
  const twentyFourHourClock = 24

  // Act
  const twelve = segmentsOf(twelveHourClock)
  const twentyFour = segmentsOf(twentyFourHourClock)

  // Assert
  expect(twelve).toEqual(['hour', 'minute', 'period'])
  expect(twentyFour).toEqual(['hour', 'minute'])
})

test('the hour is 1 to 12 on a 12-hour clock and 0 to 23 on a 24-hour one, and a minute is 0 to 59 on both', () => {
  // Arrange
  const twelveHourClock = 12
  const twentyFourHourClock = 24

  // Act
  const limits = [
    limitsOf(twelveHourClock, 'hour'),
    limitsOf(twentyFourHourClock, 'hour'),
    limitsOf(twelveHourClock, 'minute'),
    limitsOf(twentyFourHourClock, 'minute'),
  ]

  // Assert
  expect(limits).toEqual([
    { min: 1, max: 12 },
    { min: 0, max: 23 },
    { min: 0, max: 59 },
    { min: 0, max: 59 },
  ])
})

test('an empty field has nothing entered, shows two dashes in each segment and writes no value', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const texts = segmentsOf(12).map((segment) => textOf(field, segment))

  // Assert
  expect(texts).toEqual(['--', '--', '--'])
  expect(valueOf(field)).toBeNull()
  expect(minutesOf(field)).toBeNull()
  expect(missingOf(field)).toEqual(['hour', 'minute', 'period'])
})

test('a time of day is written on a 12-hour clock with 12 for midnight and noon, and on a 24-hour clock as it is', () => {
  // Arrange
  const midnight = timeFromMinutes(0, 12)
  const noon = timeFromMinutes(720, 12)
  const afternoon = timeFromMinutes(870, 12)
  const lateNight = timeFromMinutes(1439, 24)

  // Act
  const written = [midnight, noon, afternoon, lateNight].map(valueOf)

  // Assert
  expect([midnight.hour, midnight.period]).toEqual([12, 'AM'])
  expect([noon.hour, noon.period]).toEqual([12, 'PM'])
  expect([afternoon.hour, afternoon.minute, afternoon.period]).toEqual([
    2,
    30,
    'PM',
  ])
  expect(written).toEqual(['00:00', '12:00', '14:30', '23:59'])
})

test('the value is always 24-hour text, whichever clock the field shows', () => {
  // Arrange
  const twelve = timeFromMinutes(1005, 12)
  const twentyFour = timeFromMinutes(1005, 24)

  // Act
  const values = [valueOf(twelve), valueOf(twentyFour)]

  // Assert
  expect(values).toEqual(['16:45', '16:45'])
})

test('a field with a part still empty has no value and says which parts are missing', () => {
  // Arrange
  const hourOnly = { ...emptyTime(12), hour: 9 }
  const noPeriod = { ...emptyTime(12), hour: 9, minute: 30 }
  const twentyFourNoMinute = { ...emptyTime(24), hour: 9 }

  // Act
  const results = [hourOnly, noPeriod, twentyFourNoMinute].map((field) => [
    valueOf(field),
    missingOf(field),
  ])

  // Assert
  expect(results).toEqual([
    [null, ['minute', 'period']],
    [null, ['period']],
    [null, ['minute']],
  ])
})

test('a time is written for people as 2:30 PM on a 12-hour clock and 14:30 on a 24-hour one', () => {
  // Arrange
  const nineOClock = 540
  const halfPastTwo = 870

  // Act
  const texts = [
    formatMinutes(nineOClock, 12),
    formatMinutes(halfPastTwo, 12),
    formatMinutes(nineOClock, 24),
    formatMinutes(halfPastTwo, 24),
  ]

  // Assert
  expect(texts).toEqual(['9:00 AM', '2:30 PM', '09:00', '14:30'])
})

test('a segment shows its number with two digits, its period as it is, and a number being typed as typed', () => {
  // Arrange
  const field = timeFromMinutes(545, 12)
  const typing = typeDigit(emptyTime(24), 'hour', '0').state

  // Act
  const texts = [
    textOf(field, 'hour'),
    textOf(field, 'minute'),
    textOf(field, 'period'),
    textOf(typing, 'hour'),
    textOf(typing, 'minute'),
  ]

  // Assert
  expect(texts).toEqual(['09', '05', 'AM', '00', '--'])
})

test('a spinbutton reports its range, its number and the words for it, and an empty one says Empty', () => {
  // Arrange
  const filled = timeFromMinutes(870, 12)
  const empty = emptyTime(12)

  // Act
  const results = [
    spinValueOf(filled, 'hour'),
    spinValueOf(filled, 'minute'),
    spinValueOf(filled, 'period'),
    spinValueOf(empty, 'hour'),
    spinValueOf(empty, 'period'),
  ]

  // Assert
  expect(results).toEqual([
    { min: 1, max: 12, now: 2, text: '2' },
    { min: 0, max: 59, now: 30, text: '30' },
    { min: 0, max: 1, now: 1, text: 'PM' },
    { min: 1, max: 12, now: undefined, text: 'Empty' },
    { min: 0, max: 1, now: undefined, text: 'Empty' },
  ])
})

test('a 9 typed into the hour of a 12-hour clock fills it and moves on, because no second digit could follow', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const result = typeDigit(field, 'hour', '9')

  // Assert
  expect(result.state.hour).toBe(9)
  expect(result.advance).toBe(true)
  expect(result.state.buffer).toBe('')
})

test('a 1 typed into the hour of a 12-hour clock waits for a second digit, and a 2 after it makes 12 and moves on', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const first = typeDigit(field, 'hour', '1')
  const second = typeDigit(first.state, 'hour', '2')

  // Assert
  expect(first.state.hour).toBe(1)
  expect(first.advance).toBe(false)
  expect(textOf(first.state, 'hour')).toBe('01')
  expect(second.state.hour).toBe(12)
  expect(second.advance).toBe(true)
})

test('a 3 typed after a 1 on a 12-hour clock cannot make 13, so it starts a new hour of 3', () => {
  // Arrange
  const afterOne = typeDigit(emptyTime(12), 'hour', '1').state

  // Act
  const result = typeDigit(afterOne, 'hour', '3')

  // Assert
  expect(result.state.hour).toBe(3)
  expect(result.advance).toBe(true)
})

test('a 0 typed into the hour of a 12-hour clock is no hour yet, and the digit after it makes 05', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const first = typeDigit({ ...field, hour: 7 }, 'hour', '0')
  const second = typeDigit(first.state, 'hour', '5')

  // Assert
  expect(first.state.hour).toBeNull()
  expect(first.advance).toBe(false)
  expect(textOf(first.state, 'hour')).toBe('00')
  expect(second.state.hour).toBe(5)
  expect(second.advance).toBe(true)
})

test('two zeros in a row on a 12-hour clock start again, so the third digit is the hour', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const { state } = typeRun(field, '005', 'hour')

  // Assert
  expect(state.hour).toBe(5)
})

test('a 0 typed into the hour of a 24-hour clock is the hour 0 and waits for a second digit', () => {
  // Arrange
  const field = emptyTime(24)

  // Act
  const first = typeDigit(field, 'hour', '0')
  const second = typeDigit(first.state, 'hour', '8')

  // Assert
  expect(first.state.hour).toBe(0)
  expect(first.advance).toBe(false)
  expect(second.state.hour).toBe(8)
  expect(second.advance).toBe(true)
})

test('on a 24-hour clock 2 then 5 cannot make 25, so the 5 starts a new hour, and 2 then 3 makes 23', () => {
  // Arrange
  const field = emptyTime(24)

  // Act
  const tooFar = typeRun(field, '25', 'hour')
  const late = typeRun(field, '23', 'hour')

  // Assert
  expect(tooFar.state.hour).toBe(5)
  expect(late.state.hour).toBe(23)
})

test('a 6 typed into the minute fills it and moves on, and a 5 waits for a second digit', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const six = typeDigit(field, 'minute', '6')
  const five = typeDigit(field, 'minute', '5')
  const fifty = typeDigit(five.state, 'minute', '9')

  // Assert
  expect(six.state.minute).toBe(6)
  expect(six.advance).toBe(true)
  expect(five.state.minute).toBe(5)
  expect(five.advance).toBe(false)
  expect(fifty.state.minute).toBe(59)
  expect(fifty.advance).toBe(true)
})

test('typing 0930 on a 12-hour clock fills the hour, then the minute, and leaves the period for a letter', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const { state, segment } = typeRun(field, '0930', 'hour')
  const withPeriod = typePeriod(state, 'p')

  // Assert
  expect(state.hour).toBe(9)
  expect(state.minute).toBe(30)
  expect(segment).toBe('period')
  expect(valueOf(withPeriod)).toBe('21:30')
})

test('digits typed into one segment do not carry over to another: the buffer belongs to the segment it was typed in', () => {
  // Arrange
  const afterOne = typeDigit(emptyTime(12), 'hour', '1').state

  // Act
  const result = typeDigit(afterOne, 'minute', '5')

  // Assert
  expect(result.state.minute).toBe(5)
  expect(result.state.hour).toBe(1)
})

test('a period takes no digits', () => {
  // Arrange
  const field = timeFromMinutes(870, 12)

  // Act
  const result = typeDigit(field, 'period', '5')

  // Assert
  expect(result.state).toBe(field)
  expect(result.advance).toBe(false)
})

test('the letters A and P set AM and PM in either letter case, and any other letter changes nothing', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const am = typePeriod(field, 'a')
  const pm = typePeriod(field, 'P')
  const other = typePeriod(field, 'x')

  // Assert
  expect(am.period).toBe('AM')
  expect(pm.period).toBe('PM')
  expect(other).toBe(field)
})

test('ArrowUp and ArrowDown step the hour and wrap round on both clocks without touching the period', () => {
  // Arrange
  const twelve = { ...timeFromMinutes(690, 12) }
  const midnight = timeFromMinutes(0, 24)

  // Act
  const up = stepSegment(twelve, 'hour', 1)
  const upAgain = stepSegment(up, 'hour', 1)
  const downFromOne = stepSegment({ ...twelve, hour: 1 }, 'hour', -1)
  const down24 = stepSegment(midnight, 'hour', -1)
  const up24 = stepSegment({ ...midnight, hour: 23 }, 'hour', 1)

  // Assert
  expect([up.hour, upAgain.hour, up.period]).toEqual([12, 1, 'AM'])
  expect(downFromOne.hour).toBe(12)
  expect(down24.hour).toBe(23)
  expect(up24.hour).toBe(0)
})

test('the minute steps and wraps from 59 to 0 without carrying into the hour', () => {
  // Arrange
  const field = { ...timeFromMinutes(599, 24) }

  // Act
  const up = stepSegment(field, 'minute', 1)
  const down = stepSegment({ ...field, minute: 0 }, 'minute', -1)
  const bigStep = stepSegment({ ...field, minute: 50 }, 'minute', 15)

  // Assert
  expect([up.hour, up.minute]).toEqual([9, 0])
  expect(down.minute).toBe(59)
  expect(bigStep.minute).toBe(5)
})

test('an empty segment steps up to its least and down to its greatest', () => {
  // Arrange
  const twelve = emptyTime(12)
  const twentyFour = emptyTime(24)

  // Act
  const results = [
    stepSegment(twelve, 'hour', 1).hour,
    stepSegment(twelve, 'hour', -1).hour,
    stepSegment(twentyFour, 'hour', 1).hour,
    stepSegment(twentyFour, 'hour', -1).hour,
    stepSegment(twelve, 'minute', 1).minute,
    stepSegment(twelve, 'minute', -1).minute,
  ]

  // Assert
  expect(results).toEqual([1, 12, 0, 23, 0, 59])
})

test('the period flips between AM and PM on a step either way, and an empty one starts at AM going up and PM going down', () => {
  // Arrange
  const am = timeFromMinutes(0, 12)
  const empty = emptyTime(12)

  // Act
  const flipped = stepSegment(am, 'period', 1)
  const flippedBack = stepSegment(flipped, 'period', -1)

  // Assert
  expect(flipped.period).toBe('PM')
  expect(flippedBack.period).toBe('AM')
  expect(stepSegment(empty, 'period', 1).period).toBe('AM')
  expect(stepSegment(empty, 'period', -1).period).toBe('PM')
})

test('a step ends the digits being typed', () => {
  // Arrange
  const typing = typeDigit(emptyTime(12), 'hour', '1').state

  // Act
  const stepped = stepSegment(typing, 'hour', 1)

  // Assert
  expect(stepped.buffer).toBe('')
  expect(stepped.hour).toBe(2)
})

test('Home and End jump a segment to its least and its greatest, and a period to AM and PM', () => {
  // Arrange
  const field = timeFromMinutes(870, 12)

  // Act
  const results = [
    jumpSegment(field, 'hour', 'min').hour,
    jumpSegment(field, 'hour', 'max').hour,
    jumpSegment(field, 'minute', 'min').minute,
    jumpSegment(field, 'minute', 'max').minute,
    jumpSegment(field, 'period', 'min').period,
    jumpSegment(field, 'period', 'max').period,
  ]

  // Assert
  expect(results).toEqual([1, 12, 0, 59, 'AM', 'PM'])
})

test('Backspace empties a segment and leaves the others', () => {
  // Arrange
  const field = timeFromMinutes(870, 12)

  // Act
  const noHour = clearSegment(field, 'hour')
  const noMinute = clearSegment(field, 'minute')
  const noPeriod = clearSegment(field, 'period')

  // Assert
  expect([noHour.hour, noHour.minute, noHour.period]).toEqual([null, 30, 'PM'])
  expect(noMinute.minute).toBeNull()
  expect(noPeriod.period).toBeNull()
  expect(valueOf(noMinute)).toBeNull()
})

test('ending the typing forgets pending digits and leaves a field without any as it is', () => {
  // Arrange
  const typing = typeDigit(emptyTime(24), 'minute', '5').state
  const resting = emptyTime(24)

  // Act
  const ended = endTyping(typing)

  // Assert
  expect(ended.buffer).toBe('')
  expect(ended.bufferSegment).toBeNull()
  expect(ended.minute).toBe(5)
  expect(endTyping(resting)).toBe(resting)
})

test('the neighbour of a segment is the one beside it, and there is none past the ends', () => {
  // Arrange
  const twelveHourClock = 12
  const twentyFourHourClock = 24

  // Act
  const results = [
    neighbourOf(twelveHourClock, 'hour', 'next'),
    neighbourOf(twelveHourClock, 'minute', 'next'),
    neighbourOf(twelveHourClock, 'period', 'next'),
    neighbourOf(twelveHourClock, 'hour', 'previous'),
    neighbourOf(twelveHourClock, 'period', 'previous'),
    neighbourOf(twentyFourHourClock, 'minute', 'next'),
  ]

  // Assert
  expect(results).toEqual(['minute', 'period', null, null, 'minute', null])
})

test('switching to the 24-hour clock keeps the time: 2:30 PM becomes 14:30, 12:05 AM becomes 00:05 and 12:00 PM stays 12:00', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)
  const justAfterMidnight = timeFromMinutes(5, 12)
  const noon = timeFromMinutes(720, 12)

  // Act
  const results = [afternoon, justAfterMidnight, noon].map(
    (field) => switchCycle(field, 24).state,
  )

  // Assert
  expect(results.map(valueOf)).toEqual(['14:30', '00:05', '12:00'])
  expect(results.map((field) => field.hour)).toEqual([14, 0, 12])
  expect(
    results.every((field) => field.cycle === 24 && field.period === null),
  ).toBe(true)
})

test('switching back to the 12-hour clock gives each hour its period', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 24)
  const midnight = timeFromMinutes(5, 24)
  const noon = timeFromMinutes(720, 24)

  // Act
  const results = [afternoon, midnight, noon].map(
    (field) => switchCycle(field, 12).state,
  )

  // Assert
  expect(results.map((field) => [field.hour, field.period])).toEqual([
    [2, 'PM'],
    [12, 'AM'],
    [12, 'PM'],
  ])
  expect(results.map(valueOf)).toEqual(['14:30', '00:05', '12:00'])
})

test('an hour with no AM or PM cannot be placed on a 24-hour clock, so the switch empties it and says so', () => {
  // Arrange
  const field = { ...emptyTime(12), hour: 9, minute: 15 }

  // Act
  const result = switchCycle(field, 24)

  // Assert
  expect(result.clearedHour).toBe(true)
  expect(result.state.hour).toBeNull()
  expect(result.state.minute).toBe(15)
})

test('switching an empty field, a field with no hour, and a field already on the clock keeps what is there', () => {
  // Arrange
  const empty = emptyTime(12)
  const noHour = { ...emptyTime(12), minute: 45 }
  const already = timeFromMinutes(870, 24)

  // Act
  const toTwentyFour = switchCycle(empty, 24)
  const noHourToTwentyFour = switchCycle(noHour, 24)
  const noHourBack = switchCycle({ ...emptyTime(24), minute: 45 }, 12)
  const same = switchCycle(already, 24)

  // Assert
  expect(toTwentyFour.state).toEqual({
    cycle: 24,
    hour: null,
    minute: null,
    period: null,
    buffer: '',
    bufferSegment: null,
  })
  expect(toTwentyFour.clearedHour).toBe(false)
  expect(noHourToTwentyFour.state.minute).toBe(45)
  expect(noHourToTwentyFour.clearedHour).toBe(false)
  expect(noHourBack.state).toEqual({
    cycle: 12,
    hour: null,
    minute: 45,
    period: null,
    buffer: '',
    bufferSegment: null,
  })
  expect(same.state).toBe(already)
})

test('switching ends the digits being typed', () => {
  // Arrange
  const typing = typeDigit(timeFromMinutes(870, 12), 'hour', '1').state

  // Act
  const result = switchCycle(typing, 24)

  // Assert
  expect(result.state.buffer).toBe('')
})

test('a clock text reads two digits, a colon and two digits, and nothing else', () => {
  // Arrange
  const texts = [
    '09:30',
    '00:00',
    '23:59',
    '24:00',
    '09:60',
    '9:30',
    '0930',
    'ab:cd',
  ]

  // Act
  const minutes = texts.map(parseClock)

  // Assert
  expect(minutes).toEqual([570, 0, 1439, null, null, null, null, null])
})

test('a time before the range or after it says the range in words on the clock the field shows', () => {
  // Arrange
  const early = timeFromMinutes(495, 12)
  const late = timeFromMinutes(1080, 12)
  const earlyTwentyFour = timeFromMinutes(495, 24)

  // Act
  const problems = [early, late, earlyTwentyFour].map((field) =>
    rangeProblemOf(field, OFFICE_HOURS),
  )

  // Assert
  expect(problems).toEqual([
    'Choose a time from 9:00 AM to 5:30 PM.',
    'Choose a time from 9:00 AM to 5:30 PM.',
    'Choose a time from 09:00 to 17:30.',
  ])
})

test('a time at the edges of the range, a time inside it and an incomplete time have no problem', () => {
  // Arrange
  const atStart = timeFromMinutes(540, 12)
  const atEnd = timeFromMinutes(1050, 12)
  const inside = timeFromMinutes(870, 12)
  const incomplete = { ...emptyTime(12), hour: 8 }

  // Act
  const problems = [atStart, atEnd, inside, incomplete].map((field) =>
    rangeProblemOf(field, OFFICE_HOURS),
  )

  // Assert
  expect(problems).toEqual([null, null, null, null])
})

test('the phase is Empty, Partly filled, Filled or Invalid', () => {
  // Arrange
  const fields = [
    emptyTime(12),
    { ...emptyTime(12), hour: 9 },
    timeFromMinutes(870, 12),
    timeFromMinutes(495, 12),
    emptyTime(24),
    { ...emptyTime(24), minute: 5 },
  ]

  // Act
  const phases = fields.map((field) => phaseOf(field, OFFICE_HOURS))

  // Assert
  expect(phases).toEqual([
    'Empty',
    'Partly filled',
    'Filled',
    'Invalid',
    'Empty',
    'Partly filled',
  ])
})
