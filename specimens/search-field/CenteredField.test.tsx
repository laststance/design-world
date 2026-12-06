// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import CenteredField from './CenteredField.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen and waits until it is on the screen.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawPage(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<CenteredField initialState={initialState} />)
  })
}

/**
 * Finds the search field.
 *
 * @returns The input.
 * @throws When the page has none.
 */
function field(): HTMLInputElement {
  const found = container.querySelector<HTMLInputElement>(
    'form[role="search"] input',
  )
  // A page without the field is a mistake the test must show
  if (found === null) {
    throw new Error('The page has no search field.')
  }
  return found
}

/**
 * Finds the Enter hint.
 *
 * @returns The button.
 * @throws When the page has none.
 */
function hint(): HTMLButtonElement {
  const found = container.querySelector<HTMLButtonElement>(
    'button[aria-label="Enter, run the search"]',
  )
  // A page without the hint is a mistake the test must show
  if (found === null) {
    throw new Error('The page has no Enter hint.')
  }
  return found
}

/**
 * Reads the line that says what the last search found.
 *
 * @returns The line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('starts open with a word typed, so the Enter hint is ready to submit', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const text = field().value
  const isDim = hint().getAttribute('aria-disabled')

  // Assert
  expect(text).toBe('soil')
  expect(isDim).toBe('false')
})

test('starts closed with an empty field and a dim hint', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const text = field().value
  const isDim = hint().getAttribute('aria-disabled')

  // Assert
  expect(text).toBe('')
  expect(isDim).toBe('true')
})

test('a press on the Enter hint submits the search and says how many pages matched, listing them', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await act(async () => {
    hint().click()
  })

  // Assert
  expect(statusLine()).toBe('1 page matches soil.')
  expect(container.querySelector('ul[aria-label="Results"]')?.textContent).toBe(
    'Soil notesJournal',
  )
})

test('submitting an empty field asks for a word and lists no page', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await act(async () => {
    hint().click()
  })

  // Assert
  expect(statusLine()).toBe('Type a word to search.')
  expect(container.querySelector('ul[aria-label="Results"]')).toBeNull()
})
