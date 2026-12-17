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

import LauncherHome from './LauncherHome.tsx'

beforeEach(async () => {
  await show(<LauncherHome />)
})

test('stars an app with a pressed toggle and says so', async () => {
  // Arrange
  const star = find('button', 'Star Siskinnib')

  // Act
  await press(star)

  // Assert
  expect(star.getAttribute('aria-pressed')).toBe('true')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Siskinnib added to your starred apps.',
  )
})

test('shows one part of the page for the Files tab', async () => {
  // Arrange
  const files = find('[role="tab"]', 'Files')

  // Act
  await press(files)

  // Assert
  expect(files.getAttribute('aria-selected')).toBe('true')
  expect(container.querySelector('#launcher-files')?.textContent).toBe(
    'Recent files',
  )
  expect(container.querySelector('#launcher-apps')).toBeNull()
})

test('opens a row of the navigation in place', async () => {
  // Arrange
  const apps = find('button', 'Apps')

  // Act
  await press(apps)

  // Assert
  expect(apps.getAttribute('aria-expanded')).toBe('true')
  expect(find('a', 'Recent apps').textContent).toBe('Recent apps')
})
