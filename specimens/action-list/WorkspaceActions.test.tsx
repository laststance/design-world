// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import WorkspaceActions from './WorkspaceActions.tsx'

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
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<WorkspaceActions />)
  })
}

/**
 * Finds a command button by the words it starts with.
 *
 * @param label - The first words of the command.
 * @returns The button.
 * @throws When the list has no such command.
 */
function command(label: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('ul button')).find(
    (candidate) => candidate.textContent.startsWith(label),
  )
  // A test only asks for a command that the list has
  if (!(found instanceof HTMLButtonElement)) {
    throw new Error(`The list has no command "${label}".`)
  }
  return found
}

/**
 * Finds an option of a choice list by the words it starts with.
 *
 * @param label - The first words of the option.
 * @returns The option's element.
 * @throws When the list has no such option.
 */
function option(label: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('[role="option"]')).find(
    (candidate) => candidate.textContent.startsWith(label),
  )
  // A test only asks for an option that the list has
  if (!(found instanceof HTMLElement)) {
    throw new Error(`The list has no option "${label}".`)
  }
  return found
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
 * Switches the list to a use by pressing its radio.
 *
 * @param label - The words of the radio.
 */
async function switchTo(label: string): Promise<void> {
  const radio = Array.from(container.querySelectorAll('[role="radio"]')).find(
    (candidate) => candidate.textContent === label,
  )
  await press(radio ?? container)
}

/**
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the commands are buttons in two named groups, with a description and the words at the end of an item', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const groups = Array.from(
    container.querySelectorAll('ul[aria-labelledby]'),
  ).map(
    (list) =>
      container.querySelector(
        `[id="${list.getAttribute('aria-labelledby') ?? ''}"]`,
      )?.textContent,
  )

  // Assert
  expect(groups).toEqual(['Project', 'Danger zone'])
  expect(command('Rename project').textContent).toBe(
    'Rename projectChanges the name wherever it showsF2',
  )
})

test('the item that is off says aria-disabled and a press on it says why', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(command('Export'))

  // Assert
  expect(command('Export').getAttribute('aria-disabled')).toBe('true')
  expect(statusText()).toBe(
    'Last press: Export is off: it needs the Team plan.',
  )
})

test('a press on Delete project says that nothing was deleted', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(command('Delete project'))

  // Assert
  expect(statusText()).toBe(
    'Last press: This would delete the project for good. Nothing was deleted.',
  )
})

test('Sync now shows that it is at work, turns a second press away, and says it is done after a moment', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen()

  // Act
  await press(command('Sync now'))
  const working = command('Syncing')
  const busy = working.getAttribute('aria-busy')
  await press(working)
  const turnedAway = statusText()
  await act(async () => {
    vi.advanceTimersByTime(1500)
  })

  // Assert
  expect(busy).toBe('true')
  expect(turnedAway).toBe('Last press: Already syncing.')
  expect(statusText()).toBe('Last press: Synced just now.')
  expect(command('Sync now').textContent).toContain('Last synced just now')
  expect(command('Sync now').hasAttribute('aria-busy')).toBe(false)
})

test('switching to One choice turns the list into a listbox of views where a press chooses one', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await switchTo('One choice')
  await press(option('Board'))

  // Assert
  const list = container.querySelector('[role="listbox"]')
  expect(list?.getAttribute('aria-label')).toBe('View')
  expect(list?.hasAttribute('aria-multiselectable')).toBe(false)
  expect(option('Board').getAttribute('aria-selected')).toBe('true')
  expect(option('List').getAttribute('aria-selected')).toBe('false')
  expect(option('Timeline').getAttribute('aria-disabled')).toBe('true')
  expect(statusText()).toBe('Last press: View is Board.')
})

test('switching to Several choices turns the list into a listbox of columns where a press flips one', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await switchTo('Several choices')
  await press(option('Labels'))

  // Assert
  const list = container.querySelector('[role="listbox"]')
  expect(list?.getAttribute('aria-label')).toBe('Columns')
  expect(list?.getAttribute('aria-multiselectable')).toBe('true')
  expect(option('Labels').getAttribute('aria-selected')).toBe('true')
  expect(option('Owner').getAttribute('aria-selected')).toBe('true')
  expect(statusText()).toBe(
    'Last press: Columns shown: Owner, Due date, Labels.',
  )
})

test('the key of states names every state of the action list', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Command at rest',
    'Hover',
    'Keyboard focus',
    'Press',
    'Chosen: one choice',
    'Chosen: several choices',
    'Item off',
    'Item at work',
    'Item that destroys',
    'Groups and a divider',
  ])
})
