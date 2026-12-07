// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ReconnectOverlay from './ReconnectOverlay.tsx'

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
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<ReconnectOverlay initialState={initialState} />)
  })
}

/**
 * Lets some time pass.
 *
 * @param ms - How many milliseconds.
 */
async function pass(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

/**
 * Presses a button the way a mouse does: one click.
 *
 * @param name - The words the button shows.
 * @throws When the page has no such button.
 */
async function press(name: string): Promise<void> {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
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
 * Reads what the live region says.
 *
 * @returns Its text.
 */
function spoken(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Says whether the dashboard behind the overlay is set apart. The samples of the key are inert pictures
 * (`aria-hidden`), which no dashboard is.
 *
 * @returns Whether it is inert.
 */
function isDashboardInert(): boolean {
  return container.querySelector('[inert]:not([aria-hidden="true"])') !== null
}

test('the open state shows the overlay with the word Disconnected, the constant hint and an inert dashboard', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const overlayText = container.querySelector('[data-phase]')?.textContent

  // Assert
  expect(overlayText).toContain('Disconnected')
  expect(overlayText).toContain(
    'Check your network. This page tries again by itself.',
  )
  expect(isDashboardInert()).toBe(true)
  expect(spoken()).toBe('Disconnected')
})

test('about a second and a half later the page tries again by itself and the word turns to Connecting', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await pass(1600)

  // Assert
  expect(
    container.querySelector('[data-phase]')?.getAttribute('data-phase'),
  ).toBe('connecting')
  expect(spoken()).toBe('Connecting…')
})

test('the loop goes round and the third try connects: the overlay leaves and the dashboard is reachable', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  // Each step is waited for on its own, since the next timer is set once the page has drawn the one before
  for (const waitMs of [1550, 1850, 1550, 1850, 1550, 1850]) {
    await pass(waitMs)
  }

  // Assert
  expect(container.querySelector('[data-phase]')).toBeNull()
  expect(isDashboardInert()).toBe(false)
  expect(spoken()).toBe('Connected.')
})

test('Try again now starts a try at once, and pausing the loop keeps the overlay as it is however long the wait', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press('Try again now')
  const afterTry = container
    .querySelector('[data-phase]')
    ?.getAttribute('data-phase')
  await press('Pause the loop')
  await pass(60_000)

  // Assert
  expect(afterTry).toBe('connecting')
  expect(
    container.querySelector('[data-phase]')?.getAttribute('data-phase'),
  ).toBe('connecting')
})

test('cutting the connection by hand brings the overlay on a connected page', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press('Cut the connection')

  // Assert
  expect(
    container.querySelector('[data-phase]')?.getAttribute('data-phase'),
  ).toBe('disconnected')
})
