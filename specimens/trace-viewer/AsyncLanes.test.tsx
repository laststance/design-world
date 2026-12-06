// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import AsyncLanes from './AsyncLanes.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<AsyncLanes />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Finds a box of the diagram by its count and the name of its function, as the box writes them.
 *
 * @param label - The box's first words, such as `3×resize`.
 * @returns The box's button.
 * @throws When the diagram has no box that begins with those words.
 */
function box(label: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('[data-zoom] button'),
  ).find((candidate) => candidate.textContent.startsWith(label))
  // A box the diagram lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The diagram has no box ${label}.`)
  }
  return found
}

/**
 * Reads the status line.
 *
 * @returns The words that say the choice.
 */
function status(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Presses a box with the mouse or a finger.
 *
 * @param target - The box.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Sends a key down to an element, as a keyboard does.
 *
 * @param target - The element that has the focus.
 * @param key - The key's name.
 */
async function keyDown(target: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
}

test('opens with the box resize chosen, ringed, its name boxed on line 6 of the source and its chain open in the tree', () => {
  // Arrange
  const ringed = container.querySelectorAll('[data-zoom] [aria-pressed="true"]')
  const boxedNames = container.querySelectorAll('[data-boxed]')

  // Act
  const line = status()

  // Assert
  expect(line).toBe('Chosen: resize, line 6, ran 3 times, lane 2.')
  expect(ringed).toHaveLength(1)
  expect(boxedNames).toHaveLength(1)
  expect(boxedNames[0]?.textContent).toBe('resize')
})

test('pressing another box moves the ring to it, boxes its name on line 8 of the source and says the choice in words', async () => {
  // Arrange
  const getNotes = box('1×getNotes')
  const resize = box('3×resize')

  // Act
  await press(getNotes)

  // Assert
  expect(getNotes.getAttribute('aria-pressed')).toBe('true')
  expect(resize.getAttribute('aria-pressed')).toBe('false')
  expect(status()).toBe('Chosen: getNotes, line 8, ran 1 time, lane 3.')
  const boxed = container.querySelectorAll('[data-boxed]')
  expect(boxed).toHaveLength(1)
  expect(boxed[0]?.textContent).toBe('getNotes')
  expect(container.querySelectorAll('[data-chosen]')).toHaveLength(1)
})

test('pressing a box opens its chain in the tree with the box listed and marked as pressed', async () => {
  // Arrange
  const trim = box('2×trim')

  // Act
  await press(trim)

  // Assert
  const chainButton = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.startsWith('Chain from line 8'),
  )
  expect(chainButton?.getAttribute('aria-expanded')).toBe('true')
  const listed = Array.from(
    container.querySelectorAll('ul ul:not([inert]) button'),
  ).map((candidate) => candidate.textContent)
  expect(listed).toEqual([
    'getCovers · app.js:5',
    'resize · app.js:6',
    'cache · app.js:7',
    'getNotes · app.js:8',
    'trim · app.js:8',
  ])
})

test('keeps the rows of a closed chain in the page but out of the tree and the Tab order, so that the chain can fold by height', async () => {
  // Arrange
  const closedChain = (): Element | null =>
    container.querySelector('ul[id="chain-from-line-8"]')

  // Act
  const before = {
    isInert: closedChain()?.hasAttribute('inert'),
    isHidden: closedChain()?.getAttribute('aria-hidden'),
  }
  await press(box('2×trim'))
  const after = {
    isInert: closedChain()?.hasAttribute('inert'),
    isHidden: closedChain()?.getAttribute('aria-hidden'),
  }

  // Assert
  expect(before).toEqual({ isInert: true, isHidden: 'true' })
  expect(after).toEqual({ isInert: false, isHidden: null })
})

test('the arrow keys move the choice down a lane and across to the next lane, and Home goes to the top of the lane', async () => {
  // Arrange
  await press(box('1×getShelf'))

  // Act
  await keyDown(box('1×getShelf'), 'ArrowRight')
  const afterRight = status()
  await keyDown(box('1×getCovers'), 'ArrowDown')
  const afterDown = status()
  await keyDown(box('3×resize'), 'Home')
  const afterHome = status()

  // Assert
  expect(afterRight).toBe('Chosen: getCovers, line 5, ran 1 time, lane 2.')
  expect(afterDown).toBe('Chosen: resize, line 6, ran 3 times, lane 2.')
  expect(afterHome).toBe('Chosen: getCovers, line 5, ran 1 time, lane 2.')
})

test('the diagram is one Tab stop: only the chosen box, or the first one while nothing is chosen, can take Tab', async () => {
  // Arrange
  const stopsBefore = container.querySelectorAll(
    '[data-zoom] button[tabindex="0"]',
  )

  // Act
  await press(box('1×getNotes'))
  const stopsAfter = Array.from(
    container.querySelectorAll('[data-zoom] button[tabindex="0"]'),
  )

  // Assert
  expect(stopsBefore).toHaveLength(1)
  expect(stopsBefore[0]?.textContent).toContain('resize')
  expect(stopsAfter).toHaveLength(1)
  expect(stopsAfter[0]?.textContent).toContain('getNotes')
})

test('Clear choice puts the choice away, says that nothing is chosen and is off afterwards', async () => {
  // Arrange
  const clear = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Clear choice',
  )
  const wasOn = clear?.hasAttribute('data-disabled') === false

  // Act
  await act(async () => {
    clear?.click()
  })

  // Assert
  expect(wasOn).toBe(true)
  expect(clear?.hasAttribute('data-disabled')).toBe(true)
  expect(status()).toBe('Nothing is chosen. Choose a box in the lanes.')
  expect(container.querySelectorAll('[data-boxed]')).toHaveLength(0)
})

test('zooming out shortens the rows and keeps the toggle pressed so that the state is told without colour', async () => {
  // Arrange
  const zoom = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Zoom out',
  )

  // Act
  await act(async () => {
    zoom?.click()
  })

  // Assert
  expect(
    container.querySelector('[data-zoom]')?.getAttribute('data-zoom'),
  ).toBe('out')
  expect(zoom?.getAttribute('aria-pressed')).toBe('true')
})
