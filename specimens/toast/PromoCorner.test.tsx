// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import PromoCorner from './PromoCorner.tsx'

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
    root.render(<PromoCorner initialState={initialState} />)
  })
}

/**
 * Presses a control the way a mouse does: one click.
 *
 * @param label - The words it shows or its name.
 * @throws When the page has no such control.
 */
async function press(label: string): Promise<void> {
  const control = Array.from(container.querySelectorAll('button, a')).find(
    (candidate) =>
      candidate.textContent.trim() === label ||
      candidate.getAttribute('aria-label') === label,
  )
  // A control the page does not have is a mistake of the test
  if (control === undefined) {
    throw new Error(`The page has no control named ${label}.`)
  }
  await act(async () => {
    control.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
  })
}

test('the open state shows the card with its sentence, its call to action and a close control', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const card = Array.from(container.querySelectorAll('[role="status"]')).at(-1)

  // Assert
  expect(card?.textContent).toContain(
    'Try the Team plan free for up to 14 days!',
  )
  expect(card?.querySelector('a')?.textContent).toBe('Start the free trial')
  expect(card?.querySelector('button')?.getAttribute('aria-label')).toBe(
    'Close the offer',
  )
})

test('the close disc dismisses the card for good and the focus goes to the page heading', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press('Close the offer')

  // Assert
  expect(container.querySelector('[role="status"] a')).toBeNull()
  expect(document.activeElement?.textContent).toBe('Plans')
})

test('the page brings a dismissed card back', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press('Show the card again')

  // Assert
  expect(container.querySelector('[role="status"] a')).not.toBeNull()
})

test('a press on the call to action leaves the card where it is and says what a real page would do', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press('Start the free trial')

  // Assert
  expect(container.querySelector('[role="status"] a')).not.toBeNull()
  expect(container.textContent).toContain(
    'In a real page the button opens the sign-up for the trial.',
  )
})
