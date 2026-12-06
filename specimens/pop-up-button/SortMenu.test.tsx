// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import SortMenu from './SortMenu.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<SortMenu initialState={initialState} />)
  })
}

/**
 * Finds an item of the open menu by its words.
 *
 * @param name - The item's words.
 * @returns The item.
 * @throws When the menu has no such item.
 */
function menuItem(name: string): HTMLElement {
  const item = Array.from(
    document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
  ).find((candidate) => candidate.textContent.trim() === name)
  // An item the menu does not have is a mistake of the test
  if (item === undefined) {
    throw new Error(`The menu has no item named ${name}.`)
  }
  return item
}

/**
 * Reads the names of the files in the order the list shows them.
 *
 * @returns The names, top to bottom.
 */
function listedNames(): string[] {
  return Array.from(
    container.querySelectorAll('ul[aria-label="Garden files"] li'),
  ).map((row) => row.firstElementChild?.textContent.trim() ?? '')
}

test('opens with the sort key and the direction each carrying one check, and the list sorted by size', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const checked = Array.from(
    document.querySelectorAll('[role="menuitemradio"][aria-checked="true"]'),
  ).map((item) => item.textContent.trim())

  // Assert
  expect(checked).toEqual(['Size', 'Ascending'])
  expect(listedNames()[0]).toBe('Tool list')
})

test('shows the key in the button label and the direction in words a screen reader hears', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const button = container.querySelector('button')

  // Assert
  expect(button?.textContent).toContain('Sort by: Size')
  expect(button?.textContent).toContain(', ascending')
})

test('reorders the list and moves the check when a key is chosen, and keeps the menu open for the direction', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    menuItem('Name').click()
  })

  // Assert
  expect(listedNames().slice(0, 2)).toEqual(['Bee notes', 'Garden plan'])
  expect(menuItem('Name').getAttribute('aria-checked')).toBe('true')
  expect(menuItem('Size').getAttribute('aria-checked')).toBe('false')
  expect(container.querySelector('button')?.textContent).toContain(
    'Sort by: Name',
  )
})

test('puts the largest file first when Descending is chosen', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await act(async () => {
    menuItem('Descending').click()
  })

  // Assert
  expect(listedNames()[0]).toBe('Shed photos')
  expect(container.textContent).toContain(
    'The list is sorted by size, descending.',
  )
})

test("reads each row's size and age as one phrase, with a no-break space between the figure and its unit", async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const facts = Array.from(
    container.querySelectorAll('ul[aria-label="Garden files"] li'),
  ).map((row) =>
    Array.from(row.children[1]?.children ?? []).map((cell) => cell.textContent),
  )

  // Assert
  expect(facts[0]).toEqual(['7\u00a0KB', '2\u00a0days ago'])
  expect(facts[3]).toEqual(['96\u00a0KB', '1\u00a0day ago'])
  expect(facts[9]).toEqual(['12.4\u00a0MB', '11\u00a0days ago'])
})
