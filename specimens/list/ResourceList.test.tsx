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

import ResourceList from './ResourceList.tsx'

beforeEach(async () => {
  await show(<ResourceList />)
})

test('removes a row at once with no question and offers Undo', async () => {
  // Arrange
  const remove = find(
    'button',
    'Remove A short history of signage from Reading',
  )

  // Act
  await press(remove)

  // Assert
  expect(container.textContent).not.toContain('A short history of signage, ')
  expect(container.textContent).toContain('Removed A short history of signage')
  expect(find('button', 'Undo').textContent).toBe('Undo')
})

test('puts a removed row back in its place when Undo is pressed', async () => {
  // Arrange
  await press(find('button', 'Remove A short history of signage from Reading'))

  // Act
  await press(find('button', 'Undo'))

  // Assert
  const titles = Array.from(
    container.querySelectorAll('section li a > span:first-child'),
  ).map((title) => title.textContent)
  expect(titles.slice(0, 3)).toEqual([
    'Notes on tide tables',
    'A short history of signage',
    'Paper weights compared',
  ])
  expect(container.textContent).toContain('A removed row waits here')
})

test('shows another board and an empty section as a dashed zone with words', async () => {
  // Arrange
  const garden = find('button', 'Garden')

  // Act
  await press(garden)

  // Assert
  expect(garden.getAttribute('aria-current')).toBe('page')
  expect(container.textContent).toContain('Nothing in Wish list yet.')
})

test('draws three sections for the Studio board and leaves the Archive as a dashed zone', () => {
  // Arrange
  const sections = container.querySelectorAll(
    'section[aria-labelledby^="section-"]',
  )

  // Act
  const archive = container.querySelector(
    'section[aria-labelledby="section-archive"]',
  )

  // Assert
  expect(sections).toHaveLength(3)
  expect(archive?.textContent).toContain('Nothing in Archive yet.')
})

/**
 * Presses a control the way a mouse does: a click whose `detail` counts one press, which the keyboard's click lacks.
 *
 * @param target - The control.
 */
async function pressWithMouse(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }),
    )
  })
}

test('a row that a mouse press removes leaves its dashed room, so that the next row keeps its place under the pointer', async () => {
  // Arrange
  const placeOfNext = (): number =>
    Array.from(container.querySelectorAll('section li')).findIndex((row) =>
      row.textContent.includes('Paper weights compared'),
    )
  const before = placeOfNext()

  // Act
  await pressWithMouse(
    find('button', 'Remove A short history of signage from Reading'),
  )

  // Assert
  expect(before).toBe(2)
  expect(placeOfNext()).toBe(2)
  expect(container.querySelectorAll('li[data-room]')).toHaveLength(1)
})

test('a row that the keyboard removes leaves no room and the next row moves up, since the focus has gone to it', async () => {
  // Arrange
  const next = 'Remove Paper weights compared from Reading'

  // Act
  await press(find('button', 'Remove A short history of signage from Reading'))

  // Assert
  expect(container.querySelectorAll('li[data-room]')).toHaveLength(0)
  expect(document.activeElement?.getAttribute('aria-label')).toBe(next)
})

test('after Remove the focus stays in the list, on the next row, and never goes to Undo in the foot slot', async () => {
  // Arrange
  const remove = find('button', 'Remove Notes on tide tables from Reading')

  // Act
  await pressWithMouse(remove)

  // Assert
  expect(document.activeElement?.getAttribute('aria-label')).toBe(
    'Remove A short history of signage from Reading',
  )
  expect(document.activeElement?.textContent).not.toBe('Undo')
})

test('the last row of a section that is removed leaves the focus on the list, so that it never falls to the page', async () => {
  // Arrange
  await press(find('button', 'Remove Colour contrast checker from Tools'))

  // Act
  await press(find('button', 'Remove Print order form from Tools'))

  // Assert
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Resources')
})
