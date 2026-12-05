// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import NewMenu from './NewMenu.tsx'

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
    root.render(<NewMenu />)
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
 * Finds a button of the window by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When the window has none.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Finds a command of the open menu by the words it shows.
 *
 * @param name - The command's label.
 * @returns The item, or `undefined` when the menu is closed.
 */
function commandNamed(name: string): Element | undefined {
  return Array.from(document.querySelectorAll('[role="menuitem"]')).find(
    (item) => item.textContent.startsWith(name),
  )
}

test('the button starts with its menu closed and an empty folder that says where to start', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const button = buttonNamed('New')

  // Assert
  expect(button.getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelector('[role="menu"]')).toBeNull()
  expect(container.textContent).toContain(
    'This folder is empty. Choose New, then New File or New Folder.',
  )
})

test('opening the button lists the three commands and an Import that is off', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(buttonNamed('New'))

  // Assert
  expect(
    Array.from(document.querySelectorAll('[role="menuitem"]')).map((item) =>
      item.textContent.trim(),
    ),
  ).toEqual([
    'New FileCtrl+N',
    'New FolderShift+Ctrl+N',
    'New WindowCtrl+Alt+N',
    'Import',
  ])
  expect(commandNamed('Import')?.getAttribute('aria-disabled')).toBe('true')
})

test('running New Folder makes the folder in the list and the button still says New', async () => {
  // Arrange
  await drawSpecimen()
  await press(buttonNamed('New'))

  // Act
  await press(commandNamed('New Folder'))

  // Assert
  expect(buttonNamed('New').textContent.trim()).toBe('New')
  expect(
    Array.from(container.querySelectorAll('ul[aria-label] li')).map(
      (item) => item.textContent,
    ),
  ).toEqual(['Untitled folder 1'])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last command: New Folder ran and made Untitled folder 1. The button still says New.',
  )
})

test('running New Window says a window would open and adds nothing to the list', async () => {
  // Arrange
  await drawSpecimen()
  await press(buttonNamed('New'))

  // Act
  await press(commandNamed('New Window'))

  // Assert
  expect(container.querySelector('ul[aria-label]')).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Last command: New Window ran: a window would open. The button still says New.',
  )
})

test('Lock folder turns the New button off, and unlocking turns it on again', async () => {
  // Arrange
  await drawSpecimen()
  const lock = buttonNamed('Lock folder')

  // Act
  await press(lock)
  const wasDisabledWhileLocked = buttonNamed('New').disabled
  await press(lock)

  // Assert
  expect(wasDisabledWhileLocked).toBe(true)
  expect(lock.getAttribute('aria-pressed')).toBe('false')
  expect(buttonNamed('New').disabled).toBe(false)
})

test('the key of states names every state of the pull-down button, including the button that is off and the empty folder', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Keyboard focus',
    'Menu open',
    'Command highlighted',
    'Command off',
    'After a command',
    'Button off',
    'Empty folder',
    'Touch',
  ])
})
