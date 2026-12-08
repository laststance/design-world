// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import { returnFocusAfterClose } from './return-focus.ts'

afterEach(() => {
  document.body.replaceChildren()
})

/**
 * Builds the page of a popup specimen: the screen's scrolling area (`tabindex="-1"`), the button that opens the popup
 * and a control outside it.
 *
 * @returns The elements of the screen.
 */
function buildScreen(): {
  readonly main: HTMLElement
  readonly button: HTMLButtonElement
  readonly other: HTMLButtonElement
} {
  const main = document.body.appendChild(document.createElement('main'))
  main.tabIndex = -1
  const button = main.appendChild(document.createElement('button'))
  const other = main.appendChild(document.createElement('button'))
  return { main, button, other }
}

test('the button gets the focus back when the press landed on the screen’s scrolling area', () => {
  // Arrange
  const { main, button } = buildScreen()
  main.focus()

  // Act
  returnFocusAfterClose(false, button)

  // Assert
  expect(document.activeElement).toBe(button)
})

test('the button gets the focus back when the focus fell to the page body', () => {
  // Arrange
  const { button, other } = buildScreen()
  other.focus()
  other.blur()

  // Act
  returnFocusAfterClose(false, button)

  // Assert
  expect(document.activeElement).toBe(button)
})

test('a control outside the popup that the reader pressed keeps the focus', () => {
  // Arrange
  const { button, other } = buildScreen()
  other.focus()

  // Act
  returnFocusAfterClose(false, button)

  // Assert
  expect(document.activeElement).toBe(other)
})

test('a popup that has opened moves the focus nowhere', () => {
  // Arrange
  const { main, button } = buildScreen()
  main.focus()

  // Act
  returnFocusAfterClose(true, button)

  // Assert
  expect(document.activeElement).toBe(main)
})

test('a button that is gone, or never drawn, takes no focus', () => {
  // Arrange
  const { main, button } = buildScreen()
  main.focus()
  button.remove()

  // Act
  returnFocusAfterClose(false, button)
  returnFocusAfterClose(false, null)

  // Assert
  expect(document.activeElement).toBe(main)
})
