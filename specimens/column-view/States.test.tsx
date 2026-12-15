// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import States from './States.tsx'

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
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function draw(): Promise<void> {
  await act(async () => {
    root.render(<States />)
  })
}

/**
 * Finds a live row by its id, in the strip and not in the key.
 *
 * @param id - The row's id.
 * @returns The row.
 * @throws When the strip draws no such row.
 */
function row(id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    `[data-column-strip] [data-row-id="${id}"]`,
  )
  // A row the strip does not draw is a mistake of the test
  if (found === null) {
    throw new Error(`The strip draws no row ${id}.`)
  }
  return found
}

/**
 * Names the live columns, left to right, by their labels.
 *
 * @returns The names.
 */
function columnNames(): string[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      '[data-column-strip] [data-column-index]',
    ),
    (column) => column.getAttribute('aria-label') ?? '',
  )
}

/**
 * Presses a key on the element that has the focus, as a keyboard does: a key down that bubbles.
 *
 * @param key - The `KeyboardEvent.key`.
 */
async function press(key: string): Promise<void> {
  const target = document.activeElement ?? document.body
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

/**
 * Names the live row that has the focus by its id.
 *
 * @returns The id, or an empty text.
 */
function focusedRow(): string {
  const active = document.activeElement
  return active instanceof HTMLElement ? (active.dataset.rowId ?? '') : ''
}

test('the view opens on the preview of Task list with its one Tab stop on that row, lit, and Projects and Website marked on the path', async () => {
  // Arrange
  // Act
  await draw()

  // Assert
  expect(columnNames()).toEqual(['Files', 'Projects', 'Website', 'Task list'])
  expect(
    Array.from(
      container.querySelectorAll<HTMLElement>(
        '[data-column-strip] [tabindex="0"]',
      ),
      (stop) => stop.dataset.rowId,
    ),
  ).toEqual(['task-list'])
  expect(row('task-list').dataset.chosen).toBe('active')
  expect(row('website').dataset.chosen).toBe('path')
  expect(row('projects').dataset.chosen).toBe('path')
  expect(document.activeElement).toBe(document.body)
})

test('Left moves the focus back to the row it came from and Right into the next column, and Up and Down move inside a column', async () => {
  // Arrange
  await draw()
  await act(async () => {
    row('task-list').focus()
  })

  // Act
  await press('ArrowLeft')
  const afterLeft = focusedRow()
  await press('ArrowRight')
  const afterRight = focusedRow()
  await press('ArrowUp')
  const afterUp = focusedRow()
  await press('ArrowRight')
  const intoSpecs = focusedRow()
  await press('ArrowDown')

  // Assert
  expect(afterLeft).toBe('website')
  expect(afterRight).toBe('task-list')
  expect(afterUp).toBe('specs')
  expect(intoSpecs).toBe('drafts')
  expect(focusedRow()).toBe('layout-notes')
  expect(columnNames()).toEqual([
    'Files',
    'Projects',
    'Website',
    'Specs',
    'Layout notes',
  ])
})

test('a key the view does not take, an arrow with a modifier, and Right from a file change nothing', async () => {
  // Arrange
  await draw()
  await act(async () => {
    row('task-list').focus()
  })

  // Act
  await press('Enter')
  await act(async () => {
    row('task-list').dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await press('ArrowRight')

  // Assert
  expect(focusedRow()).toBe('task-list')
  expect(columnNames()).toEqual(['Files', 'Projects', 'Website', 'Task list'])
})

test('a press on a folder opens its column, and a press on the locked Payroll chooses nothing', async () => {
  // Arrange
  await draw()

  // Act
  await act(async () => {
    row('invoices').click()
  })
  const afterInvoices = columnNames()
  await act(async () => {
    row('payroll').click()
  })

  // Assert
  expect(afterInvoices).toEqual(['Files', 'Invoices'])
  expect(columnNames()).toEqual(['Files', 'Invoices'])
  expect(row('payroll').getAttribute('aria-disabled')).toBe('true')
  expect(row('payroll').hasAttribute('tabindex')).toBe(false)
  expect(row('payroll').textContent).toBe('PayrollLocked')
  expect(focusedRow()).toBe('invoices')
})

test('a folder whose rows come slowly shows Loading, then its rows once they have come', async () => {
  // Arrange
  vi.useFakeTimers()
  await draw()
  await act(async () => {
    row('invoices').click()
  })

  // Act
  await act(async () => {
    row('year-2026').click()
  })
  const loading = container
    .querySelector('[data-column-strip] [aria-busy="true"]')
    ?.textContent?.trim()
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Assert
  expect(loading).toBe('Loading…')
  expect(row('march-2026').textContent).toBe('March')
  expect(
    container.querySelector('[data-column-strip] [aria-busy="true"]'),
  ).toBeNull()
})

test('an empty folder opens a column that says so, and a file a preview of it', async () => {
  // Arrange
  await draw()
  await act(async () => {
    row('specs').click()
  })

  // Act
  await act(async () => {
    row('drafts').click()
  })
  const empty = columnNames()
  const emptyWords = container
    .querySelector('[data-column-strip] [data-column-index="4"]')
    ?.textContent?.trim()
  await act(async () => {
    row('layout-notes').click()
  })

  // Assert
  expect(empty).toEqual(['Files', 'Projects', 'Website', 'Specs', 'Drafts'])
  expect(emptyWords).toBe('This folder is empty.')
  expect(
    container
      .querySelector('[data-column-strip] [data-column-index="4"]')
      ?.textContent?.trim(),
  ).toBe('Layout notesEdited today, 4 pages')
})

test('the key names eleven states, each with a sample out of the reach of Tab', async () => {
  // Arrange
  // Act
  await draw()

  // Assert
  expect(
    Array.from(container.querySelectorAll('section h3'), (name) =>
      name.textContent?.trim(),
    ),
  ).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Chosen',
    'On the path',
    'Locked',
    'Long name',
    'Empty folder',
    'Loading',
    'Deep path',
  ])
  expect(
    container.querySelectorAll('section [inert] [tabindex="0"]').length,
  ).toBe(0)
})
