import { expect, test } from 'vitest'

import { idForListKey } from './list-navigation.ts'

const IDS = ['a', 'b', 'c']

test('Down and Up move one item and stop at the ends of the list', () => {
  // Arrange
  const fromTheMiddle = 1

  // Act
  const down = idForListKey('ArrowDown', IDS, fromTheMiddle)
  const up = idForListKey('ArrowUp', IDS, fromTheMiddle)
  const downAtTheEnd = idForListKey('ArrowDown', IDS, 2)
  const upAtTheTop = idForListKey('ArrowUp', IDS, 0)

  // Assert
  expect(down).toBe('c')
  expect(up).toBe('a')
  expect(downAtTheEnd).toBe('c')
  expect(upAtTheTop).toBe('a')
})

test('Home and End go to the first and the last item', () => {
  // Arrange
  const fromTheMiddle = 1

  // Act
  const home = idForListKey('Home', IDS, fromTheMiddle)
  const end = idForListKey('End', IDS, fromTheMiddle)

  // Assert
  expect(home).toBe('a')
  expect(end).toBe('c')
})

test('a key that does not move within a list gives nothing, and so does an empty list', () => {
  // Arrange
  const key = 'ArrowRight'

  // Act
  const other = idForListKey(key, IDS, 0)
  const empty = idForListKey('ArrowDown', [], 0)

  // Assert
  expect(other).toBeNull()
  expect(empty).toBeNull()
})
