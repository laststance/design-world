// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TwoColumnKeycaps from './TwoColumnKeycaps.tsx'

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
    root.render(<TwoColumnKeycaps initialState={initialState} />)
  })
}

/**
 * Finds the open dialog.
 *
 * @returns The dialog, or `null` while none is open.
 */
function openDialog(): HTMLElement | null {
  return document.querySelector('[role="dialog"]')
}

/**
 * Presses a key on an element the way a keyboard does: one keydown that bubbles to the document.
 *
 * @param target - Where the press goes.
 * @param key - The key's value.
 */
async function pressKey(target: Element, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

test('the open state shows the dialog with two lists of four shortcuts and a cap for every key', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const dialog = openDialog()
  const rowsOfLists = Array.from(dialog?.querySelectorAll('ul') ?? []).map(
    (list) => list.querySelectorAll('li').length,
  )
  const capCount = dialog?.querySelectorAll('kbd').length

  // Assert
  expect(dialog?.textContent).toContain('Keyboard shortcuts')
  expect(rowsOfLists).toEqual([4, 4])
  expect(capCount).toBe(19)
})

test('a chord is read with the word plus between its caps and Backspace carries its name in words', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const deleteRow = Array.from(openDialog()?.querySelectorAll('li') ?? []).find(
    (row) => row.textContent.startsWith('Delete the note'),
  )

  // Assert
  expect(deleteRow?.textContent).toBe(
    'Delete the noteCtrlplusShiftplusBackspace',
  )
})

test('a question mark pressed outside a field opens the closed dialog, and a second press closes it', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await pressKey(document.body, '?')
  const wasOpened = openDialog() !== null
  await pressKey(document.body, '?')

  // Assert
  expect(wasOpened).toBe(true)
  expect(openDialog()).toBeNull()
})

test('a question mark typed in the search field opens nothing', async () => {
  // Arrange
  await drawSpecimen('closed')
  const field = container.querySelector('input')

  // Act
  await pressKey(field ?? document.body, '?')

  // Assert
  expect(openDialog()).toBeNull()
})

test('the close control carries the name Close and closes the dialog', async () => {
  // Arrange
  await drawSpecimen('open')
  const close = document.querySelector<HTMLButtonElement>(
    'button[aria-label="Close"]',
  )

  // Act
  await act(async () => {
    close?.click()
  })

  // Assert
  expect(close?.getAttribute('aria-label')).toBe('Close')
  expect(openDialog()).toBeNull()
})
