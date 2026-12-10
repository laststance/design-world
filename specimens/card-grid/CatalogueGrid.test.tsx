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

import CatalogueGrid from './CatalogueGrid.tsx'

beforeEach(async () => {
  await show(<CatalogueGrid />)
})

test('draws twenty-four cards on the first page of a hundred and twelve connectors', () => {
  // Arrange
  const cards = container.querySelectorAll('button[aria-describedby]')

  // Act
  const status = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(cards).toHaveLength(24)
  expect(status).toBe('112 connectors')
  expect(container.textContent).toContain('Page 1 of 5')
})

test('narrows the catalogue to a category and goes back to its first page', async () => {
  // Arrange
  await press(find('button', 'Next page'))
  const security = container.querySelector<HTMLInputElement>(
    'input[value="security"]',
  )

  // Act
  await act(async () => {
    security?.click()
  })

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '14 connectors',
  )
  expect(container.textContent).toContain('Page 1 of 1')
})

test('says when nothing matches the typed words and offers to clear the search', async () => {
  // Arrange
  const field = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set

  // Act
  await act(async () => {
    setter?.call(field, 'zzzz')
    field?.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const said = container.textContent?.includes('No connector matches "zzzz".')
  await press(find('button', 'Clear search'))

  // Assert
  expect(said).toBe(true)
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '112 connectors',
  )
})

test('hands the focus to the search field when Clear search takes itself away with the empty result, never to the page body', async () => {
  // Arrange
  const field = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  await act(async () => {
    setter?.call(field, 'zzzz')
    field?.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const clear = find('button', 'Clear search')
  clear.focus()

  // Act
  await press(clear)

  // Assert
  expect(clear.isConnected).toBe(false)
  expect(document.activeElement).toBe(field)
})

test('a press of a card names it in the status, beside the count', async () => {
  // Arrange
  const card = find('button', 'Birch Funnel')

  // Act
  await press(card)

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '112 connectors. Pressed Birch Funnel; its page would open here.',
  )
})

test('a search that empties the list leaves the count alone in the status, with no press the list no longer shows', async () => {
  // Arrange
  await press(find('button', 'Birch Funnel'))
  const field = container.querySelector<HTMLInputElement>(
    'input[type="search"]',
  )
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set

  // Act
  await act(async () => {
    setter?.call(field, 'zzzz')
    field?.dispatchEvent(new Event('input', { bubbles: true }))
  })

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '0 connectors',
  )
})

test('the status keeps an invisible copy of the press of each of the 112 cards, so that no press makes it taller', () => {
  // Arrange
  const status = container.querySelector('[role="status"]')

  // Act
  const reserve = Array.from(
    status?.parentElement?.querySelectorAll<HTMLElement>('[data-sentence]') ??
      [],
  )

  // Assert
  expect(reserve).toHaveLength(112)
  expect(
    reserve.every((copy) => copy.getAttribute('aria-hidden') === 'true'),
  ).toBe(true)
  expect(reserve.map((copy) => copy.dataset.sentence)).toContain(
    '112 connectors. Pressed Amber Counter; its page would open here.',
  )
})
