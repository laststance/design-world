import { expect, test } from 'vitest'

import { scrollDeltaToReveal } from './scroll-delta.ts'

test("asks for the distance between the keyboard's bottom edge and the window's when the keyboard lies below it", () => {
  // Arrange
  const keyboardBottomPx = 1236
  const windowBottomPx = 844

  // Act
  const delta = scrollDeltaToReveal(keyboardBottomPx, windowBottomPx)

  // Assert
  expect(delta).toBe(392)
})

test('asks for no scroll when the keyboard ends inside the window already', () => {
  // Arrange
  const keyboardBottomPx = 700
  const windowBottomPx = 844

  // Act
  const delta = scrollDeltaToReveal(keyboardBottomPx, windowBottomPx)

  // Assert
  expect(delta).toBe(0)
})
