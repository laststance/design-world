// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import YesNoSuggestion from './YesNoSuggestion.tsx'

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
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<YesNoSuggestion initialState={initialState} />)
  })
}

/**
 * Presses a button the way a mouse does: one click.
 *
 * @param name - The words the button shows, or its name.
 * @throws When the page has no such button.
 */
async function pressButton(name: string): Promise<void> {
  const button = Array.from(document.querySelectorAll('button')).find(
    (candidate) =>
      candidate.textContent.trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the line of the page that says what the last answer led to.
 *
 * @returns Its text.
 */
function outcomeLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the open state shows the question with Yes and No of one class, so that neither answer is the bigger', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const yes = Array.from(document.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === 'Yes',
  )
  const no = Array.from(document.querySelectorAll('button')).find(
    (button) => button.textContent.trim() === 'No',
  )

  // Assert
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  expect(yes?.className).toBe(no?.className)
})

test('a No puts the card away and the page says it will not ask again today', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await pressButton('No')

  // Assert
  expect(document.querySelector('[role="dialog"]')).toBeNull()
  expect(outcomeLine()).toBe(
    'Understood. Tallow will not ask again today, and the calendar is as it was.',
  )
})

test('a Yes plays the mix, and the cross dismisses with a different line', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await pressButton('Yes')
  const afterYes = outcomeLine()
  await pressButton('Ask me again')
  await pressButton('Close')

  // Assert
  expect(afterYes).toBe(
    'Playing the focus mix. The card is gone and the calendar is as it was.',
  )
  expect(outcomeLine()).toBe(
    'Closed without an answer. Tallow may ask again tomorrow, and the calendar is as it was.',
  )
})

test('asking again brings the card back', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await pressButton('Ask me again')

  // Assert
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
})
