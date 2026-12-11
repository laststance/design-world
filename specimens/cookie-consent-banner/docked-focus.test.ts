// @vitest-environment happy-dom
import { afterEach, expect, onTestFinished, test, vi } from 'vitest'

import { holdPageOnDockedFocus } from './docked-focus.ts'

/**
 * Puts a page that scrolls in a `main` on the document, with a docked notice's slot at its end, and starts the hold.
 *
 * @returns The page's scroller and the notice's button.
 */
function openShop(): { main: HTMLElement; button: HTMLButtonElement } {
  const main = document.createElement('main')
  main.style.overflowY = 'auto'
  const slot = document.createElement('div')
  const button = document.createElement('button')
  button.textContent = 'Accept all cookies'
  slot.append(button)
  main.append(slot)
  document.body.replaceChildren(main)
  const release = holdPageOnDockedFocus(slot)
  onTestFinished(() => {
    release()
    document.body.replaceChildren()
  })
  return { main, button }
}

/**
 * Scrolls a box the way a browser's reveal does, and tells it so.
 *
 * @param box - The scroller.
 * @param top - Where the browser takes it, in px.
 */
function scrollBy(box: HTMLElement, top: number): void {
  box.scrollTop = top
  box.dispatchEvent(new Event('scroll'))
}

afterEach(() => {
  vi.useRealTimers()
})

test("a scroll that comes a moment after a docked control takes the focus is put back, so that WebKit's reveal moves nothing", () => {
  // Arrange
  vi.useFakeTimers()
  const { main, button } = openShop()

  // Act
  button.focus()
  vi.advanceTimersByTime(100)
  scrollBy(main, 292)

  // Assert
  expect(main.scrollTop).toBe(0)
})

test("the reader's own key or a scroll after the moment is the reader's, and stays", () => {
  // Arrange
  vi.useFakeTimers()
  const { main, button } = openShop()
  button.focus()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
  scrollBy(main, 40)
  const afterAKey = main.scrollTop
  main.scrollTop = 0
  button.blur()
  button.focus()
  vi.advanceTimersByTime(500)

  // Act
  scrollBy(main, 120)

  // Assert
  expect(afterAKey).toBe(40)
  expect(main.scrollTop).toBe(120)
})

test('a focus that a pointer press gives holds nothing, so that a scroll to the next control stays', () => {
  // Arrange
  vi.useFakeTimers()
  const { main, button } = openShop()
  button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  button.focus()

  // Act
  scrollBy(main, 180)

  // Assert
  expect(main.scrollTop).toBe(180)
})

test("a focus that a script hands on after a press holds nothing, as the stage's way in after a press of Operate, and a key brings the hold back", () => {
  // Arrange
  vi.useFakeTimers()
  const { main, button } = openShop()
  document.body.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true }),
  )
  document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  button.focus()
  scrollBy(main, 180)
  const afterPress = main.scrollTop
  button.blur()
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }),
  )
  vi.advanceTimersByTime(500)

  // Act
  button.focus()
  scrollBy(main, 360)

  // Assert
  expect(afterPress).toBe(180)
  expect(main.scrollTop).toBe(180)
})
