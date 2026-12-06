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
 * @returns The elements, with the button in a ref as the specimens hold it.
 */
function buildScreen(): {
  readonly main: HTMLElement
  readonly button: HTMLButtonElement
  readonly other: HTMLButtonElement
  readonly trigger: { current: HTMLButtonElement | null }
} {
  const main = document.body.appendChild(document.createElement('main'))
  main.tabIndex = -1
  const button = main.appendChild(document.createElement('button'))
  const other = main.appendChild(document.createElement('button'))
  return { main, button, other, trigger: { current: button } }
}

test('the button gets the focus back when the press landed on the screen’s scrolling area', () => {
  // Arrange
  const { main, button, trigger } = buildScreen()
  main.focus()

  // Act
  returnFocusAfterClose(trigger)(false)

  // Assert
  expect(document.activeElement).toBe(button)
})

test('the button gets the focus back when the focus fell to the page body', () => {
  // Arrange
  const { button, other, trigger } = buildScreen()
  other.focus()
  other.blur()

  // Act
  returnFocusAfterClose(trigger)(false)

  // Assert
  expect(document.activeElement).toBe(button)
})

test('a control outside the popup that the reader pressed keeps the focus', () => {
  // Arrange
  const { other, trigger } = buildScreen()
  other.focus()

  // Act
  returnFocusAfterClose(trigger)(false)

  // Assert
  expect(document.activeElement).toBe(other)
})

test('a popup that has opened moves the focus nowhere', () => {
  // Arrange
  const { main, trigger } = buildScreen()
  main.focus()

  // Act
  returnFocusAfterClose(trigger)(true)

  // Assert
  expect(document.activeElement).toBe(main)
})

test('a button that is gone, or never drawn, takes no focus', () => {
  // Arrange
  const { main, button, trigger } = buildScreen()
  main.focus()
  button.remove()

  // Act
  returnFocusAfterClose(trigger)(false)
  returnFocusAfterClose({ current: null })(false)

  // Assert
  expect(document.activeElement).toBe(main)
})
