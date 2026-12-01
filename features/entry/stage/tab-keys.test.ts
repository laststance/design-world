// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { tabIndexAfterKey } from './tab-keys.ts'

test('moves the variant switch to the next tab with the right arrow, wrapping at the end', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowRight' }),
      0,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowRight' }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowRight' }),
      2,
      tabCount,
    ),
  ]

  // Assert
  expect(indexes).toEqual([1, 2, 0])
})

test('moves the variant switch to the previous tab with the left arrow, wrapping at the start', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowLeft' }),
      2,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowLeft' }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowLeft' }),
      0,
      tabCount,
    ),
  ]

  // Assert
  expect(indexes).toEqual([1, 0, 2])
})

test('leaves the up and down arrows to the page, which they scroll: the tabs stand in a row', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowDown' }),
      0,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowUp' }),
      2,
      tabCount,
    ),
  ]

  // Assert
  expect(indexes).toEqual([null, null])
})

test('moves the variant switch to the first tab with Home and the last with End', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'Home' }),
      2,
      tabCount,
    ),
    tabIndexAfterKey(new KeyboardEvent('keydown', { key: 'End' }), 0, tabCount),
  ]

  // Assert
  expect(indexes).toEqual([0, 2])
})

test('leaves the variant switch where it is on any other key, such as Enter or Tab', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'Enter' }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(new KeyboardEvent('keydown', { key: 'Tab' }), 1, tabCount),
  ]

  // Assert
  expect(indexes).toEqual([null, null])
})

test("leaves the browser its shortcuts: an arrow, Home or End with Alt, Control, Command or Shift is not the tab list's", () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', metaKey: true }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'Home', ctrlKey: true }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }),
      1,
      tabCount,
    ),
  ]

  // Assert
  expect(indexes).toEqual([null, null, null, null])
})

test('moves once while a key is held: its repeats stay on the tab the first press went to', () => {
  // Arrange
  const tabCount = 3

  // Act
  const indexes = [
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowRight' }),
      0,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true }),
      1,
      tabCount,
    ),
    tabIndexAfterKey(
      new KeyboardEvent('keydown', { key: 'End', repeat: true }),
      1,
      tabCount,
    ),
  ]

  // Assert
  expect(indexes).toEqual([1, 1, 1])
})
