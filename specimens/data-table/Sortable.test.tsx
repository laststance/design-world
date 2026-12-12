// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Sortable from './Sortable.tsx'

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
 * Draws the table and waits until it is on the page.
 *
 * @returns Nothing: the table is in `container`.
 */
async function drawTable(): Promise<void> {
  await act(async () => {
    root.render(<Sortable />)
  })
}

/**
 * Finds a button by its visible words or its accessible name.
 *
 * @param name - The words on the button, or its `aria-label`.
 * @returns The button.
 * @throws When no button has the name.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === name ||
      candidate.textContent.trim() === name,
  )
  // A name the table does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The table has no button named ${name}.`)
  }
  return button
}

/**
 * Finds a checkbox by its accessible name.
 *
 * @param name - The checkbox's `aria-label`.
 * @returns The checkbox.
 * @throws When no checkbox has the name.
 */
function checkboxNamed(name: string): HTMLElement {
  const checkbox = container.querySelector<HTMLElement>(
    `[role="checkbox"][aria-label="${name}"]`,
  )
  // A name the table does not have is a mistake of the test
  if (checkbox === null) {
    throw new Error(`The table has no checkbox named ${name}.`)
  }
  return checkbox
}

/**
 * Presses an element the way a click does.
 *
 * @param element - The element to press.
 */
async function press(element: HTMLElement): Promise<void> {
  await act(async () => {
    element.click()
  })
}

/**
 * Types words into the search box, as a keystroke does: the value changes, then the input event fires.
 *
 * @param words - What the reader typed.
 */
async function typeInSearch(words: string): Promise<void> {
  const input = container.querySelector<HTMLInputElement>('#table-search')
  // The table always has its search box
  if (input === null) {
    throw new Error('The table has no search box.')
  }
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(input, words)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Lists the names of the rows on the page, top to bottom.
 *
 * @returns The names.
 */
function rowNames(): string[] {
  return Array.from(
    container.querySelectorAll('tbody tr[data-row-id] th'),
    (cell) => cell.firstChild?.textContent ?? '',
  )
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The live region's words.
 */
function liveWords(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('pressing a column header sorts ascending, then descending, then back to the first order, with aria-sort on that header alone', async () => {
  // Arrange
  await drawTable()
  const header = (name: string): Element | null =>
    container.querySelector(`th[aria-sort] button[data-column="${name}"]`)
      ?.parentElement ?? null

  // Act
  await press(buttonNamed('Size'))
  const ascendingFirst = rowNames()[0]
  const ascendingSort = header('size')?.getAttribute('aria-sort')
  const otherSort = header('name')?.getAttribute('aria-sort')
  await press(buttonNamed('Size'))
  const descendingFirst = rowNames()[0]
  const descendingSort = header('size')?.getAttribute('aria-sort')
  await press(buttonNamed('Size'))

  // Assert
  expect(ascendingFirst).toBe('Meeting agenda')
  expect(ascendingSort).toBe('ascending')
  expect(otherSort).toBe('none')
  expect(descendingFirst).toBe('Training deck')
  expect(descendingSort).toBe('descending')
  expect(rowNames()[0]).toBe('Sales forecast')
  expect(header('size')?.getAttribute('aria-sort')).toBe('none')
})

test('a sort is said in the live region and in the line above the table', async () => {
  // Arrange
  await drawTable()

  // Act
  await press(buttonNamed('Name'))
  await press(buttonNamed('Name'))

  // Assert
  expect(liveWords()).toBe('Sorted by Name, descending.')
  expect(container.querySelector('[data-summary]')?.textContent).toBe(
    '30 files · Sorted by Name, descending',
  )
  expect(container.querySelector('[data-table-states]')?.textContent).toBe(
    'Sorted descending',
  )
})

test('the search box narrows the rows and counts them, and a search that matches nothing shows the empty state', async () => {
  // Arrange
  await drawTable()

  // Act
  await typeInSearch('plan')
  const planRows = rowNames()
  const planSummary = container.querySelector('[data-summary]')?.textContent
  await typeInSearch('zzz')

  // Assert
  expect(planRows).toEqual(['Hiring plan', 'Quarterly plan', 'Workshop plan'])
  expect(planSummary).toBe('3 of 30 files match · Not sorted')
  expect(rowNames()).toEqual([])
  expect(
    container.querySelector('[data-message="empty"] h2')?.textContent,
  ).toBe('No files match')
  expect(liveWords()).toBe('No files match "zzz".')
  expect(container.querySelector('[data-table-states]')?.textContent).toBe(
    'Empty',
  )
})

test('the Clear filters button of the empty state shows every file again', async () => {
  // Arrange
  await drawTable()
  await typeInSearch('zzz')
  const clear = container.querySelector<HTMLElement>(
    '[data-message="empty"] button',
  )

  // Act
  await press(clear ?? container)

  // Assert
  expect(rowNames()).toHaveLength(10)
  expect(liveWords()).toBe('Showing all 30 files.')
  expect(document.activeElement?.id).toBe('table-search')
})

test('a status chip keeps one status and says which chip is on with aria-pressed', async () => {
  // Arrange
  await drawTable()

  // Act
  await press(buttonNamed('Draft'))

  // Assert
  expect(buttonNamed('Draft').getAttribute('aria-pressed')).toBe('true')
  expect(buttonNamed('All').getAttribute('aria-pressed')).toBe('false')
  expect(liveWords()).toBe('9 files have status Draft.')
  expect(rowNames()).toHaveLength(9)
})

test('ticking a row shows the bulk bar with the count, and the header checkbox turns indeterminate', async () => {
  // Arrange
  await drawTable()
  const header = checkboxNamed('Select all files on this page')

  // Act
  await press(checkboxNamed('Select Annual budget'))

  // Assert
  expect(container.querySelector('[data-selected-count]')?.textContent).toBe(
    '1 selected',
  )
  expect(header.getAttribute('aria-checked')).toBe('mixed')
  expect(liveWords()).toBe('Selected Annual budget. 1 file selected.')
  expect(container.querySelector('[data-table-states]')?.textContent).toBe(
    'Selected, Indeterminate',
  )
})

test('the header checkbox selects the nine selectable rows of the page, and a locked row stays out of it', async () => {
  // Arrange
  await drawTable()

  // Act
  await press(checkboxNamed('Select all files on this page'))

  // Assert
  expect(container.querySelector('[data-selected-count]')?.textContent).toBe(
    '9 selected',
  )
  expect(
    checkboxNamed('Select all files on this page').getAttribute('aria-checked'),
  ).toBe('true')
  expect(
    checkboxNamed('Select Brand guidelines').getAttribute('aria-disabled'),
  ).toBe('true')
  expect(container.querySelectorAll('tr[data-selected]')).toHaveLength(9)
})

test('Publish changes the status of the selected rows, takes the bar away and puts the focus on the table', async () => {
  // Arrange
  await drawTable()
  await press(checkboxNamed('Select Hiring plan'))

  // Act
  await press(buttonNamed('Publish selected files'))

  // Assert
  expect(
    container.querySelector('tr[data-row-id="hiring-plan"] td:nth-child(4)')
      ?.textContent,
  ).toBe('Published')
  expect(container.querySelector('[data-bulk-bar]')).toBeNull()
  expect(liveWords()).toBe('Marked 1 file as Published. Selection cleared.')
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Files table')
})

test('the page buttons move through the pages, mark the current one with aria-current, and Next on the last page leads nowhere', async () => {
  // Arrange
  await drawTable()

  // Act
  await press(buttonNamed('Page 2'))
  const secondPageFirst = rowNames()[0]
  await press(buttonNamed('Next'))
  await press(buttonNamed('Next'))

  // Assert
  expect(secondPageFirst).toBe('Meeting agenda')
  expect(buttonNamed('Page 3').getAttribute('aria-current')).toBe('page')
  expect(buttonNamed('Page 2').getAttribute('aria-current')).toBeNull()
  expect(buttonNamed('Next').getAttribute('aria-disabled')).toBe('true')
  expect(liveWords()).toBe('Page 3 of 3. Showing files 21 to 30 of 30.')
})

test('the page size select changes how many rows a page holds and how many page buttons there are', async () => {
  // Arrange
  await drawTable()
  const select = container.querySelector<HTMLSelectElement>('#table-page-size')

  // Act
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    )?.set?.call(select, '5')
    select?.dispatchEvent(new Event('change', { bubbles: true }))
  })

  // Assert
  expect(rowNames()).toHaveLength(5)
  expect(container.querySelectorAll('nav li')).toHaveLength(8)
  expect(liveWords()).toBe('Showing 5 files per page. Page 1 of 6.')
})

test('a reload shows the skeleton, then the files; a load set to fail shows the error, and Try again loads them with the focus on the table', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawTable()

  // Act
  await press(buttonNamed('Reload'))
  const loadingRows = container.querySelectorAll('tr[data-skeleton]').length
  const busy = container.querySelector('table')?.getAttribute('aria-busy')
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  const loadedWords = liveWords()
  await press(buttonNamed('Next load fails'))
  await press(buttonNamed('Reload'))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  const errorTitle = container.querySelector(
    '[data-message="error"] h2',
  )?.textContent
  await press(buttonNamed('Try again'))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })

  // Assert
  expect(loadingRows).toBe(10)
  expect(busy).toBe('true')
  expect(loadedWords).toBe('Loaded 30 files.')
  expect(errorTitle).toBe('Could not load the files')
  expect(rowNames()).toHaveLength(10)
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Files table')
})

test('a load draws as many skeleton rows as the page it brings back, so that the pager under the table stays under the finger when the files arrive', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawTable()
  const select = container.querySelector<HTMLSelectElement>('#table-page-size')
  await press(buttonNamed('Reload'))
  const tenRowPage = container.querySelectorAll('tr[data-skeleton]').length
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value',
    )?.set?.call(select, '25')
    select?.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await press(buttonNamed('Page 2'))

  // Act
  await press(buttonNamed('Reload'))
  const fiveRowPage = container.querySelectorAll('tr[data-skeleton]').length
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })

  // Assert
  expect(tenRowPage).toBe(10)
  expect(fiveRowPage).toBe(5)
  expect(rowNames()).toHaveLength(5)
})

test('the header checkbox cannot be ticked while the files load, since the rows it would select are not there', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawTable()

  // Act
  await press(buttonNamed('Reload'))
  const header = checkboxNamed('Select all files on this page')
  await press(header)

  // Assert
  expect(header.getAttribute('aria-disabled')).toBe('true')
  expect(container.querySelector('[data-bulk-bar]')).toBeNull()
})

test('the states key names twelve states, each with a heading', async () => {
  // Arrange
  await drawTable()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Sorted ascending',
    'Sorted descending',
    'Selected',
    'Indeterminate',
    'Disabled row',
    'Loading',
    'Empty',
    'Error',
  ])
})
