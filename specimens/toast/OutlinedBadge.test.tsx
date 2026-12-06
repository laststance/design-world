// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import OutlinedBadge from './OutlinedBadge.tsx'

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
    root.render(<OutlinedBadge initialState={initialState} />)
  })
}

/**
 * Finds a button by the words it shows or its name.
 *
 * @param name - The words or the name.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.textContent.trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Finds the first element of the page that matches a selector and carries the words.
 *
 * @param selector - The selector.
 * @param words - What the element's text is, when it matters; any text when empty.
 * @returns The element.
 * @throws When the page has none.
 */
function elementWith(selector: string, words = ''): HTMLElement {
  const element = Array.from(
    container.querySelectorAll<HTMLElement>(selector),
  ).find((candidate) => words === '' || candidate.textContent === words)
  // An element the page does not have is a mistake of the test
  if (element === undefined) {
    throw new Error(`The page has nothing that matches ${selector}.`)
  }
  return element
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element.
 */
async function press(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.click()
  })
}

/**
 * Reads what a live region of the page holds.
 *
 * @param role - `status` or `alert`.
 * @returns Its text.
 */
function liveText(role: 'status' | 'alert'): string {
  return container.querySelector(`[role="${role}"]`)?.textContent ?? ''
}

test('the open state shows a success toast in the polite live region, held, with its corner badge and a close control', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const words = liveText('status')

  // Assert
  expect(words).toContain('Name was updated')
  expect(words).toContain('Stays until you close it')
  expect(buttonNamed('Close message')).not.toBeNull()
})

test('a failed save puts its toast in the assertive live region and leaves the polite one empty', async () => {
  // Arrange
  await drawSpecimen('closed')
  const failed = elementWith('[role="radio"]', 'Failed')

  // Act
  await press(failed)
  await press(buttonNamed('Save name'))

  // Assert
  expect(liveText('alert')).toContain('Name could not be saved. Try again.')
  expect(liveText('status')).toBe('')
})

test('closing the toast with its cross puts the focus back on Save name', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(buttonNamed('Close message'))

  // Assert
  expect(liveText('status')).toBe('')
  expect(document.activeElement).toBe(buttonNamed('Save name'))
})

test('with messages not held a toast leaves by itself after six seconds', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(buttonNamed('Save name'))
  const wasShown = liveText('status').includes('Name was updated')

  // Act
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6100)
  })

  // Assert
  expect(wasShown).toBe(true)
  expect(liveText('status')).toBe('')
})

test('unticking the hold box on a held toast starts its timer', async () => {
  // Arrange
  await drawSpecimen('open')
  const box = container.querySelector<HTMLInputElement>(
    'input[type="checkbox"]',
  )

  // Act
  await press(elementWith('input[type="checkbox"]'))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6100)
  })

  // Assert
  expect(box?.checked).toBe(false)
  expect(liveText('status')).toBe('')
})
