import { expect, test } from 'vitest'

import { neighbourOf } from './list-neighbour.ts'

test('the focus goes to the item after the one that left', () => {
  // Arrange
  const ids = ['a', 'b', 'c']

  // Act
  const next = neighbourOf(ids, 'a')

  // Assert
  expect(next).toBe('b')
})

test('the last item that leaves hands the focus to the one before it', () => {
  // Arrange
  const ids = ['a', 'b', 'c']

  // Act
  const next = neighbourOf(ids, 'c')

  // Assert
  expect(next).toBe('b')
})

test('the only item that leaves hands the focus to nobody', () => {
  // Arrange
  const ids = ['a']

  // Act
  const next = neighbourOf(ids, 'a')

  // Assert
  expect(next).toBeNull()
})
