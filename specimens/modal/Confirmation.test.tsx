// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Confirmation from './Confirmation.tsx'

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

/** Draws the specimen with its dialog closed and waits until it is on the page. */
async function drawClosed(): Promise<void> {
  await act(async () => {
    root.render(<Confirmation initialState="closed" />)
  })
}

/**
 * Presses a button the way a mouse does, one click whose `detail` counts one press, inside a part of the page.
 *
 * @param within - The part of the page that holds the button: the dialog or the whole page.
 * @param name - The words the button shows, or its name.
 * @throws When the part has no such button.
 */
async function pressButton(within: ParentNode, name: string): Promise<void> {
  const button = Array.from(within.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name ||
      (candidate.getAttribute('aria-label') === null &&
        candidate.textContent.trim() === name),
  )
  // A button the part does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  await act(async () => {
    button.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }),
    )
  })
}

/**
 * Finds the open dialog.
 *
 * @returns The dialog.
 * @throws When no dialog is open.
 */
function openDialog(): Element {
  const dialog = document.querySelector('[role="alertdialog"]')
  // A dialog that is not open is a mistake of the test
  if (dialog === null) {
    throw new Error('No dialog is open.')
  }
  return dialog
}

/**
 * Reads the names of the files the list shows, in order.
 *
 * @returns The names.
 */
function fileNames(): string[] {
  return Array.from(document.querySelectorAll('[aria-label^="Delete "]')).map(
    (button) =>
      button.getAttribute('aria-label')?.slice('Delete '.length) ?? '',
  )
}

/**
 * Reads the words of the page, for the count and the line under the list.
 *
 * @returns The page's text.
 */
function pageText(): string {
  return document.body.textContent
}

test('the dialog’s Delete takes the file out of the list, the count says 5 files, and a line under the list offers Undo', async () => {
  // Arrange
  await drawClosed()
  await pressButton(document, 'Delete Budget sheet')

  // Act
  await pressButton(openDialog(), 'Delete')

  // Assert
  expect(fileNames()).toEqual([
    'Quarterly plan',
    'Release notes',
    'Team handbook',
    'Design review',
    'Launch checklist',
  ])
  expect(pageText()).toContain('5 files')
  expect(pageText()).toContain('Budget sheet moved to the bin.')
  expect(document.getElementById('bin-undo')?.textContent).toBe('Undo')
})

test('Undo brings each file back to its own place, the last one first, and the count back to 6 files', async () => {
  // Arrange
  await drawClosed()
  await pressButton(document, 'Delete Quarterly plan')
  await pressButton(openDialog(), 'Delete')
  await pressButton(document, 'Delete Design review')
  await pressButton(openDialog(), 'Delete')
  const afterTwo = pageText()

  // Act
  await pressButton(document, 'Undo')
  const afterOneUndo = pageText()
  await pressButton(document, 'Undo')

  // Assert
  expect(afterTwo).toContain('4 files')
  expect(afterTwo).toContain('Design review moved to the bin.')
  expect(afterOneUndo).toContain('Quarterly plan moved to the bin.')
  expect(fileNames()).toEqual([
    'Quarterly plan',
    'Release notes',
    'Team handbook',
    'Budget sheet',
    'Design review',
    'Launch checklist',
  ])
  expect(pageText()).toContain('6 files')
  expect(document.getElementById('bin-undo')).toBeNull()
})

test('Cancel closes the dialog with every file still in the list', async () => {
  // Arrange
  await drawClosed()
  await pressButton(document, 'Delete Team handbook')

  // Act
  await pressButton(openDialog(), 'Cancel')

  // Assert
  expect(fileNames()).toHaveLength(6)
  expect(pageText()).toContain('6 files')
  expect(document.getElementById('bin-undo')).toBeNull()
})

test('the list says 1 file when five of the six are in the bin', async () => {
  // Arrange
  await drawClosed()

  // Act
  for (const name of [
    'Quarterly plan',
    'Release notes',
    'Team handbook',
    'Budget sheet',
    'Design review',
  ]) {
    await pressButton(document, `Delete ${name}`)
    await pressButton(openDialog(), 'Delete')
  }

  // Assert
  expect(fileNames()).toEqual(['Launch checklist'])
  expect(pageText()).toContain('1 file')
  expect(pageText()).not.toContain('1 files')
})
