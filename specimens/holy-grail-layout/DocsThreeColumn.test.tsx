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

import DocsThreeColumn from './DocsThreeColumn.tsx'

beforeEach(async () => {
  await show(<DocsThreeColumn />)
})

test('opens a closed group of the tree and marks the current page of the open one', async () => {
  // Arrange
  const history = find('button', 'History')

  // Act
  await press(history)

  // Assert
  expect(history.getAttribute('aria-expanded')).toBe('true')
  expect(
    find('a', 'Adopting an existing ledger').getAttribute('aria-current'),
  ).toBe('page')
})

test('opens one side panel at a time over the article on a narrow window', async () => {
  // Arrange
  const manual = find('button', 'Manual')
  const outline = find('button', 'On this page')

  // Act
  await press(manual)
  const treeOpen = manual.getAttribute('aria-expanded')
  await press(outline)

  // Assert
  expect(treeOpen).toBe('true')
  expect(manual.getAttribute('aria-expanded')).toBe('false')
  expect(outline.getAttribute('aria-expanded')).toBe('true')
})

test("says what a fake link would open and opens the assistant's note", async () => {
  // Arrange
  const assistant = find('button', 'Ask the guide')

  // Act
  await press(find('a', 'Start'))
  const said = container.querySelector('article [role="status"]')?.textContent
  await press(assistant)

  // Assert
  expect(said).toBe('Start would open here.')
  expect(assistant.getAttribute('aria-expanded')).toBe('true')
  expect(container.textContent).toContain('Nothing is sent.')
})
