import { expect, test } from 'vitest'

import {
  DURATION_MS,
  easeOutCubic,
  formatCount,
  progressAt,
  STATISTICS,
  valueAt,
} from './count-up-model.ts'

test('the count takes two seconds from zero to the total', () => {
  // Arrange
  const duration = DURATION_MS

  // Act
  const halfway = progressAt(1000)

  // Assert
  expect(duration).toBe(2000)
  expect(halfway).toBe(0.5)
})

test('a frame that reports a moment before the start still shows zero, and a frame long after the end still shows the total', () => {
  // Arrange
  const beforeStart = -16
  const longAfterEnd = 90_000

  // Act
  const early = progressAt(beforeStart)
  const late = progressAt(longAfterEnd)

  // Assert
  expect(early).toBe(0)
  expect(late).toBe(1)
})

test('the ease-out covers most of the way early and slows near the total', () => {
  // Arrange
  const quarter = 0.25
  const half = 0.5

  // Act
  const atQuarter = easeOutCubic(quarter)
  const atHalf = easeOutCubic(half)

  // Assert
  expect(atQuarter).toBeCloseTo(0.578125, 6)
  expect(atHalf).toBe(0.875)
  expect(easeOutCubic(1)).toBe(1)
  expect(easeOutCubic(0)).toBe(0)
})

test('the number halfway through the count is 1092 of 1248, and the last frame shows exactly the total', () => {
  // Arrange
  const total = 1248

  // Act
  const halfway = valueAt(0.5, total)
  const last = valueAt(1, total)

  // Assert
  expect(halfway).toBe(1092)
  expect(last).toBe(1248)
})

test('a number is written with commas by thousands and with the decimals it was asked for', () => {
  // Arrange
  const long = 1284903
  const rating = 3.9

  // Act
  const longText = formatCount(long, 0)
  const ratingText = formatCount(rating, 1)
  const wholeRatingText = formatCount(5, 1)

  // Assert
  expect(longText).toBe('1,284,903')
  expect(ratingText).toBe('3.9')
  expect(wholeRatingText).toBe('5.0')
})

test('the specimen counts four statistics: two whole numbers, one with a decimal and one long enough to need commas', () => {
  // Arrange
  const statistics = STATISTICS

  // Act
  const shapes = statistics.map((statistic) => [
    statistic.id,
    statistic.decimals,
  ])

  // Assert
  expect(shapes).toEqual([
    ['seedlings', 0],
    ['volunteers', 0],
    ['rating', 1],
    ['seeds', 0],
  ])
})
