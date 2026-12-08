// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import ComboGems from './ComboGems.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => {
    root.render(<ComboGems />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds a button of the page by its accessible name.
 *
 * @param name - The button's `aria-label`, or its text.
 * @returns The button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) =>
      (button.getAttribute('aria-label') ?? button.textContent) === name,
  )
  // A name that matches no button is a mistake in the test
  if (found === undefined) {
    throw new Error(`No button named ${name}`)
  }
  return found
}

/**
 * Presses a button.
 *
 * @param button - The button to press.
 * @returns Nothing.
 */
function press(button: HTMLButtonElement): void {
  act(() => {
    button.click()
  })
}

test('says "Combo ×2" and "2 of 5 blocks read" when two gems are pressed one after the other', () => {
  // Arrange
  const status = container.querySelector('[role="status"]')

  // Act
  press(buttonNamed('Mark "Introduction" as read'))
  press(buttonNamed('Mark "Route diagram" as read'))

  // Assert
  expect(status?.textContent).toBe('Combo ×2. 2 of 5 blocks read.')
  expect(
    buttonNamed('Mark "Introduction" as read').getAttribute('aria-pressed'),
  ).toBe('true')
})

test('takes a gem back when a marked gem is pressed again', () => {
  // Arrange
  press(buttonNamed('Mark "Summary" as read'))

  // Act
  press(buttonNamed('Mark "Summary" as read'))

  // Assert
  expect(
    buttonNamed('Mark "Summary" as read').getAttribute('aria-pressed'),
  ).toBe('false')
})

test('shows a stage-clear card with the best combo after "Next page", and a fresh page after "Read again"', () => {
  // Arrange
  press(buttonNamed('Mark "Introduction" as read'))
  press(buttonNamed('Mark "Route diagram" as read'))

  // Act
  press(buttonNamed('Next page'))
  const finishedText = container.textContent
  press(buttonNamed('Read again'))

  // Assert
  expect(finishedText).toContain('Stage clear')
  expect(finishedText).toContain('2 of 5 blocks read · best combo ×2')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Nothing marked yet.',
  )
})

test('renders as a plain document without the fake-application rail or trapped inner scroller, matching its static siblings', () => {
  // Arrange
  const rootDiv = container.firstElementChild
  const main = container.querySelector('main')

  // Act
  const rail = rootDiv?.querySelector(':scope > [aria-hidden="true"]')

  // Assert
  expect(rail).toBeNull()
  expect(rootDiv?.className).not.toContain('overflow-hidden')
  expect(main?.className).not.toContain('overflow-y-auto')
})
