// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import WorkingPill from './WorkingPill.tsx'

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
 * Finds the button at the pill's end.
 *
 * @returns The pill's button.
 * @throws When the page has none.
 */
function pillButton(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="group"] button')
  // A pill with no button is a mistake of the test
  if (found === null) {
    throw new Error('The pill has no button.')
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

test('the pill arrives working: the label names the agent, the button says Stop and the live region says so once', async () => {
  // Arrange
  await act(async () => {
    root.render(<WorkingPill />)
  })

  // Act
  const label = container.querySelector('[role="group"] p')?.textContent

  // Assert
  expect(label).toBe('Tarnquoll is using the computer...')
  expect(pillButton().textContent).toBe('Stop')
  expect(statusLine()).toBe('Tarnquoll is using the computer.')
})

test('pressing Stop dims the button and says Stopping, and the focus stays on the button', async () => {
  // Arrange
  await act(async () => {
    root.render(<WorkingPill />)
  })
  pillButton().focus()

  // Act
  await act(async () => {
    pillButton().click()
  })

  // Assert
  expect(pillButton().textContent).toBe('Stopping')
  expect(pillButton().getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(pillButton())
  expect(statusLine()).toBe('Stopping Tarnquoll.')
})

test('a second after the stop the pill is stopped, the dots are gone and the button reads Resume', async () => {
  // Arrange
  await act(async () => {
    root.render(<WorkingPill />)
  })
  await act(async () => {
    pillButton().click()
  })

  // Act
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Assert
  expect(pillButton().textContent).toBe('Resume')
  expect(container.querySelector('[role="group"] .wp-dots')).toBeNull()
  expect(statusLine()).toBe('Tarnquoll has stopped.')
})

test('pressing Resume puts the dots and the Stop button back in the same place', async () => {
  // Arrange
  await act(async () => {
    root.render(<WorkingPill />)
  })
  await act(async () => {
    pillButton().click()
  })
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Act
  await act(async () => {
    pillButton().click()
  })

  // Assert
  expect(pillButton().textContent).toBe('Stop')
  expect(container.querySelector('[role="group"] .wp-dots')).not.toBeNull()
  expect(statusLine()).toBe('Tarnquoll is using the computer.')
})
