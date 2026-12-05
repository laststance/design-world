// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import ProjectTasks from './ProjectTasks.tsx'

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
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ProjectTasks />)
  })
}

/**
 * Finds the row of a task by its name.
 *
 * @param title - The task's name.
 * @returns The row's element.
 * @throws When the grid draws no such row.
 */
function row(title: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll('[role="row"][data-row]'),
  ).find((candidate) =>
    candidate
      .querySelector('[role="rowheader"]')
      ?.textContent.startsWith(title),
  )
  // A test only asks for a row that is drawn
  if (!(found instanceof HTMLElement)) {
    throw new Error(`The grid draws no row "${title}".`)
  }
  return found
}

/**
 * Finds a cell of a row.
 *
 * @param title - The task's name.
 * @param column - The cell's index.
 * @returns The cell's element.
 * @throws When the row has no such cell.
 */
function cell(title: string, column: number): HTMLElement {
  const found = row(title).querySelector(`[data-column="${String(column)}"]`)
  // A test only asks for a cell that the row has
  if (!(found instanceof HTMLElement)) {
    throw new Error(`The row "${title}" has no cell ${String(column)}.`)
  }
  return found
}

/**
 * Presses a key on an element the way a keyboard does.
 *
 * @param target - The element that has the focus.
 * @param key - The key's name.
 */
async function press(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Reads the status line.
 *
 * @returns Its text.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the grid is a treegrid with a name, three column headers and one row for each task that is open to view', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const grid = container.querySelector('[role="treegrid"]')
  const headers = Array.from(
    container.querySelectorAll('[role="columnheader"]'),
  ).map((header) => header.textContent)

  // Assert
  expect(grid?.getAttribute('aria-label')).toBe('Launch project tasks')
  expect(grid?.getAttribute('aria-multiselectable')).toBe('true')
  expect(headers).toEqual(['Task', 'Owner', 'Due'])
  expect(container.querySelectorAll('[role="row"][data-row]')).toHaveLength(8)
})

test('each row tells its level, its place among its siblings, its size, and whether it is open', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const review = row('Review pass')
  const design = row('Design the page')
  const legal = row('Legal check')

  // Assert
  expect([
    review.getAttribute('aria-level'),
    review.getAttribute('aria-posinset'),
    review.getAttribute('aria-setsize'),
  ]).toEqual(['3', '2', '2'])
  expect(design.getAttribute('aria-expanded')).toBe('false')
  expect(row('Write the copy').getAttribute('aria-expanded')).toBe('true')
  expect(legal.hasAttribute('aria-expanded')).toBe(false)
  expect(legal.getAttribute('aria-disabled')).toBe('true')
  expect(legal.textContent).toContain('Archived')
})

test('the grid has one Tab stop, on the first row', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const stops = Array.from(container.querySelectorAll('[tabindex="0"]'))

  // Assert
  expect(stops).toHaveLength(1)
  expect(stops[0]).toBe(row('Launch plan'))
})

test('a press on the chevron of a closed parent opens it, draws its children and says so in the status line', async () => {
  // Arrange
  await drawSpecimen()
  const chevron = row('Design the page').querySelector('button')

  // Act
  await act(async () => {
    chevron?.click()
  })

  // Assert
  expect(row('Design the page').getAttribute('aria-expanded')).toBe('true')
  expect(row('Hero artwork').getAttribute('aria-level')).toBe('3')
  expect(statusText()).toBe(
    'Last action: Opened Design the page: 2 tasks under it.',
  )
  expect(row('Design the page').getAttribute('aria-selected')).toBe('false')
})

test('the Left arrow on an open parent closes it and hides its children', async () => {
  // Arrange
  await drawSpecimen()
  await press(row('Launch plan'), 'ArrowDown')

  // Act
  await press(row('Write the copy'), 'ArrowLeft')

  // Assert
  expect(row('Write the copy').getAttribute('aria-expanded')).toBe('false')
  expect(container.querySelectorAll('[role="row"][data-row]')).toHaveLength(6)
})

test('the arrows move the Tab stop from the row into its cells and down the column', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(row('Launch plan'), 'ArrowDown')
  await press(row('Write the copy'), 'ArrowRight')
  await press(cell('Write the copy', 0), 'ArrowRight')
  await press(cell('Write the copy', 1), 'ArrowDown')

  // Assert
  expect(cell('First draft', 1).getAttribute('tabindex')).toBe('0')
  expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
})

test('Space chooses the focused row, and Enter opens its task', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press(row('Launch plan'), ' ')
  const afterSpace = statusText()
  await press(row('Launch plan'), 'Enter')

  // Assert
  expect(row('Launch plan').getAttribute('aria-selected')).toBe('true')
  expect(afterSpace).toBe('Last action: Chose Launch plan.')
  expect(statusText()).toBe(
    'Last action: Opened the task Launch plan. Nothing is changed.',
  )
})

test('a press on a cell chooses the row it belongs to', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    cell('Budget review', 1).click()
  })

  // Assert
  expect(row('Budget review').getAttribute('aria-selected')).toBe('true')
})

test('focus that reaches a cell by a press becomes the Tab stop', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await act(async () => {
    cell('Budget review', 2).focus()
  })

  // Assert
  expect(cell('Budget review', 2).getAttribute('tabindex')).toBe('0')
  expect(row('Launch plan').getAttribute('tabindex')).toBe('-1')
})

test('the key of states names every state of the tree grid', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Row closed',
    'Row open',
    'Row with no children',
    'Hover',
    'Row focused',
    'Cell focused',
    'Row chosen',
    'Row archived',
    'Level, place and size',
  ])
})
