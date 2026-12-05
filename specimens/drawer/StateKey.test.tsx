// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { StateKey } from './StateKey.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** The controls and the areas that take the focus from a Tab or a press. */
const FOCUSABLE =
  'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]'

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
  container.remove()
})

/**
 * Draws the key of one drawer in the test's container.
 *
 * @param kind - The drawer specimen whose key to draw.
 */
function drawKeyOf(kind: 'overlay' | 'push' | 'inline'): void {
  act(() => {
    root.render(<StateKey kind={kind} />)
  })
}

/**
 * Reads the names of the states the key shows, in order.
 *
 * @returns The text of each state's heading.
 */
function stateNames(): string[] {
  return [...container.querySelectorAll('li h3')].map(
    (heading) => heading.textContent,
  )
}

test('the overlay drawer key names Closed, Open, Row hover, Row focus, Row press and Swiping, and no narrow window', () => {
  // Arrange
  drawKeyOf('overlay')

  // Act
  const names = stateNames()

  // Assert
  expect(names).toEqual([
    'Closed',
    'Open',
    'Row hover',
    'Row focus',
    'Row press',
    'Swiping',
  ])
})

test('the push drawer key names Closed, Open, Row hover, Row focus, Row press and Narrow window, and no swipe', () => {
  // Arrange
  drawKeyOf('push')

  // Act
  const names = stateNames()

  // Assert
  expect(names).toEqual([
    'Closed',
    'Open',
    'Row hover',
    'Row focus',
    'Row press',
    'Narrow window',
  ])
})

test('the inline drawer key names Closed, Open, Row hover, Row focus, Row press and Narrow window, and no swipe', () => {
  // Arrange
  drawKeyOf('inline')

  // Act
  const names = stateNames()

  // Assert
  expect(names).toEqual([
    'Closed',
    'Open',
    'Row hover',
    'Row focus',
    'Row press',
    'Narrow window',
  ])
})

test('the overlay drawer key draws its swipe with an arrow and its open state with a scrim, which the push key leaves out', () => {
  // Arrange
  drawKeyOf('overlay')
  const overlayArrows = container.querySelectorAll(
    '[data-sample="swiping"] svg',
  ).length
  const overlayScrims = container.querySelectorAll(
    '[data-sample="open"] .bg-black\\/60',
  ).length

  // Act
  drawKeyOf('push')
  const pushArrows = container.querySelectorAll(
    '[data-sample="narrow"] svg',
  ).length
  const pushScrims = container.querySelectorAll(
    '[data-sample="open"] .bg-black\\/60',
  ).length

  // Assert
  expect(overlayArrows).toBe(1)
  expect(overlayScrims).toBe(1)
  expect(pushArrows).toBe(0)
  expect(pushScrims).toBe(0)
})

// One test for each kind of drawer
for (const kind of ['overlay', 'push', 'inline'] as const) {
  test(`the ${kind} drawer key hides every sample from assistive technology and holds nothing that takes the focus`, () => {
    // Arrange
    drawKeyOf(kind)

    // Act
    const samples = container.querySelectorAll('li > div:first-child')
    const focusable = container.querySelectorAll(FOCUSABLE)

    // Assert
    expect(samples).toHaveLength(6)
    // Each sample of the key is hidden from assistive technology
    for (const sample of samples) {
      expect(sample.getAttribute('aria-hidden')).toBe('true')
    }
    expect(focusable).toHaveLength(0)
  })
}
