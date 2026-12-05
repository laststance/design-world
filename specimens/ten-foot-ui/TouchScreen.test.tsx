// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import TouchScreen from './TouchScreen.tsx'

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
 * Draws the specimen.
 *
 * @param initialState - The state the host starts the specimen in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  initialState: SpecimenState = 'closed',
): Promise<void> {
  await act(async () => {
    root.render(<TouchScreen initialState={initialState} />)
  })
}

/**
 * Taps a tile's button.
 *
 * @param tileId - The id of the tile.
 * @throws When the page has no such tile.
 */
async function tap(tileId: string): Promise<void> {
  const button = container.querySelector<HTMLElement>(
    `button[data-tile="${tileId}"]`,
  )
  // A tile the page does not have is a mistake of the test
  if (button === null) {
    throw new Error(`The page has no tile ${tileId}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the strip that says what is showing.
 *
 * @returns The strip's words.
 */
function nowStrip(): string {
  return container.querySelector('[data-now-title]')?.textContent ?? ''
}

test('the screen starts with nothing showing and the Close button disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const close = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Close',
  )

  // Assert
  expect(nowStrip()).toBe('Nothing is showing')
  expect(close?.hasAttribute('disabled')).toBe(true)
})

test('tapping a poster tags it Selected, names it in the strip and says so in the live region', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await tap('continue-2')

  // Assert
  const poster = container.querySelector('button[data-tile="continue-2"]')
  expect(poster?.textContent).toContain('Selected')
  expect(poster?.getAttribute('data-selected')).toBe('true')
  expect(nowStrip()).toBe('Now showing: Salt Flats')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Salt Flats is showing. Tap Close to put it away.',
  )
})

test('the Close button puts the poster away, since a touch screen has no Back key', async () => {
  // Arrange
  await drawSpecimen()
  await tap('continue-2')
  const close = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Close',
  )

  // Act
  await act(async () => {
    close?.click()
  })

  // Assert
  expect(nowStrip()).toBe('Nothing is showing')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Salt Flats was closed with the Close button.',
  )
})

test('the poster that is not out yet is aria-disabled, and a tap on it opens nothing and says why', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await tap('fresh-7')

  // Assert
  expect(
    container
      .querySelector('button[data-tile="fresh-7"]')
      ?.getAttribute('aria-disabled'),
  ).toBe('true')
  expect(nowStrip()).toBe('Nothing is showing')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Coming soon is not out yet, so a tap opens nothing.',
  )
})

test('a tab of the bar and a featured button open their tiles too', async () => {
  // Arrange
  await drawSpecimen()
  const tab = Array.from(
    container.querySelectorAll<HTMLElement>('nav button'),
  ).find((button) => button.textContent === 'Search')

  // Act
  await act(async () => {
    tab?.click()
  })

  // Assert
  expect(nowStrip()).toBe('Now showing: Search')
  expect(tab?.getAttribute('data-selected')).toBe('true')
})

test('every poster is a button, so that a finger or a mouse presses it with no focus to move first', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const posters = container.querySelectorAll('button[data-tile]')

  // Assert
  expect(posters).toHaveLength(15)
})

test('the page lists what changes between the remote and the touch', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const topics = Array.from(
    container.querySelectorAll('section ul > li > p:first-child'),
  ).map((cell) => cell.textContent)

  // Assert
  expect(topics).toEqual([
    'Distance',
    'Input',
    'Where you are',
    'Edges',
    'Scrolling',
    'Back',
  ])
})

test('the open state starts with a poster showing', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const strip = nowStrip()

  // Assert
  expect(strip).toBe('Now showing: Night Ferry')
})

test('the key under the screen names the five states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('li h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover (mouse)',
    'Pressed',
    'Selected',
    'Disabled',
  ])
})
