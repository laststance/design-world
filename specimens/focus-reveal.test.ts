// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { revealFocusedElements } from './focus-reveal.ts'

/**
 * Makes a focusable button whose box and whose scrolling are the test's own, since happy-dom lays nothing out.
 *
 * @param box - Where the button stands in the window, as its left, top, right and bottom.
 * @returns The button, in the document, and the spy that records the scrolls asked of it.
 */
function buttonAt(box: {
  left: number
  top: number
  right: number
  bottom: number
}): { button: HTMLButtonElement; scrolls: ReturnType<typeof vi.fn> } {
  const button = document.createElement('button')
  document.body.append(button)
  onTestFinished(() => {
    button.remove()
  })
  button.getBoundingClientRect = (): DOMRect =>
    ({
      ...box,
      x: box.left,
      y: box.top,
      width: box.right - box.left,
      height: box.bottom - box.top,
      toJSON: () => ({}),
    }) satisfies DOMRect
  const scrolls = vi.fn()
  button.scrollIntoView = scrolls
  return { button, scrolls }
}

test('brings a focused button that reaches past the right edge of a 390 px window wholly into view', () => {
  // Arrange
  const disconnect = revealFocusedElements(window)
  onTestFinished(disconnect)
  window.innerWidth = 390
  window.innerHeight = 844
  const { button, scrolls } = buttonAt({
    left: 272,
    top: 256,
    right: 408,
    bottom: 300,
  })

  // Act
  button.focus()

  // Assert
  expect(scrolls).toHaveBeenCalledTimes(1)
  expect(scrolls).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
})

test('leaves a focused button that lies wholly inside the window where the browser put it', () => {
  // Arrange
  const disconnect = revealFocusedElements(window)
  onTestFinished(disconnect)
  window.innerWidth = 390
  window.innerHeight = 844
  const { button, scrolls } = buttonAt({
    left: 16,
    top: 256,
    right: 152,
    bottom: 300,
  })

  // Act
  button.focus()

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('brings in a focused button that hangs below the bottom of a 720 px window', () => {
  // Arrange
  const disconnect = revealFocusedElements(window)
  onTestFinished(disconnect)
  window.innerWidth = 1280
  window.innerHeight = 720
  const { button, scrolls } = buttonAt({
    left: 80,
    top: 368,
    right: 1256,
    bottom: 930,
  })

  // Act
  button.focus()

  // Assert
  expect(scrolls).toHaveBeenCalledTimes(1)
})

test('stops bringing buttons into view once it is disconnected', () => {
  // Arrange
  const disconnect = revealFocusedElements(window)
  window.innerWidth = 390
  window.innerHeight = 844
  const { button, scrolls } = buttonAt({
    left: 272,
    top: 256,
    right: 408,
    bottom: 300,
  })

  // Act
  disconnect()
  button.focus()

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})
