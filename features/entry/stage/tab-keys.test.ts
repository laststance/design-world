import { expect, test } from 'vitest'

import { tabIndexAfterKey } from './tab-keys.ts'

test('moves the variant switch to the next tab with the right and down arrows, wrapping at the end', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey('ArrowRight', 0, tabCount),
    tabIndexAfterKey('ArrowDown', 1, tabCount),
    tabIndexAfterKey('ArrowRight', 2, tabCount),
  ]

  // Assert
  expect(indexes).toEqual([1, 2, 0])
})

test('moves the variant switch to the previous tab with the left and up arrows, wrapping at the start', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey('ArrowLeft', 2, tabCount),
    tabIndexAfterKey('ArrowUp', 1, tabCount),
    tabIndexAfterKey('ArrowLeft', 0, tabCount),
  ]

  // Assert
  expect(indexes).toEqual([1, 0, 2])
})

test('moves the variant switch to the first tab with Home and the last with End', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey('Home', 2, tabCount),
    tabIndexAfterKey('End', 0, tabCount),
  ]

  // Assert
  expect(indexes).toEqual([0, 2])
})

test('leaves the variant switch where it is on any other key, such as Enter or Tab', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey('Enter', 1, tabCount),
    tabIndexAfterKey('Tab', 1, tabCount),
  ]

  // Assert
  expect(indexes).toEqual([null, null])
})
