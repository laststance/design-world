// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import FileActions from './FileActions.tsx'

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
    root.render(<FileActions />)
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
 * Finds the Options button.
 *
 * @returns The button.
 * @throws When the specimen has none.
 */
function optionsButton(): HTMLElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === 'Options',
  )
  // The specimen always has its button
  if (button === undefined) {
    throw new Error('The specimen has no Options button.')
  }
  return button
}

/**
 * Lists the names of the items in the open menu, in order.
 *
 * @returns The items' accessible text.
 */
function openItems(): string[] {
  return Array.from(
    document.querySelectorAll(
      '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
    ),
  ).map((item) => item.textContent.trim())
}

test('the Options button says it opens a menu and starts closed', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const button = optionsButton()

  // Assert
  expect(button.getAttribute('aria-haspopup')).toBe('menu')
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('pressing Options opens a menu of items with the one that is off and the one that destroys', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(optionsButton())

  // Assert
  expect(document.querySelector('[role="menu"]')).not.toBeNull()
  expect(optionsButton().getAttribute('aria-expanded')).toBe('true')
  expect(openItems()).toEqual([
    'RenameF2',
    'DuplicateCtrl+D',
    'Move to',
    'Show hidden files',
    'Name',
    'Date modified',
    'Delete',
  ])
  expect(
    Array.from(document.querySelectorAll('[role="menuitem"]'))
      .find((item) => item.textContent.trim() === 'Move to')
      ?.getAttribute('aria-disabled'),
  ).toBe('true')
})

test('choosing Duplicate closes the menu and the status line says what was chosen', async () => {
  // Arrange
  await drawSpecimen()
  await press(optionsButton())
  const duplicate = Array.from(
    document.querySelectorAll('[role="menuitem"]'),
  ).find((item) => item.textContent.startsWith('Duplicate'))

  // Act
  await press(duplicate ?? container)

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last choice: Chose Duplicate. The menu closed.',
  )
})

test('ticking Show hidden files adds the hidden file to the list and keeps the menu open', async () => {
  // Arrange
  await drawSpecimen()
  await press(optionsButton())
  const checkbox = document.querySelector('[role="menuitemcheckbox"]')

  // Act
  await press(checkbox ?? container)

  // Assert
  expect(checkbox?.getAttribute('aria-checked')).toBe('true')
  expect(document.querySelector('[role="menu"]')).not.toBeNull()
  expect(
    Array.from(container.querySelectorAll('ul[aria-label] li')).map(
      (row) => row.firstChild?.textContent,
    ),
  ).toEqual(['.draft-ideas', 'Budget plan', 'Packing list', 'Trip notes'])
})

test('choosing Date modified sorts the files by the day they were edited and keeps the menu open', async () => {
  // Arrange
  await drawSpecimen()
  await press(optionsButton())
  const radio = Array.from(
    document.querySelectorAll('[role="menuitemradio"]'),
  ).find((item) => item.textContent.trim() === 'Date modified')

  // Act
  await press(radio ?? container)

  // Assert
  expect(radio?.getAttribute('aria-checked')).toBe('true')
  expect(
    Array.from(container.querySelectorAll('ul[aria-label] li')).map(
      (row) => row.firstChild?.textContent,
    ),
  ).toEqual(['Packing list', 'Trip notes', 'Budget plan'])
})

test('the key of states names every state of the menu, including the item that is off and the item that destroys', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Closed',
    'Hover',
    'Keyboard focus',
    'Open',
    'Item highlighted',
    'Item disabled',
    'Item ticked',
    'Item that destroys',
    'After a choice',
    'Touch',
  ])
})
