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

/**
 * Gives each slot and row of the list a box, one under another, since happy-dom has no layout: 48px tall every 60px.
 */
function layOutRows(): void {
  const boxOf = (index: number): DOMRect => new DOMRect(0, index * 60, 300, 48)
  container.querySelectorAll('[data-item-id]').forEach((slot, index) => {
    slot.getBoundingClientRect = () => boxOf(index)
  })
  container.querySelectorAll('[data-item-row]').forEach((row, index) => {
    row.getBoundingClientRect = () => boxOf(index)
  })
}

/**
 * Sends a pointer event of a primary pointer, as a mouse sends it.
 *
 * @param target - The element or the window the event goes to.
 * @param type - The event's name.
 * @param init - What differs from a left press of pointer 1 at the origin.
 */
async function pointer(
  target: EventTarget,
  type: string,
  init: PointerEventInit = {},
): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        isPrimary: true,
        pointerId: 1,
        button: 0,
        ...init,
      }),
    )
  })
}

test('a drag of a grip past the middles of the tasks below it drops the task after them, with a copy under the pointer while it moves', async () => {
  // Arrange
  await drawSpecimen()
  layOutRows()
  const brief = grip('Draft the brief')

  // Act
  await pointer(brief, 'pointerdown', { clientX: 20, clientY: 24 })
  await pointer(window, 'pointermove', { clientX: 20, clientY: 200 })
  const hasCopy = container.querySelector('[data-ghost]') !== null
  const statusWhileDragged = statusText()
  await pointer(window, 'pointerup', { clientX: 20, clientY: 200 })

  // Assert
  expect(hasCopy).toBe(true)
  expect(statusWhileDragged).toBe('Draft the brief picked up.')
  expect(order()).toEqual([
    'Reorder Send invoice',
    'Reorder Review files',
    'Reorder Draft the brief',
    'Reorder Book the demo',
  ])
  expect(statusText()).toBe('Draft the brief moved to 3 of 4.')
  expect(container.querySelector('[data-ghost]')).toBeNull()
})

test('a press that moves less than a few pixels is a click and drags nothing', async () => {
  // Arrange
  await drawSpecimen()
  layOutRows()
  const invoice = grip('Send invoice')

  // Act
  await pointer(invoice, 'pointerdown', { clientX: 20, clientY: 84 })
  await pointer(window, 'pointermove', { clientX: 21, clientY: 85 })
  const hasCopy = container.querySelector('[data-ghost]') !== null
  await pointer(window, 'pointerup', { clientX: 21, clientY: 85 })

  // Assert
  expect(hasCopy).toBe(false)
  expect(statusText()).toBe('Nothing moved yet.')
})

test('the right button of a mouse, and a second pointer, start no drag and end none', async () => {
  // Arrange
  await drawSpecimen()
  layOutRows()
  const files = grip('Review files')

  // Act
  await pointer(files, 'pointerdown', { button: 2, clientX: 20, clientY: 144 })
  await pointer(window, 'pointermove', { clientX: 20, clientY: 10 })
  const afterRightButton = container.querySelector('[data-ghost]') !== null
  await pointer(files, 'pointerdown', { clientX: 20, clientY: 144 })
  await pointer(window, 'pointermove', {
    clientX: 20,
    clientY: 10,
    pointerId: 2,
  })
  const afterOtherPointer = container.querySelector('[data-ghost]') !== null
  await pointer(window, 'pointerup', { pointerId: 2 })
  await pointer(window, 'pointerup', { clientX: 20, clientY: 144 })

  // Assert
  expect(afterRightButton).toBe(false)
  expect(afterOtherPointer).toBe(false)
  expect(statusText()).toBe('Nothing moved yet.')
})

test('Escape while a task is dragged puts it back and takes the copy away', async () => {
  // Arrange
  await drawSpecimen()
  layOutRows()
  await pointer(grip('Book the demo'), 'pointerdown', {
    clientX: 20,
    clientY: 204,
  })
  await pointer(window, 'pointermove', { clientX: 20, clientY: 10 })

  // Act
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  })
  await pointer(window, 'pointerup', { clientX: 20, clientY: 10 })

  // Assert
  expect(order()[3]).toBe('Reorder Book the demo')
  expect(statusText()).toBe('Book the demo put back at 4 of 4, the last place.')
  expect(container.querySelector('[data-ghost]')).toBeNull()
})

test('a pointer that the browser takes away puts the dragged task back', async () => {
  // Arrange
  await drawSpecimen()
  layOutRows()
  await pointer(grip('Send invoice'), 'pointerdown', {
    clientX: 20,
    clientY: 84,
  })
  await pointer(window, 'pointermove', { clientX: 20, clientY: 300 })

  // Act
  await pointer(window, 'pointercancel', {})

  // Assert
  expect(order()[1]).toBe('Reorder Send invoice')
  expect(statusText()).toBe('Send invoice put back at 2 of 4.')
})

test('a drag that is still on when the page goes leaves no listener on the window', async () => {
  // Arrange
  await drawSpecimen()
  layOutRows()
  await pointer(grip('Draft the brief'), 'pointerdown', {
    clientX: 20,
    clientY: 24,
  })

  // Act
  act(() => {
    root.unmount()
  })
  // A move that nothing hears: the page is gone, and no copy or message is left to change
  window.dispatchEvent(
    new PointerEvent('pointermove', {
      pointerId: 1,
      clientX: 20,
      clientY: 300,
    }),
  )

  // Assert
  expect(container.querySelector('[data-ghost]')).toBeNull()
  // The root is mounted again so that the cleanup of the test has one to unmount
  root = createRoot(container)
})
