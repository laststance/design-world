import { expect, test } from 'vitest'

import { formatReaderDay, utcDayNumber, utcDayNumberOf } from './utc-day.ts'

test('counts 1970-01-02 as day one of the UTC calendar', () => {
  // Arrange
  const isoDay = '1970-01-02'

  // Act
  const dayNumber = utcDayNumber(isoDay)

  // Assert
  expect(dayNumber).toBe(1)
})

test('refuses a day not written YYYY-MM-DD instead of guessing at it', () => {
  // Arrange
  const isoDay = '30/11/2026'

  // Act
  const readDay = () => utcDayNumber(isoDay)

  // Assert
  expect(readDay).toThrow('"30/11/2026" is not a day written YYYY-MM-DD.')
})

test('puts the last second of a UTC day on that day', () => {
  // Arrange
  const instant = new Date('2026-11-30T23:59:59.999Z')

  // Act
  const dayNumber = utcDayNumberOf(instant)

  // Assert
  expect(dayNumber).toBe(20_787)
})

test('puts midnight UTC on the new day, whatever the local clock reads', () => {
  // Arrange
  const instant = new Date('2026-12-01T00:00:00.000Z')

  // Act
  const dayNumber = utcDayNumberOf(instant)

  // Assert
  expect(dayNumber).toBe(20_788)
})

test('writes a day for readers as month, day and year', () => {
  // Arrange
  const isoDay = '2026-11-24'

  // Act
  const readerDay = formatReaderDay(isoDay)

  // Assert
  expect(readerDay).toBe('Nov 24, 2026')
})
