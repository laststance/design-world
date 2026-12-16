// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/**
 * Draws a component in the page of the test and lets React finish.
 *
 * @param element - The component.
 */
async function show(element: ReactElement): Promise<void> {
  // happy-dom has no media query of the system: the window is a wide one
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  )
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
}

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Finds a control by its role-like selector and its accessible name or text.
 *
 * @param selector - A CSS selector.
 * @param name - The `aria-label` or the text the control holds.
 * @returns The control.
 * @throws When the page has none.
 */
function find(selector: string, name: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>(selector),
  ).find((candidate) =>
    (candidate.getAttribute('aria-label') ?? candidate.textContent ?? '')
      .trim()
      .startsWith(name),
  )
  // A control the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no ${selector} named ${name}.`)
  }
  return found
}

/**
 * Presses a control with the mouse or a finger.
 *
 * @param target - The control.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

import TabbedTable from './TabbedTable.tsx'

beforeEach(async () => {
  await show(<TabbedTable />)
})

test('shows the dash in the header box while some rows are ticked', async () => {
  // Arrange
  const header = find('label', 'Select all tasks in this tab').querySelector(
    'input',
  )

  // Act
  await press(find('label', 'Select Cover sheet'))

  // Assert
  expect(header?.indeterminate).toBe(true)
  expect(container.textContent).toContain('1 of 9 rows ticked.')
})

test('shows only the blocked rows on the Blocked tab and carries their count', async () => {
  // Arrange
  const blocked = find('[role="tab"]', 'Blocked')

  // Act
  await press(blocked)

  // Assert
  expect(container.querySelectorAll('tbody tr')).toHaveLength(3)
  expect(blocked.textContent).toContain('3')
})

test('moves a row up one place when the Up key is pressed on its handle', async () => {
  // Arrange
  const handle = find('button', 'Reorder Contents page')

  // Act
  await act(async () => {
    handle.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowUp',
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  expect(container.querySelector('tbody tr')?.textContent).toContain(
    'Contents page',
  )
  expect(container.textContent).toContain(
    'Contents page moved up to place 1 of 9.',
  )
})

test('adds a task at the end with the Add task button', async () => {
  // Arrange
  const add = find('button', 'Add task')

  // Act
  await press(add)

  // Assert
  expect(container.querySelectorAll('tbody tr')).toHaveLength(10)
  expect(container.querySelector('tbody tr:last-child')?.textContent).toContain(
    'New task 1',
  )
})

test("pictures the header box's dash in the key as the header row draws it, beside the header's label TASK and under no row's name (#1090)", () => {
  // Arrange
  const state = Array.from(container.querySelectorAll('li')).find(
    (item) =>
      item.querySelector('h3')?.textContent === 'Header box, some ticked',
  )

  // Act
  const picture = state?.querySelector('[aria-hidden="true"]')

  // Assert
  expect(picture?.textContent).toBe('Task')
  // The dash, the drawing of the minus: a tick would be another path
  expect(picture?.querySelector('svg path')?.getAttribute('d')).toBe('M6 12h12')
  expect(picture?.querySelector('span.uppercase')?.textContent).toBe('Task')
})
