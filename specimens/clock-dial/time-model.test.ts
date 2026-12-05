import { expect, test } from 'vitest'

import {
  hourOf24,
  initialPickerState,
  isHourOpen,
  nearestOpenHour,
  nextOpenHour,
  pickerReducer,
  valueForKey,
  valueOfAngle,
  wordsOfTime,
} from './time-model.ts'
import type { PickerState } from './time-model.ts'

/**
 * Makes a state at a given time and step, for the tests that start from one.
 *
 * @param time - The hour, minute and period.
 * @param step - Which of the two the face sets.
 * @returns The state.
 */
function stateAt(
  time: PickerState['time'],
  step: PickerState['step'] = 'hour',
): PickerState {
  return { ...initialPickerState(), time, step }
}

test('turns an hour of the face into the hour of a 24-hour day', () => {
  // Arrange
  const cases = [
    [12, 'AM'],
    [1, 'AM'],
    [12, 'PM'],
    [11, 'PM'],
  ] as const

  // Act
  const hours = cases.map(([hour, period]) => hourOf24(hour, period))

  // Assert
  expect(hours).toEqual([0, 1, 12, 23])
})

test('the desk is closed from midnight to 7 AM and open for the rest of the day', () => {
  // Arrange
  const morning = [12, 6, 7, 11].map((hour) => isHourOpen(hour, 'AM'))
  const afternoon = [12, 1, 11].map((hour) => isHourOpen(hour, 'PM'))

  // Act
  const answers = [...morning, ...afternoon]

  // Assert
  expect(answers).toEqual([false, false, true, true, true, true, true])
})

test('finds the open hour nearest to a closed one, and keeps an open hour', () => {
  // Arrange
  const closedAtNight = nearestOpenHour(3, 'AM')
  const closedAtMidnight = nearestOpenHour(12, 'AM')

  // Act
  const open = nearestOpenHour(8, 'AM')

  // Assert
  expect(closedAtNight).toBe(7)
  expect(closedAtMidnight).toBe(11)
  expect(open).toBe(8)
})

test('the next open hour skips the closed ones and wraps round the face', () => {
  // Arrange
  const overTheClosedHours = nextOpenHour(11, 'AM', 1)
  const backOverThem = nextOpenHour(7, 'AM', -1)

  // Act
  const plain = nextOpenHour(8, 'AM', 1)
  const roundTheTop = nextOpenHour(11, 'PM', 1)

  // Assert
  expect(overTheClosedHours).toBe(7)
  expect(backOverThem).toBe(11)
  expect(plain).toBe(9)
  expect(roundTheTop).toBe(12)
})

test('writes a time as a reader says it', () => {
  // Arrange
  const time = { hour: 9, minute: 5, period: 'AM' } as const

  // Act
  const words = wordsOfTime(time)

  // Assert
  expect(words).toBe('9:05 AM')
})

test('starts at 9:30 AM on the hour step, with the hand on 9', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const facts = {
    time: state.time,
    step: state.step,
    handAngle: state.handAngle,
    hourText: state.hourText,
    minuteText: state.minuteText,
  }

  // Assert
  expect(facts).toEqual({
    time: { hour: 9, minute: 30, period: 'AM' },
    step: 'hour',
    handAngle: 270,
    hourText: '9',
    minuteText: '30',
  })
})

test('picking an hour sets it, turns the hand to it and writes it in the field', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const picked = pickerReducer(state, { type: 'pick', step: 'hour', value: 11 })

  // Assert
  expect(picked.time.hour).toBe(11)
  expect(picked.handAngle).toBe(330)
  expect(picked.hourText).toBe('11')
  expect(picked.message).toBe('Hour 11.')
})

test('picking 1 after 11 turns the hand across the top by 60 degrees, past 360, and not back round by 300', () => {
  // Arrange
  const evening = pickerReducer(initialPickerState(), {
    type: 'period',
    period: 'PM',
  })
  const atEleven = pickerReducer(evening, {
    type: 'pick',
    step: 'hour',
    value: 11,
  })

  // Act
  const atOne = pickerReducer(atEleven, {
    type: 'pick',
    step: 'hour',
    value: 1,
  })
  const backToEleven = pickerReducer(atOne, {
    type: 'pick',
    step: 'hour',
    value: 11,
  })

  // Assert
  expect(atEleven.handAngle).toBe(330)
  expect(atOne.handAngle).toBe(390)
  expect(backToEleven.handAngle).toBe(330)
})

test('picking an hour the desk is closed in changes nothing and says it is closed', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const refused = pickerReducer(state, { type: 'pick', step: 'hour', value: 3 })

  // Assert
  expect(refused.time).toBe(state.time)
  expect(refused.handAngle).toBe(state.handAngle)
  expect(refused.message).toBe('3 AM is closed.')
})

test('picking a minute sets it with two digits in the field', () => {
  // Arrange
  const state = stateAt({ hour: 9, minute: 30, period: 'AM' }, 'minute')

  // Act
  const picked = pickerReducer(state, {
    type: 'pick',
    step: 'minute',
    value: 5,
  })

  // Assert
  expect(picked.time.minute).toBe(5)
  expect(picked.minuteText).toBe('05')
  expect(picked.message).toBe('Minute 05.')
})

test('picking minute 5 after minute 55 turns the hand across the top by 60 degrees and not back round', () => {
  // Arrange
  const at55 = pickerReducer(
    stateAt({ hour: 9, minute: 30, period: 'AM' }, 'minute'),
    { type: 'pick', step: 'minute', value: 55 },
  )

  // Act
  const at5 = pickerReducer(at55, { type: 'pick', step: 'minute', value: 5 })

  // Assert
  expect(at55.handAngle).toBe(330)
  expect(at5.handAngle).toBe(390)
})

test('confirming the hour moves the face on to the minute, and confirming the minute says the time is set', () => {
  // Arrange
  const onHour = initialPickerState()

  // Act
  const onMinute = pickerReducer(onHour, { type: 'confirm' })
  const done = pickerReducer(onMinute, { type: 'confirm' })

  // Assert
  expect(onMinute.step).toBe('minute')
  expect(onMinute.handAngle).toBe(180)
  expect(onMinute.message).toBe('Hour 9 set. Now the minute.')
  expect(done.step).toBe('minute')
  expect(done.message).toBe('Time set to 9:30 AM.')
})

test('lifting the pointer after an accepted hour moves the face on to the minute, and after a refused hour it does not', () => {
  // Arrange
  const accepted = pickerReducer(initialPickerState(), {
    type: 'pick',
    step: 'hour',
    value: 10,
  })
  const refused = pickerReducer(initialPickerState(), {
    type: 'pick',
    step: 'hour',
    value: 3,
  })

  // Act
  const afterAccepted = pickerReducer(
    pickerReducer(accepted, { type: 'drag', isDragging: true }),
    { type: 'release' },
  )
  const afterRefused = pickerReducer(refused, { type: 'release' })
  const onMinuteAlready = pickerReducer(afterAccepted, { type: 'release' })

  // Assert
  expect(afterAccepted.step).toBe('minute')
  expect(afterAccepted.isDragging).toBe(false)
  expect(afterRefused.step).toBe('hour')
  expect(afterRefused.message).toBe('3 AM is closed.')
  expect(onMinuteAlready.step).toBe('minute')
})

test('switching the step turns the hand to the other part of the same time', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const onMinute = pickerReducer(state, { type: 'step', step: 'minute' })

  // Assert
  expect(onMinute.step).toBe('minute')
  expect(onMinute.handAngle).toBe(180)
})

test('a pointer down and up on the face is remembered while it is down', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const down = pickerReducer(state, { type: 'drag', isDragging: true })
  const up = pickerReducer(down, { type: 'drag', isDragging: false })

  // Assert
  expect(down.isDragging).toBe(true)
  expect(up.isDragging).toBe(false)
})

test('changing AM to PM keeps the hour, and changing PM to AM moves an hour that is closed in the morning to the nearest open one', () => {
  // Arrange
  const state = initialPickerState()
  const threeInTheAfternoon = pickerReducer(
    pickerReducer(state, { type: 'period', period: 'PM' }),
    { type: 'pick', step: 'hour', value: 3 },
  )

  // Act
  const keeps = pickerReducer(state, { type: 'period', period: 'PM' })
  const moves = pickerReducer(threeInTheAfternoon, {
    type: 'period',
    period: 'AM',
  })

  // Assert
  expect(keeps.time).toEqual({ hour: 9, minute: 30, period: 'PM' })
  expect(keeps.message).toBe('PM.')
  expect(moves.time).toEqual({ hour: 7, minute: 30, period: 'AM' })
  expect(moves.message).toBe('AM. Moved to 7 because 3 AM is closed.')
})

test('typing a good hour sets the time and keeps the text as typed', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const typed = pickerReducer(state, {
    type: 'type',
    field: 'hour',
    text: '08',
  })

  // Assert
  expect(typed.time.hour).toBe(8)
  expect(typed.hourText).toBe('08')
  expect(typed.invalidField).toBeNull()
})

test('typing text that is no hour keeps it, marks the field and says what is wanted', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const typed = pickerReducer(state, {
    type: 'type',
    field: 'hour',
    text: '27',
  })

  // Assert
  expect(typed.hourText).toBe('27')
  expect(typed.invalidField).toBe('hour')
  expect(typed.time.hour).toBe(9)
  expect(typed.message).toBe('Type an hour from 1 to 12.')
})

test('typing a minute outside 0 to 59 marks the minute field', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const typed = pickerReducer(state, {
    type: 'type',
    field: 'minute',
    text: '75',
  })

  // Assert
  expect(typed.invalidField).toBe('minute')
  expect(typed.message).toBe('Type a minute from 0 to 59.')
})

test('typing an hour the desk is closed in keeps the text, marks the field and says it is closed', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const typed = pickerReducer(state, { type: 'type', field: 'hour', text: '4' })

  // Assert
  expect(typed.hourText).toBe('4')
  expect(typed.invalidField).toBe('hour')
  expect(typed.message).toBe('4 AM is closed.')
  expect(typed.time.hour).toBe(9)
})

test('emptying a field waits for the next digit without an error', () => {
  // Arrange
  const state = initialPickerState()

  // Act
  const typed = pickerReducer(state, {
    type: 'type',
    field: 'minute',
    text: '',
  })

  // Assert
  expect(typed.minuteText).toBe('')
  expect(typed.invalidField).toBeNull()
})

test('leaving a field tidies the text of both fields back to the time', () => {
  // Arrange
  const typed = pickerReducer(initialPickerState(), {
    type: 'type',
    field: 'hour',
    text: '27',
  })

  // Act
  const tidy = pickerReducer(typed, { type: 'tidy' })

  // Assert
  expect(tidy.hourText).toBe('9')
  expect(tidy.invalidField).toBeNull()
})

test('the pointer angle gives the hour or the minute of the step', () => {
  // Arrange
  const angle = 182

  // Act
  const hour = valueOfAngle('hour', angle)
  const minute = valueOfAngle('minute', angle)

  // Assert
  expect(hour).toBe(6)
  expect(minute).toBe(30)
})

test('the arrow keys step the hour to the next open hour, over the closed ones, and wrap from 12 to 1', () => {
  // Arrange
  const elevenInTheMorning = stateAt({ hour: 11, minute: 0, period: 'AM' })
  const noon = stateAt({ hour: 12, minute: 0, period: 'PM' })

  // Act
  const overTheNight = valueForKey('ArrowRight', elevenInTheMorning)
  const afterNoon = valueForKey('ArrowRight', noon)
  const beforeNoon = valueForKey('ArrowLeft', noon)

  // Assert
  expect(overTheNight).toBe(7)
  expect(afterNoon).toBe(1)
  expect(beforeNoon).toBe(11)
})

test('Page Up and Page Down step the hour by three open hours, Home and End go to the first and last open hour', () => {
  // Arrange
  const morning = stateAt({ hour: 8, minute: 0, period: 'AM' })
  const afternoon = stateAt({ hour: 8, minute: 0, period: 'PM' })

  // Act
  const up = valueForKey('PageUp', morning)
  const down = valueForKey('PageDown', morning)
  const homeInTheMorning = valueForKey('Home', morning)
  const endInTheMorning = valueForKey('End', morning)
  const homeInTheAfternoon = valueForKey('Home', afternoon)
  const endInTheAfternoon = valueForKey('End', afternoon)

  // Assert
  expect(up).toBe(11)
  expect(down).toBe(10)
  expect(homeInTheMorning).toBe(7)
  expect(endInTheMorning).toBe(11)
  expect(homeInTheAfternoon).toBe(1)
  expect(endInTheAfternoon).toBe(12)
})

test('the arrow keys step the minute by one and wrap, Page Up and Page Down by five, Home and End to the ends', () => {
  // Arrange
  const atTheTop = stateAt({ hour: 9, minute: 59, period: 'AM' }, 'minute')
  const atZero = stateAt({ hour: 9, minute: 0, period: 'AM' }, 'minute')

  // Act
  const wrapForward = valueForKey('ArrowUp', atTheTop)
  const wrapBack = valueForKey('ArrowLeft', atZero)
  const bigStep = valueForKey('PageUp', atZero)
  const home = valueForKey('Home', atTheTop)
  const end = valueForKey('End', atZero)

  // Assert
  expect(wrapForward).toBe(0)
  expect(wrapBack).toBe(59)
  expect(bigStep).toBe(5)
  expect(home).toBe(0)
  expect(end).toBe(59)
})

test('a key the face does not take gives nothing, on either step', () => {
  // Arrange
  const onHour = initialPickerState()
  const onMinute = stateAt({ hour: 9, minute: 30, period: 'AM' }, 'minute')

  // Act
  const hourKey = valueForKey('Tab', onHour)
  const minuteKey = valueForKey('a', onMinute)

  // Assert
  expect(hourKey).toBeNull()
  expect(minuteKey).toBeNull()
})
