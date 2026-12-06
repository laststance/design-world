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

import GroupedSidebar from './GroupedSidebar.tsx'

beforeEach(async () => {
  await show(<GroupedSidebar />)
})

test('opens a closed group of the sidebar in place and marks the page chosen in its breadcrumb', async () => {
  // Arrange
  const registry = find('button', 'Registry')

  // Act
  await press(registry)
  await press(find('a', 'Tokens'))

  // Assert
  expect(registry.getAttribute('aria-expanded')).toBe('true')
  expect(find('a', 'Tokens').getAttribute('aria-current')).toBe('page')
  expect(
    container.querySelector(
      'nav[aria-label="Breadcrumb"] [aria-current="page"]',
    )?.textContent,
  ).toBe('Tokens')
})

test('hides the sidebar with its toggle and names the toggle for what it does next', async () => {
  // Arrange
  const toggle = find('button', 'Hide sidebar')

  // Act
  await press(toggle)

  // Assert
  expect(toggle.getAttribute('aria-label')).toBe('Show sidebar')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(
    container.querySelector('nav[aria-label="Workspace"]')?.className,
  ).toContain('hidden')
})

/**
 * Draws the specimen again in a window narrower than 768px, where the sidebar lies over the page.
 */
async function showInNarrowWindow(): Promise<void> {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: true,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  )
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<GroupedSidebar />)
  })
}

/**
 * Presses a key on the sidebar's navigation, the way a reader's keyboard does once the focus is inside it.
 *
 * @param key - The key's name.
 */
async function pressKeyInSidebar(key: string): Promise<void> {
  const sidebar = container.querySelector('nav[aria-label="Workspace"]')
  await act(async () => {
    sidebar?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

test('puts a sidebar that lies over the page away with Escape, and gives the focus back to the toggle that opened it', async () => {
  // Arrange
  await showInNarrowWindow()
  const toggle = find('button', 'Show sidebar')
  await press(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')

  // Act
  await pressKeyInSidebar('Escape')

  // Assert
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(toggle)
})

test('leaves a sidebar that stands beside the page open when Escape is pressed in it', async () => {
  // Arrange
  const toggle = find('button', 'Hide sidebar')

  // Act
  await pressKeyInSidebar('Escape')

  // Assert
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
})

test('tells a reader on a narrow screen where the shut sidebar is, and stops telling once it is open', async () => {
  // Arrange
  await showInNarrowWindow()
  const hint =
    'The sidebar is shut on a narrow screen. Press the button at the top left to open it.'
  const shownWhenShut = container.textContent?.includes(hint)

  // Act
  await press(find('button', 'Show sidebar'))

  // Assert
  expect(shownWhenShut).toBe(true)
  expect(container.textContent).not.toContain(hint)
})

test('shows a page with figures and recent changes under the heading, never empty blocks', async () => {
  // Arrange
  const hint = 'The sidebar is shut on a narrow screen.'

  // Act
  const figures = Array.from(container.querySelectorAll('dt')).map(
    (term) => term.textContent,
  )
  const changes = container.querySelectorAll(
    'section[aria-labelledby="recent-changes"] li',
  ).length

  // Assert
  expect(figures).toEqual(['Open items', 'Changed today', 'Waiting for review'])
  expect(changes).toBe(4)
  expect(container.textContent).not.toContain(hint)
})
