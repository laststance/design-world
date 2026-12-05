// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import EditMenu from './EditMenu.tsx'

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
async function drawSpecimen(initialState: SpecimenState): Promise<void> {
  await act(async () => {
    root.render(<EditMenu initialState={initialState} />)
  })
}

/**
 * Presses an element the way a mouse does: one click.
 *
 * @param element - The element to press.
 */
async function press(element: Element | undefined): Promise<void> {
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (element instanceof HTMLElement) {
      element.click()
    }
  })
}

/**
 * Finds the Edit button.
 *
 * @returns The button.
 * @throws When the specimen has none.
 */
function editButton(): HTMLElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === 'Edit',
  )
  // The specimen always has its button
  if (button === undefined) {
    throw new Error('The specimen has no Edit button.')
  }
  return button
}

/**
 * Finds an item of the open menu by the words it starts with.
 *
 * @param label - The first words of the item.
 * @returns The item, or `undefined` when no open menu has it.
 */
function item(label: string): Element | undefined {
  return Array.from(
    document.querySelectorAll(
      '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
    ),
  ).find((candidate) => candidate.textContent.trim().startsWith(label))
}

/**
 * Lists the lines of the note.
 *
 * @returns The lines' text, in order.
 */
function noteLines(): string[] {
  return Array.from(
    container.querySelectorAll('ul[aria-label="Lines of the note"] li'),
  ).map((line) => line.textContent)
}

/**
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the Edit button says it opens a menu and, in the closed state, starts closed', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const button = editButton()

  // Assert
  expect(button.getAttribute('aria-haspopup')).toBe('menu')
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('[role="menu"]')).toBeNull()
})

test('in the open state the menu is open when the page appears', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const menu = document.querySelector('[role="menu"]')

  // Assert
  expect(menu).not.toBeNull()
  expect(editButton().getAttribute('aria-expanded')).toBe('true')
})

test('pressing Edit opens a menu of commands, groups, a checkbox, two submenus and the command that destroys', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(editButton())

  // Assert
  const labels = Array.from(
    document.querySelectorAll(
      '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
    ),
  ).map((element) => element.textContent.trim())
  expect(labels).toEqual([
    'UndoCtrl+Z',
    'RedoCtrl+Shift+Z',
    'CutCtrl+X',
    'CopyCtrl+C',
    'PasteCtrl+V',
    'Find',
    'Text size',
    'Word wrap',
    'Clear note',
  ])
  expect(
    Array.from(document.querySelectorAll('[role="group"]')).map(
      (group) => group.textContent,
    ),
  ).toEqual(['ClipboardCutCtrl+XCopyCtrl+CPasteCtrl+V', 'ViewWord wrap'])
})

test('Undo, Redo and Paste are off while the note is whole and the clipboard empty', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await press(editButton())

  // Assert
  expect(item('Undo')?.getAttribute('aria-disabled')).toBe('true')
  expect(item('Redo')?.getAttribute('aria-disabled')).toBe('true')
  expect(item('Paste')?.getAttribute('aria-disabled')).toBe('true')
  expect(item('Cut')?.hasAttribute('aria-disabled')).toBe(false)
})

test('choosing Cut takes the last line out of the note, closes the menu and switches Undo and Paste on', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(editButton())

  // Act
  await press(item('Cut'))
  await press(editButton())

  // Assert
  expect(noteLines()).toHaveLength(2)
  expect(statusText()).toBe(
    'Last choice: Cut the last line to the clipboard. The menu closed.',
  )
  expect(item('Undo')?.hasAttribute('aria-disabled')).toBe(false)
  expect(item('Paste')?.hasAttribute('aria-disabled')).toBe(false)
})

test('choosing Clear note empties the note and says Undo brings it back', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(editButton())

  // Act
  await press(item('Clear note'))

  // Assert
  expect(noteLines()).toEqual([])
  expect(container.textContent).toContain('The note is empty.')
  expect(statusText()).toBe(
    'Last choice: Cleared the note. Undo brings it back. The menu closed.',
  )
})

test('the Word wrap checkbox switches the note between wrapping and an ellipsis and keeps the menu open', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(editButton())

  // Act
  await press(item('Word wrap'))

  // Assert
  expect(document.querySelector('[role="menu"]')).not.toBeNull()
  expect(item('Word wrap')?.getAttribute('aria-checked')).toBe('false')
  expect(
    container.querySelector('ul[aria-label="Lines of the note"] li')?.className,
  ).toBe('truncate')
  expect(statusText()).toBe(
    'Last choice: Word wrap is off. The menu stayed open.',
  )
})

test('pressing Find opens its submenu of three find commands', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(editButton())

  // Act
  await press(item('Find'))

  // Assert
  const finds = Array.from(document.querySelectorAll('[role="menuitem"]'))
    .map((element) => element.textContent.trim())
    .filter((text) => text.startsWith('Find') && text !== 'Find')
  expect(finds).toEqual([
    'Find…Ctrl+F',
    'Find nextCtrl+G',
    'Find previousCtrl+Shift+G',
  ])
})

test('choosing Large in the Text size submenu enlarges the note text and says the menu stayed open', async () => {
  // Arrange
  await drawSpecimen('closed')
  await press(editButton())
  await press(item('Text size'))

  // Act
  await press(item('Large'))

  // Assert
  expect(statusText()).toBe(
    'Last choice: Text size is large. The menu stayed open.',
  )
  expect(
    container.querySelector('ul[aria-label="Lines of the note"]')?.className,
  ).toContain('text-lg')
})

test('the key of states names every state of the menu', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Closed',
    'Open',
    'Item highlighted',
    'Shortcut hint',
    'Item off',
    'Submenu',
    'Item ticked',
    'Group and separator',
    'Item that destroys',
    'Typed letter',
    'After a choice',
  ])
})
