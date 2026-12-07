import { expect, test } from 'vitest'

import { scrollDeltaToClearKeyboard } from './scroll-delta.ts'

test('asks for the distance that brings a field out from behind the keyboard, with room for its focus ring', () => {
  // Arrange
  const fieldBottomPx = 700
  const keyboardTopPx = 564

  // Act
  const delta = scrollDeltaToClearKeyboard(fieldBottomPx, keyboardTopPx)

  // Assert
  expect(delta).toBe(144)
})

test('asks for no scroll when the field is above the keyboard already, so that a press on a field in view moves nothing', () => {
  // Arrange
  const fieldBottomPx = 444
  const keyboardTopPx = 564

  // Act
  const delta = scrollDeltaToClearKeyboard(fieldBottomPx, keyboardTopPx)

  // Assert
  expect(delta).toBe(0)
})

test('asks for no scroll when the field ends within the room of its ring above the keyboard', () => {
  // Arrange
  const fieldBottomPx = 556
  const keyboardTopPx = 564

  // Act
  const delta = scrollDeltaToClearKeyboard(fieldBottomPx, keyboardTopPx)

  // Assert
  expect(delta).toBe(0)
})
