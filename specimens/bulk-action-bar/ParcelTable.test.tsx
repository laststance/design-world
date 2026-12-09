// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import ParcelTable from './ParcelTable.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/**
 * Makes the page answer that its reader asked for reduced motion, so that a bar that is no longer wanted goes at once, as
 * the tests of the lists' own behaviour expect; the tests of the bar's exit say what it does otherwise.
 */
function askForReducedMotion(): void {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

beforeEach(async () => {
  askForReducedMotion()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<ParcelTable />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Finds a check box by its name.
 *
 * @param name - The check box's `aria-label`.
 * @returns The check box.
 * @throws When the page has none with that name.
 */
function box(name: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    `[role="checkbox"][aria-label="${name}"]`,
  )
  // A check box the page lacks is a mistake of the test
  if (found === null) {
    throw new Error(`The page has no check box ${name}.`)
  }
  return found
}

/**
 * Finds the bar.
 *
 * @returns The bar, or `null` while nothing is ticked.
 */
function bar(): HTMLElement | null {
  return container.querySelector<HTMLElement>('[role="region"]')
}

/**
 * Finds a button by its words.
 *
 * @param words - The button's text.
 * @returns The button.
 * @throws When the page has none with that text.
 */
function button(words: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === words,
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${words}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Presses a key on an element.
 *
 * @param target - The element that has the keyboard.
 * @param key - The key's name.
 */
async function press(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

test('shows no bar while nothing is ticked, and the state key names every state', () => {
  // Arrange
  const states = Array.from(container.querySelectorAll('h3')).map(
    (heading) => heading.textContent,
  )

  // Act
  const barShows = bar() !== null

  // Assert
  expect(barShows).toBe(false)
  expect(states).toEqual([
    'Check box at rest',
    'Hover',
    'Focus',
    'Ticked row',
    'Mixed header box',
    'Bar with actions',
    'Action hover',
    'Action focus',
    'Action press',
    'Action that is off',
    'Delete asks again',
    'Row action while the bar shows',
    'Empty list',
  ])
})

test('ticking a row makes the bar appear with the count, and the header check box turns mixed', async () => {
  // Arrange
  const first = box('Select Parcel 2041')

  // Act
  await click(first)

  // Assert
  expect(bar()?.textContent).toContain('1 selected')
  expect(first.getAttribute('aria-checked')).toBe('true')
  expect(box('Select all parcels').getAttribute('aria-checked')).toBe('mixed')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '1 of 6 parcels selected.',
  )
})

test('unticking the last ticked row takes the bar away', async () => {
  // Arrange
  const first = box('Select Parcel 2041')
  await click(first)

  // Act
  await click(first)

  // Assert
  expect(bar()).toBeNull()
})

test('the header check box ticks every row and a second press unticks them', async () => {
  // Arrange
  const header = box('Select all parcels')

  // Act
  await click(header)
  const countWithAll = bar()?.textContent
  await click(header)

  // Assert
  expect(countWithAll).toContain('6 selected')
  expect(header.getAttribute('aria-checked')).toBe('false')
  expect(bar()).toBeNull()
})

test('Clear unticks every row and takes the bar away', async () => {
  // Arrange
  await click(box('Select Parcel 2041'))
  await click(box('Select Parcel 2042'))

  // Act
  await click(button('Clear'))

  // Assert
  expect(bar()).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Selection cleared.',
  )
})

test('Escape takes the bar away, and the table marks itself open for the frame while the bar shows', async () => {
  // Arrange
  const first = box('Select Parcel 2041')
  await click(first)
  const section = container.querySelector('[data-specimen-overlay]')
  const isOpenWithBar = section?.hasAttribute('data-open')

  // Act
  await press(first, 'Escape')

  // Assert
  expect(isOpenWithBar).toBe(true)
  expect(bar()).toBeNull()
  expect(section?.hasAttribute('data-open')).toBe(false)
})

test('Escape with nothing ticked is left alone, so that the frame around the specimen can take it', async () => {
  // Arrange
  const escape = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    box('Select Parcel 2041').dispatchEvent(escape)
  })

  // Assert
  expect(escape.defaultPrevented).toBe(false)
})

test('each row has a Details button that is on while nothing is ticked and off while the bar shows', async () => {
  // Arrange
  const details = container.querySelector<HTMLButtonElement>(
    'button[aria-label="Details of Parcel 2041"]',
  )
  const isOnAtFirst = details?.disabled === false

  // Act
  await click(box('Select Parcel 2042'))

  // Assert
  expect(isOnAtFirst).toBe(true)
  expect(details?.disabled).toBe(true)
})

test('a Details press says which parcel it opened', async () => {
  // Arrange
  const details = container.querySelector<HTMLElement>(
    'button[aria-label="Details of Parcel 2044"]',
  )

  // Act
  await click(details ?? button('Details'))

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Opened the details of Parcel 2044.',
  )
})

test('Archive gives the ticked rows the status Archived and takes the bar away', async () => {
  // Arrange
  await click(box('Select Parcel 2041'))

  // Act
  await click(button('Archive'))

  // Assert
  expect(bar()).toBeNull()
  expect(container.querySelector('tbody tr')?.textContent).toContain('Archived')
})

test('Move is off while a held parcel is ticked, says why, and still answers a press with the same reason', async () => {
  // Arrange
  await click(box('Select Parcel 2043'))
  const move = button('Move')

  // Act
  await click(move)

  // Assert
  expect(move.getAttribute('aria-disabled')).toBe('true')
  expect(bar()?.textContent).toContain('Move is off. Held parcels cannot move.')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Move is off. Held parcels cannot move.',
  )
  expect(bar()).not.toBeNull()
})

test('Move on parcels that are not held gives them the status Moved', async () => {
  // Arrange
  await click(box('Select Parcel 2041'))

  // Act
  await click(button('Move'))

  // Assert
  expect(container.querySelector('tbody tr')?.textContent).toContain('Moved')
  expect(bar()).toBeNull()
})

test('Delete asks again with the focus on Cancel, and Cancel returns the focus to Delete', async () => {
  // Arrange
  await click(box('Select Parcel 2041'))

  // Act
  await click(button('Delete'))
  const focusedWhileAsking = document.activeElement?.textContent
  const question = bar()?.textContent
  await click(button('Cancel'))

  // Assert
  expect(question).toContain('Delete 1 parcel?')
  expect(focusedWhileAsking).toBe('Cancel')
  expect(document.activeElement?.textContent).toBe('Delete')
  expect(bar()?.textContent).toContain('1 selected')
})

test('confirming the delete takes the parcels out of the list, and the empty list offers a reset', async () => {
  // Arrange
  await click(box('Select all parcels'))
  await click(button('Delete'))

  // Act
  await click(button('Delete 6'))
  const emptyText = container.textContent
  await click(button('Reset the list'))

  // Assert
  expect(emptyText).toContain(
    'No parcels left. Reset the list to get them back.',
  )
  expect(container.querySelectorAll('tbody tr')).toHaveLength(6)
})

test('Escape on the question puts the question away first and keeps the selection', async () => {
  // Arrange
  const first = box('Select Parcel 2041')
  await click(first)
  await click(button('Delete'))

  // Act
  await press(first, 'Escape')

  // Assert
  expect(bar()?.textContent).toContain('1 selected')
  expect(bar()?.textContent).not.toContain('Delete 1 parcel?')
})

test('a mouse press on Clear puts the focus on the check box of the header also where the browser leaves it on the last ticked row, as WebKit does', async () => {
  // Arrange
  const row = box('Select Parcel 2041')
  await click(row)
  row.focus()

  // Act
  await click(button('Clear'))

  // Assert
  expect(bar()).toBeNull()
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Select all parcels',
  )
})

test('when the bar goes away with the focus on one of its buttons, the focus goes to the check box of the header', async () => {
  // Arrange
  await click(box('Select Parcel 2041'))
  const clear = button('Clear')
  clear.focus()

  // Act
  await click(clear)

  // Assert
  expect(bar()).toBeNull()
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Select all parcels',
  )
})
