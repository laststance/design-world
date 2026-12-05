import { expect, test } from 'vitest'

import { isDoubleTap } from './double-tap.ts'

test('two taps on the same cell within 400 ms are a double tap, which opens the editor', () => {
  // Arrange
  const first = { cell: 'PT-0001/quantity', time: 1000 }
  const second = { cell: 'PT-0001/quantity', time: 1300 }

  // Act
  const isDouble = isDoubleTap(first, second)

  // Assert
  expect(isDouble).toBe(true)
})

test('two taps on different cells are two single taps, each of which only focuses', () => {
  // Arrange
  const first = { cell: 'PT-0001/quantity', time: 1000 }
  const second = { cell: 'PT-0001/price', time: 1100 }

  // Act
  const isDouble = isDoubleTap(first, second)

  // Assert
  expect(isDouble).toBe(false)
})

test('two taps on the same cell more than 400 ms apart are two single taps', () => {
  // Arrange
  const first = { cell: 'PT-0001/quantity', time: 1000 }
  const second = { cell: 'PT-0001/quantity', time: 1401 }

  // Act
  const isDouble = isDoubleTap(first, second)

  // Assert
  expect(isDouble).toBe(false)
})

test('the first tap of all is never a double tap', () => {
  // Arrange
  const first = { cell: 'PT-0001/quantity', time: 1000 }

  // Act
  const isDouble = isDoubleTap(null, first)

  // Assert
  expect(isDouble).toBe(false)
})
