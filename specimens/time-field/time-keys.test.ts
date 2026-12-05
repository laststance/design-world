import { expect, test } from 'vitest'

import { applyKey, feedKeys, keysOfInput, targetSegment } from './time-keys.ts'
import { emptyTime, timeFromMinutes, valueOf } from './time-model.ts'

test('a digit fills the segment and a full one asks focus to move on', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const nine = applyKey(field, 'hour', '9', true)
  const one = applyKey(field, 'hour', '1', true)

  // Assert
  expect(nine).toMatchObject({ handled: true, focus: 'next' })
  expect(nine.state.hour).toBe(9)
  expect(one).toMatchObject({ handled: true, focus: null })
  expect(one.state.hour).toBe(1)
})

test('ArrowUp and ArrowDown step the segment by one and keep focus where it is', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const up = applyKey(afternoon, 'minute', 'ArrowUp', true)
  const down = applyKey(afternoon, 'minute', 'ArrowDown', true)

  // Assert
  expect([up.state.minute, down.state.minute]).toEqual([31, 29])
  expect([up.handled, up.focus, down.handled, down.focus]).toEqual([
    true,
    null,
    true,
    null,
  ])
})

test('PageUp and PageDown step the minute by 15 and the hour by 3', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const minuteUp = applyKey(afternoon, 'minute', 'PageUp', true)
  const minuteDown = applyKey(afternoon, 'minute', 'PageDown', true)
  const hourUp = applyKey(afternoon, 'hour', 'PageUp', true)
  const hourDown = applyKey(afternoon, 'hour', 'PageDown', true)
  const periodFlip = applyKey(afternoon, 'period', 'PageUp', true)

  // Assert
  expect([minuteUp.state.minute, minuteDown.state.minute]).toEqual([45, 15])
  expect([hourUp.state.hour, hourDown.state.hour]).toEqual([5, 11])
  expect(periodFlip.state.period).toBe('AM')
})

test('Home and End jump the segment to its least and its greatest', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const home = applyKey(afternoon, 'hour', 'Home', true)
  const end = applyKey(afternoon, 'hour', 'End', true)

  // Assert
  expect([home.state.hour, end.state.hour]).toEqual([1, 12])
})

test('Backspace and Delete empty the segment', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const backspace = applyKey(afternoon, 'minute', 'Backspace', true)
  const deleted = applyKey(afternoon, 'hour', 'Delete', true)

  // Assert
  expect(backspace.state.minute).toBeNull()
  expect(deleted.state.hour).toBeNull()
  expect(valueOf(backspace.state)).toBeNull()
})

test('ArrowLeft and ArrowRight ask focus to move to the neighbour and change nothing, in a read-only field too', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const right = applyKey(afternoon, 'hour', 'ArrowRight', true)
  const left = applyKey(afternoon, 'minute', 'ArrowLeft', false)

  // Assert
  expect(right).toMatchObject({ handled: true, focus: 'next' })
  expect(left).toMatchObject({ handled: true, focus: 'previous' })
  expect(right.state).toEqual(afternoon)
  expect(left.state).toEqual(afternoon)
})

test('a letter sets the period in the period segment and is taken and ignored in the others', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const inPeriod = applyKey(field, 'period', 'p', true)
  const inHour = applyKey(field, 'hour', 'p', true)

  // Assert
  expect(inPeriod.state.period).toBe('PM')
  expect(inHour).toMatchObject({ handled: true, focus: null })
  expect(inHour.state).toBe(field)
})

test('a separator finishes the segment and asks focus to move on', () => {
  // Arrange
  const typing = applyKey(emptyTime(12), 'hour', '1', true).state

  // Act
  const colon = applyKey(typing, 'hour', ':', true)
  const space = applyKey(typing, 'hour', ' ', true)

  // Assert
  expect(colon).toMatchObject({ handled: true, focus: 'next' })
  expect(colon.state.buffer).toBe('')
  expect(colon.state.hour).toBe(1)
  expect(space.focus).toBe('next')
})

test('Enter is taken so that a segment never gets a new line, and it finishes the digits being typed', () => {
  // Arrange
  const typing = applyKey(emptyTime(12), 'hour', '1', true).state

  // Act
  const result = applyKey(typing, 'hour', 'Enter', true)

  // Assert
  expect(result).toMatchObject({ handled: true, focus: null })
  expect(result.state.buffer).toBe('')
})

test('a read-only field takes every editing key and changes nothing', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)
  const keys = ['5', 'a', 'ArrowUp', 'PageDown', 'Home', 'Backspace', ':']

  // Act
  const results = keys.map((key) => applyKey(afternoon, 'hour', key, false))

  // Assert
  expect(
    results.every(
      (result) =>
        result.handled && result.state === afternoon && result.focus === null,
    ),
  ).toBe(true)
})

test('keys that are not for editing are the browser’s: Tab, Escape and the function keys', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)
  const keys = ['Tab', 'Escape', 'F5', 'Shift', 'Control']

  // Act
  const results = keys.map((key) => applyKey(afternoon, 'hour', key, true))

  // Assert
  expect(results.map((result) => result.handled)).toEqual([
    false,
    false,
    false,
    false,
    false,
  ])
  expect(results.every((result) => result.state === afternoon)).toBe(true)
})

test('a run of keys fills the segments in turn and ends in the segment the last key reached', () => {
  // Arrange
  const field = emptyTime(12)
  const keys = ['0', '9', '3', '0']

  // Act
  const reached = feedKeys(field, 'hour', keys, true)
  const arrows = feedKeys(field, 'hour', ['ArrowRight', 'ArrowRight'], true)
  const nothing = feedKeys(field, 'minute', [], true)

  // Assert
  expect(reached.state.hour).toBe(9)
  expect(reached.state.minute).toBe(30)
  expect(reached.segment).toBe('period')
  expect(arrows.segment).toBe('period')
  expect(nothing.segment).toBe('minute')
  expect(nothing.state).toBe(field)
})

test('a read-only field feeds no digit to the segments but follows the arrows', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const reached = feedKeys(afternoon, 'hour', ['5', 'ArrowRight'], false)

  // Assert
  expect(reached.state).toBe(afternoon)
  expect(reached.segment).toBe('minute')
})

test('a phone’s input event gives its text as keys, a delete as a Backspace and anything else as none', () => {
  // Arrange
  const typed = { inputType: 'insertText', data: '09' }
  const deleted = { inputType: 'deleteContentBackward', data: null }
  const newLine = { inputType: 'insertParagraph', data: null }

  // Act
  const results = [typed, deleted, newLine].map((input) =>
    keysOfInput(input.inputType, input.data),
  )

  // Assert
  expect(results).toEqual([['0', '9'], ['Backspace'], []])
})

test('the target of a move is the neighbour in the direction asked for, or none', () => {
  // Arrange
  const afternoon = timeFromMinutes(870, 12)

  // Act
  const next = targetSegment(afternoon, 'hour', 'next')
  const previous = targetSegment(afternoon, 'minute', 'previous')
  const pastEnd = targetSegment(afternoon, 'period', 'next')
  const stay = targetSegment(afternoon, 'hour', null)

  // Assert
  expect([next, previous, pastEnd, stay]).toEqual([
    'minute',
    'hour',
    null,
    null,
  ])
})
