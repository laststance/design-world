// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import TheThreeDots from './TheThreeDots.tsx'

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
 * Draws the page and waits until it is on the screen.
 *
 * @param initialState - The state the specimen starts in.
 * @returns Nothing: the page is in `container`.
 */
async function drawPage(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<TheThreeDots initialState={initialState} />)
  })
}

/**
 * Lets the timers and the focus work of the menu run.
 *
 * @param milliseconds - How long to wait.
 * @returns Nothing.
 */
async function wait(milliseconds: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds)
    })
  })
}

/**
 * Finds the three dots button of a document.
 *
 * @param name - The document's name.
 * @returns The button.
 * @throws When no row has the document.
 */
function dotsOf(name: string): HTMLElement {
  const button = document.querySelector<HTMLElement>(
    `[aria-label="More actions for ${name}"]`,
  )
  // A document the list lacks is a mistake the test must show
  if (button === null) {
    throw new Error(`The list has no row for ${name}.`)
  }
  return button
}

/**
 * Finds an item of the open menu by its words.
 *
 * @param words - The item's text.
 * @returns The item.
 * @throws When the open menu has no such item.
 */
function item(words: string): HTMLElement {
  const found = Array.from(
    document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ).find((candidate) => candidate.textContent.startsWith(words))
  // An item the menu lacks is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The menu has no item ${words}.`)
  }
  return found
}

/**
 * Opens the menu of a document by pressing its three dots, and waits for the menu to settle.
 *
 * @param name - The document's name.
 * @returns Nothing: the menu is open.
 */
async function openMenuOf(name: string): Promise<void> {
  await act(async () => {
    dotsOf(name).click()
  })
  await wait(50)
}

/**
 * Chooses an item of the open menu by pressing it, and waits for the menu to close.
 *
 * @param words - The item's text.
 * @returns Nothing: the choice is made.
 */
async function choose(words: string): Promise<void> {
  await act(async () => {
    item(words).click()
  })
  await wait(50)
}

/**
 * Reads the name of the list's state from the status panel.
 *
 * @returns The state's name.
 */
function phaseName(): string {
  return container.querySelector('[data-list-phase]')?.textContent ?? ''
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the names of the documents the list shows, top to bottom.
 *
 * @returns The names.
 */
function rowNames(): (string | undefined)[] {
  return Array.from(
    container.querySelectorAll('li[data-document-id] p:first-of-type'),
    (name) => name.textContent,
  )
}

test('the list starts at rest with six documents, each with a three dots button named after it, and no menu open', async () => {
  // Arrange
  // Act
  await drawPage('closed')

  // Assert
  expect(rowNames()).toEqual([
    'Quarterly plan',
    'Release notes',
    'Team handbook',
    'Budget sheet',
    'Design review',
    'Launch checklist',
  ])
  expect(dotsOf('Quarterly plan').getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('[role="menu"]')).toBeNull()
  expect(phaseName()).toBe('Rest')
})

test('pressing the three dots of a row opens its menu of five items, says the button is expanded, and names the state Menu open', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await openMenuOf('Budget sheet')

  // Assert
  const items = Array.from(
    document.querySelectorAll('[role="menuitem"]'),
    (found) => found.textContent,
  )
  expect(items).toEqual([
    'Rename…',
    'Duplicate',
    'Move to…',
    'PublishOffline',
    'Delete',
  ])
  expect(dotsOf('Budget sheet').getAttribute('aria-expanded')).toBe('true')
  expect(phaseName()).toBe('Menu open')
  expect(statusText()).toBe('Menu open for Budget sheet.')
})

test('the Publish item is disabled and says Offline, and the Delete item stands apart under a line', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await openMenuOf('Budget sheet')

  // Assert
  expect(item('Publish').getAttribute('aria-disabled')).toBe('true')
  expect(item('Publish').textContent).toBe('PublishOffline')
  expect(item('Delete').getAttribute('aria-disabled')).toBeNull()
  const separator = document.querySelector('[role="menu"] [role="separator"]')
  expect(separator?.nextElementSibling).toBe(item('Delete'))
})

test('a page that starts open shows the menu of the second row at once and says so', async () => {
  // Arrange
  // Act
  await drawPage('open')
  await wait(50)

  // Assert
  expect(document.querySelectorAll('[role="menuitem"]')).toHaveLength(5)
  expect(dotsOf('Release notes').getAttribute('aria-expanded')).toBe('true')
  expect(phaseName()).toBe('Menu open')
  expect(statusText()).toBe('Menu open for Release notes.')
})

test('choosing Rename closes the menu, says what was chosen, names the row in words and names the state Chosen', async () => {
  // Arrange
  await drawPage('closed')
  await openMenuOf('Budget sheet')

  // Act
  await choose('Rename')

  // Assert
  expect(document.querySelector('[role="menu"]')).toBeNull()
  expect(statusText()).toBe('Rename chosen for Budget sheet.')
  expect(phaseName()).toBe('Chosen')
  const row = container.querySelector('[data-document-id="budget-sheet"]')
  expect(row?.hasAttribute('data-chosen')).toBe(true)
  expect(row?.textContent).toContain('Rename chosen')
})

test('choosing the disabled Publish item does nothing and leaves the menu open', async () => {
  // Arrange
  await drawPage('closed')
  await openMenuOf('Budget sheet')

  // Act
  await act(async () => {
    item('Publish').click()
  })
  await wait(50)

  // Assert
  expect(document.querySelector('[role="menu"]')).not.toBeNull()
  expect(statusText()).toBe('Menu open for Budget sheet.')
})

test('Escape closes the menu, says so, and puts the focus back on the three dots that opened it', async () => {
  // Arrange
  await drawPage('closed')
  await openMenuOf('Budget sheet')

  // Act
  await act(async () => {
    item('Rename').dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await wait(50)

  // Assert
  expect(document.querySelector('[role="menu"]')).toBeNull()
  expect(statusText()).toBe('Menu closed.')
  expect(document.activeElement).toBe(dotsOf('Budget sheet'))
})

test('Delete takes the row away and moves the focus to the three dots of the row that took its place', async () => {
  // Arrange
  await drawPage('closed')
  await openMenuOf('Team handbook')

  // Act
  await choose('Delete')

  // Assert
  expect(rowNames()).toEqual([
    'Quarterly plan',
    'Release notes',
    'Budget sheet',
    'Design review',
    'Launch checklist',
  ])
  expect(statusText()).toBe('Deleted Team handbook. 5 documents left.')
  expect(document.activeElement).toBe(dotsOf('Budget sheet'))
})

test('deleting every document shows No documents with a way back, and restoring brings the six rows back with the focus on the first', async () => {
  // Arrange
  await drawPage('closed')
  const names = [
    'Quarterly plan',
    'Release notes',
    'Team handbook',
    'Budget sheet',
    'Design review',
    'Launch checklist',
  ]

  // Act
  // Each row is deleted from its own menu, top to bottom
  for (const name of names) {
    await openMenuOf(name)
    await choose('Delete')
  }
  const emptyText = container.textContent
  const restoreButton =
    document.querySelector<HTMLElement>('#restore-documents')
  const focusedAfterLastDelete = document.activeElement
  await act(async () => {
    restoreButton?.click()
  })
  await wait(50)

  // Assert
  expect(emptyText).toContain('No documents')
  expect(phaseName()).toBe('Rest')
  expect(focusedAfterLastDelete).toBe(restoreButton)
  expect(rowNames()).toHaveLength(6)
  expect(statusText()).toBe('Restored 6 documents.')
  expect(document.activeElement).toBe(dotsOf('Quarterly plan'))
})

test('Duplicate puts a copy under its row and marks the copy', async () => {
  // Arrange
  await drawPage('closed')
  await openMenuOf('Budget sheet')

  // Act
  await choose('Duplicate')

  // Assert
  expect(rowNames()).toContain('Budget sheet copy')
  expect(statusText()).toBe('Duplicated Budget sheet as Budget sheet copy.')
  expect(phaseName()).toBe('Chosen')
})

test('the Vertical choice stands the dots of every row up, and says so', async () => {
  // Arrange
  await drawPage('closed')
  const vertical = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((radio) => radio.textContent === 'Vertical')

  // Act
  await act(async () => {
    vertical?.click()
  })

  // Assert
  const standing = dotsOf('Quarterly plan').firstElementChild
  expect(standing?.className).toContain('flex-col')
  expect(statusText()).toBe('The dots are now vertical.')
})
