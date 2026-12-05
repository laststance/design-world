// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import MenuBar from './MenuBar.tsx'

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
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<MenuBar />)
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
 * Finds a word of the menu bar by its text.
 *
 * @param name - The word.
 * @returns The trigger button.
 * @throws When the bar has no such word.
 */
function barWord(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('[role="menubar"] button'),
  ).find((candidate) => candidate.textContent.trim() === name)
  // A word the bar does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The menu bar has no word ${name}.`)
  }
  return button
}

/**
 * Lists the texts of the items in the open menu, in order.
 *
 * @returns The items' text.
 */
function openItems(): string[] {
  return Array.from(
    document.querySelectorAll(
      '[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemcheckbox"], [role="menu"] [role="menuitemradio"]',
    ),
  ).map((item) => item.textContent.trim())
}

/**
 * Finds an item of the open menu by the start of its text.
 *
 * @param start - How the item's text starts.
 * @returns The item.
 * @throws When no item starts so.
 */
function itemStarting(start: string): Element {
  const item = Array.from(
    document.querySelectorAll(
      '[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemcheckbox"], [role="menu"] [role="menuitemradio"]',
    ),
  ).find((candidate) => candidate.textContent.trim().startsWith(start))
  // An item the menu does not have is a mistake of the test
  if (item === undefined) {
    throw new Error(`The open menu has no item that starts with ${start}.`)
  }
  return item
}

test('the bar is a menubar named Notes with the words File, Edit and View', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const bar = container.querySelector('[role="menubar"]')
  const words = Array.from(bar?.querySelectorAll('button') ?? []).map(
    (button) => button.textContent.trim(),
  )

  // Assert
  expect(bar?.getAttribute('aria-label')).toBe('Notes')
  expect(words).toEqual(['File', 'Edit', 'View'])
})

test('pressing File opens a menu with New note, Save and Close note, and the word says it is expanded', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(barWord('File'))

  // Assert
  expect(barWord('File').getAttribute('aria-expanded')).toBe('true')
  expect(openItems()).toEqual([
    'New noteCtrl+N',
    'SaveCtrl+S',
    'Close noteCtrl+W',
  ])
})

test('the Edit menu keeps Undo and Redo switched off', async () => {
  // Arrange
  await drawSpecimen()
  await press(barWord('Edit'))

  // Act
  const undo = itemStarting('Undo')
  const redo = itemStarting('Redo')

  // Assert
  expect(undo.getAttribute('aria-disabled')).toBe('true')
  expect(redo.getAttribute('aria-disabled')).toBe('true')
})

test('choosing Save closes the menu and the status line says what was chosen', async () => {
  // Arrange
  await drawSpecimen()
  await press(barWord('File'))

  // Act
  await press(itemStarting('Save'))

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last choice: Chose Save. The menu closed.',
  )
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('ticking Show ruler draws the ruler above the note and keeps the menu open', async () => {
  // Arrange
  await drawSpecimen()
  await press(barWord('View'))

  // Act
  await press(itemStarting('Show ruler'))

  // Assert
  expect(
    container.querySelector('[class*="repeating-linear-gradient"]'),
  ).not.toBeNull()
  expect(document.querySelector('[role="menu"]')).not.toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last choice: The ruler is shown. The menu stayed open.',
  )
})

test('choosing the Large text size makes the note text large', async () => {
  // Arrange
  await drawSpecimen()
  await press(barWord('View'))

  // Act
  await press(itemStarting('Large'))

  // Assert
  expect(container.querySelector('h2')?.parentElement?.className).toContain(
    'text-xl',
  )
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last choice: The text is large. The menu stayed open.',
  )
})

test('the status line stands above the window, where no open menu can cover it', async () => {
  // Arrange
  await drawSpecimen()
  const status = container.querySelector('[role="status"]')
  const bar = container.querySelector('[role="menubar"]')

  // Act
  const position = status?.compareDocumentPosition(bar ?? document.body) ?? 0

  // Assert
  // The bar follows the status line in the page (DOCUMENT_POSITION_FOLLOWING is 4)
  expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBe(4)
})

test('an open menu is drawn inside the main area, so that no part of the page lies outside a landmark', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(barWord('File'))

  // Assert
  expect(
    container
      .querySelector('main')
      ?.contains(document.querySelector('[role="menu"]')),
  ).toBe(true)
})

test('an open menu says the keys lit its highlight until the pointer moves it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(barWord('File'))

  // Assert
  expect(
    document.querySelector('[role="menu"]')?.getAttribute('data-lit-by'),
  ).toBe('keys')
})

test("the key pins the outline on the keys' sample and none on the pointer's", async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const samples = Array.from(
    container.querySelectorAll(
      'section[aria-labelledby="states-heading"] [data-lit-by]',
    ),
  ).map((sample) => sample.getAttribute('data-lit-by'))

  // Assert
  expect(samples).toEqual(['keys', 'pointer', 'keys', 'keys'])
})

test('the state key names ten states from Resting to After a choice', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('section[aria-labelledby="states-heading"] h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Resting',
    'Hover',
    'Keyboard focus',
    'Menu open',
    'Neighbour hovered',
    'Item highlighted',
    'Item under the pointer',
    'Item disabled',
    'Item ticked',
    'After a choice',
  ])
})
