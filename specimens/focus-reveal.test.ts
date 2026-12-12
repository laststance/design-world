// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { revealFocusedElements, revealKeyboardFocus } from './focus-reveal.ts'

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

/**
 * Presses the Tab key down on the document, as a browser does before it moves the focus.
 *
 * @returns Nothing; the key stays down until {@link releaseKey} is called.
 */
function pressTabKey(): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
}

/**
 * Lets go of the key that is down.
 *
 * @returns Nothing.
 */
function releaseKey(): void {
  document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab' }))
}

test('brings a button that Tab reaches, and that reaches past the right edge of a 390 px window, wholly into view', () => {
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
  pressTabKey()
  button.focus()
  releaseKey()

  // Assert
  expect(scrolls).toHaveBeenCalledTimes(1)
  expect(scrolls).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
})

test('leaves a button that Tab reaches and that lies wholly inside the window where the browser put it', () => {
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
  pressTabKey()
  button.focus()
  releaseKey()

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('brings in a button that Tab reaches and that hangs below the bottom of a 720 px window', () => {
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
  pressTabKey()
  button.focus()
  releaseKey()

  // Assert
  expect(scrolls).toHaveBeenCalledTimes(1)
})

test('leaves a button where it stands when the focus moves with no Tab key, as a specimen does at its start and a menu does when it opens', () => {
  // Arrange
  const disconnect = revealFocusedElements(window)
  onTestFinished(disconnect)
  window.innerWidth = 390
  window.innerHeight = 844
  const { button, scrolls } = buttonAt({
    left: 272,
    top: 900,
    right: 408,
    bottom: 944,
  })

  // Act
  button.focus()

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('stops bringing buttons into view once the Tab key is let go', () => {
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
  pressTabKey()
  releaseKey()
  button.focus()

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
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
  pressTabKey()
  button.focus()
  releaseKey()

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

test('brings a button that a script gave the keyboard focus, far below a 800 px window, wholly into view', () => {
  // Arrange
  window.innerWidth = 1280
  window.innerHeight = 800
  const { button, scrolls } = buttonAt({
    left: 180,
    top: 1159,
    right: 340,
    bottom: 1199,
  })
  // happy-dom draws no ring: the button says it matches `:focus-visible`, as a browser does after a key
  Object.defineProperty(button, 'matches', {
    value: (selectors: string): boolean => selectors === ':focus-visible',
  })

  // Act
  button.focus()
  revealKeyboardFocus(button)

  // Assert
  expect(scrolls).toHaveBeenCalledTimes(1)
  expect(scrolls).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
})

test('leaves the page where a mouse reader left it when a script gives a button the focus with no ring', () => {
  // Arrange
  window.innerWidth = 1280
  window.innerHeight = 800
  const { button, scrolls } = buttonAt({
    left: 180,
    top: 1159,
    right: 340,
    bottom: 1199,
  })
  // A focus that a mouse set going draws no ring: the button matches no `:focus-visible`
  Object.defineProperty(button, 'matches', {
    value: (): boolean => false,
  })

  // Act
  button.focus()
  revealKeyboardFocus(button)

  // Assert
  expect(scrolls).not.toHaveBeenCalled()
})

// protects=a reader who tabs out of an open popup sees the stop the popup hands the focus to, also the link to the entry
// under a specimen (#492); fails_when=the reveal brings in a focus guard that handed the focus on, and scrolls the page
// away from the stop; no_claim=where the browser itself scrolls the stop, which tests/site/specimen-keyboard.spec.ts reads
test("leaves alone an element that the Tab key reached and that handed the focus on at once, as a popup's focus guard does", () => {
  // Arrange
  const disconnect = revealFocusedElements(window)
  onTestFinished(disconnect)
  window.innerWidth = 1280
  window.innerHeight = 720
  const guard = buttonAt({ left: 0, top: -12, right: 1, bottom: -11 })
  const stop = buttonAt({ left: 16, top: 600, right: 122, bottom: 640 })
  guard.button.addEventListener('focus', () => {
    stop.button.focus()
  })

  // Act
  pressTabKey()
  guard.button.focus()
  releaseKey()

  // Assert
  expect(document.activeElement).toBe(stop.button)
  expect(guard.scrolls).not.toHaveBeenCalled()
})
