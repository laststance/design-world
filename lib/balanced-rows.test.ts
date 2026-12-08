import { expect, test } from 'vitest'

import {
  balancedColumnCount,
  balancedRowSizes,
  twelveColumnSpans,
} from './balanced-rows.ts'

test('divides thirteen items into balanced rows with longer rows first by default and shorter rows first when asked', () => {
  // Arrange
  const count = 13

  // Act
  const longerFirst = [
    balancedRowSizes(count, 4),
    balancedRowSizes(count, 3),
    balancedRowSizes(count, 2),
  ]
  const shorterFirst = [
    balancedRowSizes(count, 4, 'shorter-first'),
    balancedRowSizes(count, 3, 'shorter-first'),
  ]

  // Assert
  expect(longerFirst).toEqual([
    [4, 3, 3, 3],
    [3, 3, 3, 2, 2],
    [2, 2, 2, 2, 2, 2, 1],
  ])
  expect(shorterFirst).toEqual([
    [3, 3, 3, 4],
    [2, 2, 3, 3, 3],
  ])
})

test('gives no rows for zero items', () => {
  // Arrange
  const count = 0

  // Act
  const rows = balancedRowSizes(count, 3)

  // Assert
  expect(rows).toEqual([])
})

test('assigns twelve-column spans that keep the top rows wider under shorter-first ordering', () => {
  // Arrange
  const count = 13

  // Act
  const threeWide = twelveColumnSpans(count, 3, 'shorter-first')
  const fourWide = twelveColumnSpans(count, 4, 'shorter-first')

  // Assert
  expect(threeWide).toEqual([6, 6, 6, 6, 4, 4, 4, 4, 4, 4, 4, 4, 4])
  expect(fourWide).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3])
})

test('picks balanced uniform columns for twenty-seven letters so no width leaves Z alone on the last row', () => {
  // Arrange
  const letters = 27

  // Act
  const columns = [5, 6, 11, 13, 18, 22, 27].map((most) =>
    balancedColumnCount(letters, most),
  )

  // Assert
  expect(columns).toEqual([5, 6, 9, 9, 14, 14, 27])
})

test('steps down to a column count that never leaves a single item on the last row', () => {
  // Arrange
  const cases = [
    [7, 4],
    [7, 3],
    [13, 4],
    [5, 2],
    [1, 4],
    [0, 4],
  ] as const

  // Act
  const columns = cases.map(([count, most]) => balancedColumnCount(count, most))

  // Assert
  expect(columns).toEqual([4, 1, 1, 1, 1, 1])
})
