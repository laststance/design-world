// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'

import { handFocus, hearLastInput } from './hand-focus.ts'

test('a focus handed on after a key draws the keyboard ring', () => {
  // Arrange
  const button = document.createElement('button')
  document.body.replaceChildren(button)
  const focus = vi.spyOn(button, 'focus')
  // Act
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  handFocus(button, { preventScroll: true })
  // Assert
  expect(focus).toHaveBeenCalledWith({
    preventScroll: true,
    focusVisible: true,
  })
})

test('a focus handed on after a mouse or finger press draws no ring', () => {
  // Arrange
  const button = document.createElement('button')
  document.body.replaceChildren(button)
  const focus = vi.spyOn(button, 'focus')
  // Act
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
  document.dispatchEvent(new Event('pointerdown'))
  handFocus(button)
  // Assert
  expect(focus).toHaveBeenCalledWith({ focusVisible: false })
})

test('a modifier held for a click leaves the press as the last input', () => {
  // Arrange
  const readFocusVisible = hearLastInput(document)
  // Act
  document.dispatchEvent(new Event('pointerdown'))
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
  // Assert
  expect(readFocusVisible()).toBe(false)
})

test('a document with no input heard yet leaves the ring to the browser', () => {
  // Arrange
  const otherDocument =
    document.implementation.createHTMLDocument('framing page')
  // Act
  const readFocusVisible = hearLastInput(otherDocument)
  // Assert
  expect(readFocusVisible()).toBeUndefined()
})

test('a hearing that is stopped no longer hears the framing page', () => {
  // Arrange
  const framingPage = document.implementation.createHTMLDocument('framing page')
  const stop = new AbortController()
  const readFocusVisible = hearLastInput(framingPage, stop.signal)
  framingPage.dispatchEvent(new Event('pointerdown'))
  // Act
  stop.abort()
  framingPage.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  // Assert
  expect(readFocusVisible()).toBe(false)
})
