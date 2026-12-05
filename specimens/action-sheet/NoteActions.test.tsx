// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import NoteActions from './NoteActions.tsx'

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
    root.render(<NoteActions initialState={initialState} />)
  })
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element to press.
 */
async function press(element: Element): Promise<void> {
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (element instanceof HTMLElement) {
      element.click()
    }
  })
}

/**
 * Finds the open sheet.
 *
 * @returns The sheet, or `null` while none is open.
 */
function openSheet(): HTMLElement | null {
  return document.querySelector('[role="dialog"]')
}

/**
 * Lists the words of the rows of the open sheet, from the top, Cancel last.
 *
 * @returns The rows' text.
 */
function rowWords(): string[] {
  return Array.from(openSheet()?.querySelectorAll('button') ?? []).map(
    (button) => button.textContent.trim(),
  )
}

/**
 * Finds a row of the open sheet by the words it starts with.
 *
 * @param words - The start of the row's text.
 * @returns The row.
 * @throws When no row starts with the words.
 */
function rowNamed(words: string): HTMLButtonElement {
  const row = Array.from(openSheet()?.querySelectorAll('button') ?? []).find(
    (candidate) => candidate.textContent.trim().startsWith(words),
  )
  // A row the sheet does not have is a mistake of the test
  if (row === undefined) {
    throw new Error(`The sheet has no row that starts with ${words}.`)
  }
  return row
}

/**
 * Presses a key on an element, as the keyboard does, and lets the page answer.
 *
 * @param target - The element the key goes to.
 * @param key - The key's name.
 */
async function pressKey(target: EventTarget, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
}

/**
 * Reads the status line of the page, which says the last choice.
 *
 * @returns Its text.
 */
function lastChoice(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the closed state shows the two openers and no sheet', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const openers = Array.from(container.querySelectorAll('ul button')).map(
    (button) => button.textContent.trim(),
  )

  // Assert
  expect(openers).toEqual(['More', 'Close note'])
  expect(openSheet()).toBeNull()
})

test('the open state shows the sheet of the unsaved note with a title, a message, the destructive row first and Cancel last', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const sheet = openSheet()
  const title = sheet?.querySelector('h2')?.textContent
  const description = sheet?.querySelector('p')?.textContent

  // Assert
  expect(title).toBe('Trip ideas has unsaved changes')
  expect(description).toBe('Choose what happens to your edits.')
  expect(rowWords()).toEqual(['Delete draft', 'Save draft', 'Cancel'])
})

test('pressing More raises a sheet with no visible title, four rows and Cancel, and the row that is off says why', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(container.querySelector('ul button') ?? container)
  const sheet = openSheet()

  // Assert
  expect(sheet?.querySelector('h2')?.className).toContain('sr-only')
  expect(sheet?.querySelector('h2')?.textContent).toBe(
    'More actions for Trip ideas',
  )
  expect(rowWords()).toEqual([
    'Share link',
    'Duplicate',
    'Move to folderNeeds a second folder',
    'Export as PDF with comments and tracked changes',
    'Cancel',
  ])
  expect(rowNamed('Move to folder').getAttribute('aria-disabled')).toBe('true')
})

test('choosing Save draft closes the sheet and the status line names the choice', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(rowNamed('Save draft'))

  // Assert
  expect(openSheet()).toBeNull()
  expect(lastChoice()).toContain('Chose Save draft.')
})

test('pressing the row that is off keeps the sheet open and the status line unchanged', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(container.querySelector('ul button') ?? container)

  // Act
  await press(rowNamed('Move to folder'))

  // Assert
  expect(openSheet()).not.toBeNull()
  expect(lastChoice()).toContain('Nothing has been chosen yet.')
})

test('the Cancel row closes the sheet and the status line says it was cancelled with that row', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(rowNamed('Cancel'))

  // Assert
  expect(openSheet()).toBeNull()
  expect(lastChoice()).toContain(
    'Cancelled with the Cancel row. Nothing changed.',
  )
})

test('the Down arrow moves focus to the next row, End goes to Cancel and Up comes back', async () => {
  // Arrange
  await drawSpecimen('open')
  const first = rowNamed('Delete draft')
  await act(async () => {
    first.focus()
  })

  // Act
  await pressKey(first, 'ArrowDown')
  const afterDown = document.activeElement?.textContent.trim()
  await pressKey(document.activeElement ?? first, 'End')
  const afterEnd = document.activeElement?.textContent.trim()
  await pressKey(document.activeElement ?? first, 'ArrowUp')
  const afterUp = document.activeElement?.textContent.trim()

  // Assert
  expect(afterDown).toBe('Save draft')
  expect(afterEnd).toBe('Cancel')
  expect(afterUp).toBe('Save draft')
})
