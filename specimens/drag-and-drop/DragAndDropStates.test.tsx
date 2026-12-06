// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import DragAndDropStates from './DragAndDropStates.tsx'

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

/** Draws the specimen and waits until it is on the page. */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<DragAndDropStates />)
  })
}

/**
 * Finds the grip of a task by the name it is given.
 *
 * @param title - The task's words.
 * @returns The grip's button.
 * @throws When the page has no such grip.
 */
function grip(title: string): HTMLButtonElement {
  const found = container.querySelector(`[aria-label="Reorder ${title}"]`)
  // A test only asks for a grip that the page has
  if (!(found instanceof HTMLButtonElement)) {
    throw new Error(`The page has no grip "${title}".`)
  }
  return found
}

/**
 * Presses a key on an element.
 *
 * @param element - The element that has the focus.
 * @param key - The key's name.
 */
async function press(element: Element, key: string): Promise<void> {
  await act(async () => {
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Lists the tasks of the list, first to last.
 *
 * @returns The names of the grips, in order.
 */
function order(): string[] {
  return Array.from(
    container.querySelectorAll('[data-item-id] button[aria-label]'),
  ).map((button) => button.getAttribute('aria-label') ?? '')
}

/**
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the list has four tasks, each with a grip named after it, and nothing to undo', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = order()

  // Assert
  expect(names).toEqual([
    'Reorder Draft the brief',
    'Reorder Send invoice',
    'Reorder Review files',
    'Reorder Book the demo',
  ])
  expect(statusText()).toBe('Nothing moved yet.')
  expect(
    Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Undo move')
      ?.getAttribute('aria-disabled'),
  ).toBe('true')
})

test('Space picks a task up, the arrows move the landing line, Space drops it where it lands', async () => {
  // Arrange
  await drawSpecimen()
  const invoice = grip('Send invoice')

  // Act
  await press(invoice, ' ')
  const pressedWhileHeld = grip('Send invoice').getAttribute('aria-pressed')
  await press(invoice, 'ArrowDown')
  await press(invoice, 'ArrowDown')
  await press(invoice, ' ')

  // Assert
  expect(pressedWhileHeld).toBe('true')
  expect(order()).toEqual([
    'Reorder Draft the brief',
    'Reorder Review files',
    'Reorder Book the demo',
    'Reorder Send invoice',
  ])
  expect(statusText()).toBe('Send invoice moved to 4 of 4, the last place.')
  expect(grip('Send invoice').getAttribute('aria-pressed')).toBe('false')
})

test('Escape puts a picked up task back where it was', async () => {
  // Arrange
  await drawSpecimen()
  const files = grip('Review files')
  await press(files, ' ')
  await press(files, 'ArrowUp')

  // Act
  await press(files, 'Escape')

  // Assert
  expect(order()[2]).toBe('Reorder Review files')
  expect(statusText()).toBe('Review files put back at 3 of 4.')
})

test('while a task is in hand the list says it is open, so that Escape is the list and not the frame', async () => {
  // Arrange
  await drawSpecimen()
  const list = container.querySelector('[data-specimen-overlay]')
  const openAtRest = list?.hasAttribute('data-open')

  // Act
  await press(grip('Draft the brief'), ' ')

  // Assert
  expect(openAtRest).toBe(false)
  expect(list?.hasAttribute('data-open')).toBe(true)
})

test('Undo puts the order before the last drop back and says so', async () => {
  // Arrange
  await drawSpecimen()
  const brief = grip('Draft the brief')
  await press(brief, ' ')
  await press(brief, 'End')
  await press(brief, ' ')
  const undo = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Undo move',
  )

  // Act
  await act(async () => {
    undo?.click()
  })

  // Assert
  expect(order()[0]).toBe('Reorder Draft the brief')
  expect(statusText()).toBe('Move undone.')
})

test('the key under the list names every moment of a drag', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Grab handle hover',
    'Focus',
    'Picked up',
    'Dragging over a target',
    'Drop target accepting',
    'Drop target refusing',
    'Dropped',
    'Disabled',
  ])
})
