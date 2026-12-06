// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import ContextMenuStates from './ContextMenuStates.tsx'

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

/** Draws the specimen and waits until its rows are on the page. */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ContextMenuStates />)
  })
}

/**
 * Finds a row's button by the name of its file or of the empty space.
 *
 * @param name - The words the row starts with.
 * @returns The row's button.
 * @throws When the page has no such row.
 */
function row(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.startsWith(name),
  )
  // A test only asks for a row that the page has
  if (!(found instanceof HTMLButtonElement)) {
    throw new Error(`The page has no row "${name}".`)
  }
  return found
}

/**
 * Asks for the context menu of an element the way a right click does.
 *
 * @param element - The element that is right clicked.
 */
async function rightClick(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 30,
        clientY: 30,
      }),
    )
  })
}

/**
 * Lists the entries of the menu that is open.
 *
 * @returns Each entry's role and words, in order.
 */
function openEntries(): string[] {
  return Array.from(
    document.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"]'),
  ).map(
    (item) => `${item.getAttribute('role') ?? ''}: ${item.textContent.trim()}`,
  )
}

/**
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the folder lists three files and the empty space as rows that say they open a menu', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const rows = [
    'Invoice-1041.pdf',
    'Receipt-0312.png',
    'Quote-0907.pdf',
    'Empty space in Invoices',
  ].map((name) => row(name).getAttribute('aria-haspopup'))

  // Assert
  expect(rows).toEqual(['menu', 'menu', 'menu', 'menu'])
  expect(statusText()).toBe('Last choice: Nothing chosen yet.')
})

test('a right click on a file opens a menu of its entries, with the pin as a checkbox', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await rightClick(row('Invoice-1041.pdf'))

  // Assert
  expect(openEntries()).toEqual([
    'menuitem: OpenEnter',
    'menuitem: RenameF2',
    'menuitem: DuplicateCtrl+D',
    'menuitemcheckbox: Pin to top',
    'menuitem: Move to',
    'menuitem: DeleteDel',
  ])
})

test('a right click on the empty space opens other entries, and Paste says why it is off', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await rightClick(row('Empty space in Invoices'))

  // Assert
  expect(openEntries()).toEqual([
    'menuitem: New folderCtrl+N',
    'menuitem: Select allCtrl+A',
    'menuitem: PasteCtrl+VNothing copied yet',
  ])
})

test('choosing Rename closes the menu and the status line says what it would have done', async () => {
  // Arrange
  await drawSpecimen()
  await rightClick(row('Receipt-0312.png'))
  const rename = Array.from(
    document.querySelectorAll('[role="menuitem"]'),
  ).find((item) => item.textContent.startsWith('Rename'))

  // Act
  await act(async () => {
    rename?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

  // Assert
  expect(statusText()).toBe(
    'Last choice: Chose Rename on Receipt-0312.png. Nothing is changed.',
  )
  expect(openEntries()).toEqual([])
})

test('a press with no pointer on a row stands in for the right click and opens its menu', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    row('Quote-0907.pdf').click()
  })

  // Assert
  expect(openEntries()).toHaveLength(6)
})
