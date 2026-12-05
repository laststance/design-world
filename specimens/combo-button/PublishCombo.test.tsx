// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import PublishCombo from './PublishCombo.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<PublishCombo initialState={initialState} />)
  })
}

/**
 * Finds the main half of the combo button.
 *
 * @returns The button.
 * @throws When the page has none.
 */
function mainHalf(): HTMLButtonElement {
  const group = container.querySelector('[role="group"]')
  const button = group?.querySelector('button')
  // A page with no main half is a mistake of the test
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('The page has no main half.')
  }
  return button
}

/**
 * Lists the options of the open menu with their titles.
 *
 * @returns The titles, in the menu's order; empty while no menu is open.
 */
function menuTitles(): string[] {
  return Array.from(document.querySelectorAll('[role="menuitemradio"]')).map(
    (item) => item.children[1]?.firstElementChild?.textContent.trim() ?? '',
  )
}

test('starts with the menu open when the still asks for it, each option showing its title and its line', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const titles = menuTitles()
  const firstOption = document.querySelector('[role="menuitemradio"]')

  // Assert
  expect(titles).toEqual(['Publish now', 'Publish tomorrow', 'Save as a draft'])
  expect(firstOption?.textContent).toContain(
    'Readers see the post at once, and followers get an email about it.',
  )
  expect(firstOption?.getAttribute('aria-checked')).toBe('true')
})

test('starts with the menu shut and the main half saying Publish now when the page starts closed', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  const titles = menuTitles()

  // Assert
  expect(titles).toEqual([])
  expect(mainHalf().textContent.trim()).toBe('Publish now')
})

test('relabels the main half when an option is chosen and publishes nothing', async () => {
  // Arrange
  await drawSpecimen('open')
  const second = document.querySelectorAll('[role="menuitemradio"]')[1]

  // Act
  await act(async () => {
    // happy-dom has no pointer model: one click is what a press comes to there
    if (second instanceof HTMLElement) {
      second.click()
    }
  })

  // Assert
  expect(mainHalf().textContent.trim()).toBe('Publish tomorrow')
  expect(container.textContent).toContain('Draft')
  expect(container.textContent).toContain(
    'The main button now says "Publish tomorrow". Nothing was published yet.',
  )
})

test('shows the word for the work while it runs and the new status when it ends', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await act(async () => {
    mainHalf().click()
  })
  const whileWorking = mainHalf().textContent.trim()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200)
  })

  // Assert
  expect(whileWorking).toBe('Publishing')
  expect(mainHalf().textContent.trim()).toBe('Publish now')
  expect(container.textContent).toContain('Live')
})

test('turns both halves off while the preview check fails', async () => {
  // Arrange
  await drawSpecimen('closed')

  // Act
  await act(async () => {
    container.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click()
  })
  const arrow = container.querySelector('[aria-label="Choose how to publish"]')

  // Assert
  expect(mainHalf().getAttribute('aria-disabled')).toBe('true')
  expect(arrow?.getAttribute('aria-disabled')).toBe('true')
  expect(container.textContent).toContain(
    'The preview check fails, so publishing is off until it passes.',
  )
})
