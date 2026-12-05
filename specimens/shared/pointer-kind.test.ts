// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { canHover, isKeyboardFocus } from './pointer-kind.ts'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

test('a mouse and a pen hover, and a finger does not', () => {
  // Arrange
  const pointerTypes = ['mouse', 'pen', 'touch']

  // Act
  const answers = pointerTypes.map(canHover)

  // Assert
  expect(answers).toEqual([true, true, false])
})

test('focus the browser draws a ring for, which is the keyboard arriving, counts as the keyboard', () => {
  // Arrange
  const button = document.body.appendChild(document.createElement('button'))
  const matches = vi.spyOn(button, 'matches').mockReturnValue(true)

  // Act
  const answer = isKeyboardFocus(button)

  // Assert
  expect(matches).toHaveBeenCalledWith(':focus-visible')
  expect(answer).toBe(true)
})

test('focus the browser draws no ring for, which is a press or a tap, does not count as the keyboard', () => {
  // Arrange
  const button = document.body.appendChild(document.createElement('button'))
  vi.spyOn(button, 'matches').mockReturnValue(false)

  // Act
  const answer = isKeyboardFocus(button)

  // Assert
  expect(answer).toBe(false)
})
