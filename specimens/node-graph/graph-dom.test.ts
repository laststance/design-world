// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { revealWhole } from './graph-dom.ts'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

test('scrolls a button whole into view when its focus draws the focus mark', () => {
  // Arrange
  const button = document.createElement('button')
  document.body.append(button)
  const scrollIntoView = vi.fn()
  button.scrollIntoView = scrollIntoView
  vi.spyOn(button, 'matches').mockReturnValue(true)

  // Act
  revealWhole(button)

  // Assert
  expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({
    block: 'nearest',
    inline: 'nearest',
  })
})

test('leaves the page where it is when a press, not a key, put the focus on the button', () => {
  // Arrange
  const button = document.createElement('button')
  document.body.append(button)
  const scrollIntoView = vi.fn()
  button.scrollIntoView = scrollIntoView
  vi.spyOn(button, 'matches').mockReturnValue(false)

  // Act
  revealWhole(button)

  // Assert
  expect(scrollIntoView).not.toHaveBeenCalled()
})
