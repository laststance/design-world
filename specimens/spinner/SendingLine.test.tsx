// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import SendingLine from './SendingLine.tsx'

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
 * Draws the specimen in a state.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<SendingLine initialState={initialState} />)
  })
}

/**
 * Finds the order button of the live form, which is the one button before the line.
 *
 * @returns The button.
 * @throws When the page has no order button.
 */
function orderButton(): HTMLButtonElement {
  const button = container.querySelector('section button')
  // A page with no order button is a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('The page has no order button.')
  }
  return button
}

/**
 * Finds the live line under the button.
 *
 * @returns The line's text.
 */
function lineText(): string {
  return container.querySelector('section [role="status"]')?.textContent ?? ''
}

test('started closed, the order button is lit and the line under it is empty', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const button = orderButton()

  // Assert
  expect(button.textContent).toBe('Place order')
  expect(button.getAttribute('aria-disabled')).not.toBe('true')
  expect(lineText()).toBe('')
})

test('pressing the button dims it with its words kept and says in the line that the order is being sent', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await act(async () => {
    orderButton().click()
  })

  // Assert
  expect(orderButton().textContent).toBe('Place order')
  expect(orderButton().getAttribute('aria-disabled')).toBe('true')
  expect(orderButton().getAttribute('aria-busy')).toBe('true')
  expect(lineText()).toBe('Sending your order…')
})

test('the send ends by itself and the line says the order was sent', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    vi.advanceTimersByTime(5000)
  })

  // Assert
  expect(orderButton().textContent).toBe('Order placed')
  expect(lineText()).toBe('Order sent. A receipt is on its way.')
})

test('a press on the dimmed button while the send runs does not start a second send', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    orderButton().click()
    vi.advanceTimersByTime(2000)
  })
  await act(async () => {
    vi.advanceTimersByTime(3000)
  })

  // Assert
  expect(lineText()).toBe('Order sent. A receipt is on its way.')
})
