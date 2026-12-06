// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import PaletteDonut from './PaletteDonut.tsx'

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
    root.render(<PaletteDonut initialState={initialState} />)
  })
  // The menu's positioning and focus work take a moment
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  })
}

/**
 * Lists the words of the menu's rows.
 *
 * @returns The rows' text, in order.
 */
function menuRows(): string[] {
  return Array.from(document.querySelectorAll('[role="menuitemradio"]')).map(
    (row) => row.textContent,
  )
}

test('opens with the menu showing eleven rows, each previewing five swatches, and the colourful row checked', async () => {
  // Arrange
  await drawPage('open')

  // Act
  const rows = Array.from(document.querySelectorAll('[role="menuitemradio"]'))

  // Assert
  expect(menuRows()).toEqual([
    'Auto draws Blue here',
    'Colourful',
    'Greys',
    'Blue',
    'Yellow',
    'Green',
    'Purple',
    'Teal',
    'Orange',
    'Pink',
    'Red',
  ])
  expect(rows[3]?.querySelectorAll('span[style]')).toHaveLength(5)
  expect(rows[1]?.getAttribute('aria-checked')).toBe('true')
})

test('opens shut with the palette button naming the colourful palette and a line that says so in words', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const trigger = container.querySelector('button')

  // Assert
  expect(trigger?.textContent).toBe('Palette: Colourful')
  expect(menuRows()).toEqual([])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Palette: Colourful. Each team has a hue of its own.',
  )
})

test('choosing a one-hue row recolours the legend from strong to pale and says so in the live line', async () => {
  // Arrange
  await drawPage('open')
  const green = Array.from(
    document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
  ).find((row) => row.textContent === 'Green')

  // Act
  await act(async () => {
    green?.click()
  })
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 30)
    })
  })
  const dots = Array.from(
    container.querySelectorAll<HTMLElement>(
      'ul[aria-label="Tickets by team"] li span[style]',
    ),
  ).map((dot) => dot.style.backgroundColor)

  // Assert
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Palette: Green. One hue, strong to pale as the teams get smaller.',
  )
  expect(dots[0]).toBe('hsl(150 55% 48%)')
  expect(dots[6]).toBe('hsl(150 55% 86%)')
})

test('the legend carries every team with its tickets and share, so the colours are never the only data', async () => {
  // Arrange
  await drawPage('closed')

  // Act
  const rows = Array.from(
    container.querySelectorAll('ul[aria-label="Tickets by team"] li'),
  ).map((row) => row.textContent)

  // Assert
  expect(rows).toEqual([
    'Billing11832%',
    'Search9225%',
    'Mobile6417%',
    'Imports4111%',
    'Sharing298%',
    'Reports185%',
    'Other103%',
  ])
  expect(container.textContent).toContain('372')
})
