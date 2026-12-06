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

import HeroSourceList from './HeroSourceList.tsx'

beforeEach(async () => {
  vi.useFakeTimers()
  await show(<HeroSourceList />)
})

afterEach(() => {
  vi.useRealTimers()
})

test('runs a scan with the round button and says what was found when it ends', async () => {
  // Arrange
  const round = find('button', 'Scan')

  // Act
  await press(round)
  const wordsWhileRunning = round.textContent
  await act(async () => {
    vi.advanceTimersByTime(2000)
  })

  // Assert
  expect(wordsWhileRunning).toBe('Stop')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    '3.2 GB can go',
  )
  expect(round.textContent).toBe('Again')
})

test('changes the greeting and the verb of the round button when another destination is chosen', async () => {
  // Arrange
  const privacy = find('button', 'Privacy')

  // Act
  await press(privacy)

  // Assert
  expect(container.querySelector('h1')?.textContent).toBe('Keep traces short')
  expect(privacy.getAttribute('aria-current')).toBe('page')
  expect(find('button', 'Check').textContent).toBe('Check')
})
