// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Slide from './Slide.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<Slide />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds a row of the menu by its id.
 *
 * @param id - The row's `data-item-id`.
 * @returns The row.
 * @throws When the page has no such row.
 */
function row(id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-item-id="${id}"]`)
  // A row the menu lacks is a mistake of the test
  if (found === null) {
    throw new Error(`The menu has no row ${id}.`)
  }
  return found
}

/**
 * Finds the level that shows.
 *
 * @returns The panel that is not inert.
 * @throws When no level shows.
 */
function showingLevel(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[data-current]')
  // A menu with no level showing is a mistake of the menu
  if (found === null) {
    throw new Error('No level shows.')
  }
  return found
}

/**
 * Presses a row with the mouse or a finger.
 *
 * @param target - The row.
 */
async function click(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Presses a key on an element, as a keyboard does.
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

test('shows the first level with its title, and every other level waits out of reach', () => {
  // Arrange
  const levels = container.querySelectorAll('[data-panel]')

  // Act
  const showing = showingLevel()
  const waiting = container.querySelectorAll('[data-panel][inert]')

  // Assert
  expect(showing.getAttribute('data-panel')).toBe('root')
  expect(showing.textContent).toContain('Studio supplies')
  expect(levels).toHaveLength(8)
  expect(waiting).toHaveLength(7)
})

test('pressing an item with a next level slides that level in under its title and a Back button', async () => {
  // Arrange
  const before = showingLevel().getAttribute('data-panel')

  // Act
  await click(row('brushes'))

  // Assert
  expect(before).toBe('root')
  expect(showingLevel().getAttribute('data-panel')).toBe('brushes')
  expect(showingLevel().textContent).toContain('Back to Studio supplies')
  expect(
    container.querySelector('[data-panel="root"]')?.getAttribute('style'),
  ).toContain('translateX(-100%)')
  expect(document.activeElement?.getAttribute('data-item-id')).toBe(
    'round-brushes',
  )
})

test('the Back button returns to the level before and puts the focus on the item that opened the level', async () => {
  // Arrange
  await click(row('paper'))
  const back = showingLevel().querySelector<HTMLElement>(
    '[data-item-id="back"]',
  )

  // Act
  await click(back ?? row('paper'))

  // Assert
  expect(showingLevel().getAttribute('data-panel')).toBe('root')
  expect(document.activeElement?.getAttribute('data-item-id')).toBe('paper')
})

test('Right opens a level, and Left, Backspace and Escape each go back one', async () => {
  // Arrange
  await press(row('easels'), 'ArrowRight')
  const afterRight = showingLevel().getAttribute('data-panel')

  // Act
  await press(row('table-easel'), 'ArrowLeft')
  const afterLeft = showingLevel().getAttribute('data-panel')
  await press(row('easels'), 'ArrowRight')
  await press(row('table-easel'), 'Backspace')
  const afterBackspace = showingLevel().getAttribute('data-panel')
  await press(row('easels'), 'ArrowRight')
  const frame = container.querySelector<HTMLElement>('[data-specimen-overlay]')
  const isOpenWhileDeep = frame?.hasAttribute('data-open')
  await act(async () => {
    row('table-easel').dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    )
  })

  // Assert
  expect(afterRight).toBe('easels')
  expect(afterLeft).toBe('root')
  expect(afterBackspace).toBe('root')
  expect(isOpenWhileDeep).toBe(true)
  expect(showingLevel().getAttribute('data-panel')).toBe('root')
  expect(frame?.hasAttribute('data-open')).toBe(false)
})

test('Escape on the first level is left alone, so that the frame around the specimen can take it', async () => {
  // Arrange
  const escape = new KeyboardEvent('keydown', {
    key: 'Escape',
    bubbles: true,
    cancelable: true,
  })

  // Act
  await act(async () => {
    row('brushes').dispatchEvent(escape)
  })

  // Assert
  expect(escape.defaultPrevented).toBe(false)
  expect(showingLevel().getAttribute('data-panel')).toBe('root')
})

test('the arrow keys move the focus within a level', async () => {
  // Arrange
  const first = row('brushes')

  // Act
  await press(first, 'ArrowDown')
  const afterDown = document.activeElement?.getAttribute('data-item-id')
  await press(row('paper'), 'End')
  const afterEnd = document.activeElement?.getAttribute('data-item-id')

  // Assert
  expect(afterDown).toBe('paper')
  expect(afterEnd).toBe('gift-cards')
})

test('choosing a leaf says so in the live region and marks the leaf chosen', async () => {
  // Arrange
  await click(row('inks'))

  // Act
  const message = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(message).toBe('Chosen: Inks.')
  expect(row('inks').hasAttribute('data-chosen')).toBe(true)
  expect(row('inks').textContent).toContain('Chosen')
})

test('a disabled item is announced as unavailable and opens nothing', async () => {
  // Arrange
  const giftCards = row('gift-cards')

  // Act
  await click(giftCards)

  // Assert
  expect(giftCards.getAttribute('aria-disabled')).toBe('true')
  expect(giftCards.textContent).toContain('Unavailable')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Gift cards is unavailable.',
  )
  expect(showingLevel().getAttribute('data-panel')).toBe('root')
})

test('the state key names every state of the menu', () => {
  // Arrange
  const headings = container.querySelectorAll('h3')

  // Act
  const names = Array.from(headings).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual([
    'Item at rest',
    'Hover',
    'Focus',
    'Press',
    'Disabled item',
    'Chosen leaf',
    'Level title',
    'Back button',
  ])
})
