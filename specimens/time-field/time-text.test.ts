import { expect, test } from 'vitest'

import { emptyTime, timeFromMinutes } from './time-model.ts'
import { joinWords, statusSentence } from './time-text.ts'

/** The range the specimen allows: 9:00 AM to 5:30 PM. */
const OFFICE_HOURS = { min: 540, max: 1050 }

test('words are joined with commas and a last and', () => {
  // Arrange
  const none: string[] = []
  const one = ['the hour']
  const two = ['the minute', 'AM or PM']
  const three = ['the hour', 'the minute', 'AM or PM']

  // Act
  const results = [
    joinWords(none),
    joinWords(one),
    joinWords(two),
    joinWords(three),
  ]

  // Assert
  expect(results).toEqual([
    '',
    'the hour',
    'the minute and AM or PM',
    'the hour, the minute and AM or PM',
  ])
})

test('an empty field says it is empty and what to type', () => {
  // Arrange
  const field = emptyTime(12)

  // Act
  const sentence = statusSentence('Visit time', field, OFFICE_HOURS)

  // Assert
  expect(sentence).toBe('Visit time is empty. Type an hour and a minute.')
})

test('a field with parts missing says which parts are still empty', () => {
  // Arrange
  const hourOnly = { ...emptyTime(12), hour: 9 }
  const noPeriod = { ...timeFromMinutes(570, 12), period: null }

  // Act
  const results = [hourOnly, noPeriod].map((field) =>
    statusSentence('Visit time', field, OFFICE_HOURS),
  )

  // Assert
  expect(results).toEqual([
    'Visit time is not finished: the minute and AM or PM still empty.',
    'Visit time is not finished: AM or PM still empty.',
  ])
})

test('a time inside the range is written on the clock the field shows', () => {
  // Arrange
  const twelve = timeFromMinutes(870, 12)
  const twentyFour = timeFromMinutes(870, 24)

  // Act
  const results = [twelve, twentyFour].map((field) =>
    statusSentence('Visit time', field, OFFICE_HOURS),
  )

  // Assert
  expect(results).toEqual(['Visit time is 2:30 PM.', 'Visit time is 14:30.'])
})

test('a time outside the range says it is not allowed and gives the range', () => {
  // Arrange
  const early = timeFromMinutes(495, 12)

  // Act
  const sentence = statusSentence('Visit time', early, OFFICE_HOURS)

  // Assert
  expect(sentence).toBe(
    'Visit time is 8:15 AM, which is not allowed. Choose a time from 9:00 AM to 5:30 PM.',
  )
})
