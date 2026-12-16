// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import ExpandingField from './ExpandingField.tsx'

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
 * Draws the specimen and waits until it is on the screen.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawPage(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<ExpandingField initialState={initialState} />)
  })
}

/**
 * Finds a button by its accessible name.
 *
 * @param name - The button's name.
 * @returns The button.
 * @throws When the page has none.
 */
function button(name: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${name}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Types a text into the search field the way a browser does, so that React sees the change.
 *
 * @param text - What the field holds after the edit.
 * @throws When the bar is not grown.
 */
async function typeInto(text: string): Promise<void> {
  const input = container.querySelector<HTMLInputElement>('input')
  // A bar that is not grown has no field to type into
  if (input === null) {
    throw new Error('The bar is not grown.')
  }
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setValue?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

test('starts as a resting pill with no field, and the tabs are reachable', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const pill = button('Search')

  // Assert
  expect(pill.getAttribute('aria-expanded')).toBe('false')
  expect(container.querySelector('input')).toBeNull()
  expect(container.querySelector('nav')?.hasAttribute('inert')).toBe(false)
})

test('a press on the pill grows the bar, puts the focus in its field and makes the tabs inert', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await press(button('Search'))

  // Assert
  expect(document.activeElement).toBe(container.querySelector('input'))
  expect(container.querySelector('nav')?.hasAttribute('inert')).toBe(true)
})

test('typing lists the matching pages under the bar and says how many in the status line', async () => {
  // Arrange
  await drawPage('closed')
  await press(button('Search'))

  // Act
  await typeInto('se')

  // Assert
  expect(
    Array.from(
      container.querySelectorAll('ul[aria-label="Results"] button'),
    ).map((row) => row.textContent),
  ).toEqual(['Seed storageGuides', 'Seasonal checklistGuides'])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '2 pages match se.',
  )
})

test('the still of typing holds the letters the open field starts with and lists the same two pages the field lists for them (#1014)', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const typingState = Array.from(container.querySelectorAll('li')).find(
    (item) =>
      item.querySelector('h3')?.textContent === 'Typing, results start below',
  )
  const sampleLines = Array.from(
    typingState?.querySelectorAll('[inert] > div > div:last-child > div') ?? [],
  ).map((line) => line.textContent)

  // Assert
  expect(typingState?.querySelector('[inert]')?.textContent).toBe(
    'seSeed storageSeasonal checklist',
  )
  expect(sampleLines).toEqual(['Seed storage', 'Seasonal checklist'])
})

test('Escape shrinks the bar back to the pill, clears the query and returns the focus to the pill', async () => {
  // Arrange
  await drawPage('closed')
  await press(button('Search'))
  await typeInto('se')

  // Act
  await act(async () => {
    container.querySelector('input')?.dispatchEvent(
      new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'Escape',
      }),
    )
  })

  // Assert
  expect(container.querySelector('input')).toBeNull()
  expect(document.activeElement).toBe(button('Search'))
})

test('choosing a result shrinks the bar and says which page was opened', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await press(button('Seed storageGuides'))

  // Assert
  expect(container.querySelector('input')).toBeNull()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Opened Seed storage. A specimen has no pages.',
  )
})

test('ArrowDown marks the first match as current with the focus kept in the field, and Enter opens it (#947)', async () => {
  // Arrange
  await drawPage('closed')
  await press(button('Search'))
  await typeInto('se')
  const field = container.querySelector('input')
  const keyDown = (key: string): KeyboardEvent =>
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
  const arrow = keyDown('ArrowDown')
  const letter = keyDown('a')

  // Act
  await act(async () => {
    field?.dispatchEvent(arrow)
    field?.dispatchEvent(letter)
  })
  const current = container.querySelector('[data-current]')?.textContent
  const focusAfterArrow = document.activeElement
  await act(async () => {
    field?.dispatchEvent(keyDown('Enter'))
  })

  // Assert
  expect(current).toBe('Seed storageGuides')
  expect(focusAfterArrow).toBe(field)
  expect(arrow.defaultPrevented).toBe(true)
  expect(letter.defaultPrevented).toBe(false)
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Opened Seed storage. A specimen has no pages.',
  )
  expect(document.activeElement).toBe(button('Search'))
})

test('the Close button shrinks the bar for a phone, which has no Escape key', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await press(button('Close search'))

  // Assert
  expect(container.querySelector('input')).toBeNull()
  expect(document.activeElement).toBe(button('Search'))
})

test('a query that matches nothing says so in the panel', async () => {
  // Arrange
  await drawPage('open')

  // Act
  await typeInto('zq')

  // Assert
  expect(container.textContent).toContain('No page matches zq.')
})

test('pressing another tab makes it the current section and names it in the heading', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  await press(button('Plots'))

  // Assert
  expect(button('Plots').getAttribute('aria-current')).toBe('page')
  expect(container.querySelector('h1')?.textContent).toBe('Plots')
})
