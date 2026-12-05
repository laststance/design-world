// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import PendingStep from './PendingStep.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Renders the specimen in a state.
 *
 * @param initialState - The state the specimen host would hand it.
 */
async function render(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<PendingStep initialState={initialState} />)
  })
}

/**
 * Finds the button of the card.
 *
 * @returns The card's button.
 * @throws When the page has none.
 */
function cardButton(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="dialog"] button')
  // A card with no button is a mistake of the test
  if (found === null) {
    throw new Error('The card has no button.')
  }
  return found
}

/**
 * Finds the specimen's own control, which runs the wait again.
 *
 * @returns The control.
 * @throws When the page has none.
 */
function restartButton(): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('header button'),
  ).find((button) => button.textContent === 'Run the wait again')
  // A page with no such control is a mistake of the test
  if (found === undefined) {
    throw new Error('The page has no control to run the wait again.')
  }
  return found
}

/**
 * Reads the line the live region holds.
 *
 * @returns The status line's text.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('while the receipt is pending the button names the wait in words, is dimmed and is still reachable by the keyboard', async () => {
  // Arrange
  await render('open')

  // Act
  const button = cardButton()

  // Assert
  expect(button.textContent).toBe('Preparing your receipt…')
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(button.hasAttribute('disabled')).toBe(false)
  expect(statusLine()).toBe('Preparing your receipt. This takes a few seconds.')
})

test('a press on the dimmed button changes nothing, so no receipt is opened before it exists', async () => {
  // Arrange
  await render('open')

  // Act
  await act(async () => {
    cardButton().click()
  })

  // Assert
  expect(statusLine()).toBe('Preparing your receipt. This takes a few seconds.')
  expect(cardButton().textContent).toBe('Preparing your receipt…')
})

test('six seconds later the button lights, names the next step and the status line says the receipt is ready', async () => {
  // Arrange
  await render('open')

  // Act
  await act(async () => {
    vi.advanceTimersByTime(6000)
  })

  // Assert
  expect(cardButton().textContent).toBe('Open your receipt')
  expect(cardButton().getAttribute('aria-disabled')).not.toBe('true')
  expect(statusLine()).toBe('Your receipt is ready.')
})

test('pressing the ready button says where a real page would open the receipt', async () => {
  // Arrange
  await render('closed')

  // Act
  await act(async () => {
    cardButton().click()
  })

  // Assert
  expect(statusLine()).toBe('A real page opens the receipt here.')
})

test('the control that runs the wait again is off while the wait runs and starts it again once the receipt is ready', async () => {
  // Arrange
  await render('open')
  const whileWaiting = restartButton().hasAttribute('disabled')
  await act(async () => {
    vi.advanceTimersByTime(6000)
  })

  // Act
  await act(async () => {
    restartButton().click()
  })

  // Assert
  expect(whileWaiting).toBe(true)
  expect(cardButton().textContent).toBe('Preparing your receipt…')
  expect(document.activeElement).toBe(cardButton())
})

test('a specimen that starts closed shows the ready receipt at once', async () => {
  // Arrange
  await render('closed')

  // Act
  const words = cardButton().textContent

  // Assert
  expect(words).toBe('Open your receipt')
  expect(statusLine()).toBe('Your receipt is ready.')
})
