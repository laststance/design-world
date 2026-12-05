// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { BarDropdown } from './BarDropdown.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/**
 * Draws the dropdown inside a main area, as the specimen's screen holds it, in the given state.
 *
 * @param initialState - The state the specimen starts in.
 */
async function draw(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(
      <main>
        <button type="button">Elsewhere</button>
        <BarDropdown initialState={initialState} />
      </main>,
    )
  })
}

/**
 * Finds the Product button.
 *
 * @returns The trigger of the dropdown.
 * @throws When the page has none.
 */
function trigger(): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Product',
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error('The page has no Product button.')
  }
  return found
}

/**
 * Tells whether the panel is out of reach: closed, it is inert, so that no Tab stop and no press lands in it.
 *
 * @returns Whether the panel's frame is marked inert.
 */
function isPanelInert(): boolean {
  return (
    container.querySelector('[data-specimen-overlay]')?.hasAttribute('inert') ??
    true
  )
}

/**
 * Scrolls the main area that holds the dropdown, and lets the page hear it.
 *
 * @param top - How far to scroll it, in px.
 * @throws When the page has no main area.
 */
async function scrollMainTo(top: number): Promise<void> {
  const area = container.querySelector('main')
  // A page without its main area is a mistake of the test
  if (area === null) {
    throw new Error('The page has no main area.')
  }
  await act(async () => {
    area.scrollTop = top
    area.dispatchEvent(new Event('scroll'))
  })
}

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

test('starts closed in the closed state: the button says it is not expanded and the panel is out of reach', async () => {
  // Arrange
  await draw('closed')

  // Act
  const expanded = trigger().getAttribute('aria-expanded')

  // Assert
  expect(expanded).toBe('false')
  expect(isPanelInert()).toBe(true)
})

test('starts open in the open state, with the four destinations in reach', async () => {
  // Arrange
  await draw('open')

  // Act
  const expanded = trigger().getAttribute('aria-expanded')
  const links = container.querySelectorAll('a')

  // Assert
  expect(expanded).toBe('true')
  expect(isPanelInert()).toBe(false)
  expect(
    Array.from(links).map((link) => link.querySelector('span')?.textContent),
  ).toEqual(['Build', 'Watch', 'Cache', 'Report'])
})

test('opens on a press of the button and closes on a second press', async () => {
  // Arrange
  await draw('closed')

  // Act
  await act(async () => {
    trigger().click()
  })
  const afterFirst = trigger().getAttribute('aria-expanded')
  await act(async () => {
    trigger().click()
  })

  // Assert
  expect(afterFirst).toBe('true')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('closes on Escape and puts the focus back on the button', async () => {
  // Arrange
  await draw('open')
  const firstLink = container.querySelector('a')
  firstLink?.focus()

  // Act
  await act(async () => {
    firstLink?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(trigger())
})

test('closes on a press anywhere else on the page', async () => {
  // Arrange
  await draw('open')

  // Act
  await act(async () => {
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('stays open on a press inside the panel', async () => {
  // Arrange
  await draw('open')

  // Act
  await act(async () => {
    container
      .querySelector('ul')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('true')
})

test('closes when the page scrolls far from where it stood, and stays when it moves a few px', async () => {
  // Arrange
  await draw('open')

  // Act
  await scrollMainTo(4)
  const afterFewPx = trigger().getAttribute('aria-expanded')
  await scrollMainTo(300)

  // Assert
  expect(afterFewPx).toBe('true')
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('closes when a destination is chosen', async () => {
  // Arrange
  await draw('open')

  // Act
  await act(async () => {
    container.querySelector('a')?.click()
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})

test('closes when the focus goes to a control outside the dropdown', async () => {
  // Arrange
  await draw('open')
  const link = container.querySelector('a')
  link?.focus()
  const elsewhere = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Elsewhere',
  )

  // Act
  await act(async () => {
    elsewhere?.focus()
  })

  // Assert
  expect(trigger().getAttribute('aria-expanded')).toBe('false')
})
