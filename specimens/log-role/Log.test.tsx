// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import Log from './Log.tsx'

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
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<Log />)
  })
}

/**
 * Finds the box that holds the lines: the element the page names Packing run output.
 *
 * @returns The box.
 * @throws When the page has none.
 */
function logBox(): HTMLElement {
  const box = container.querySelector<HTMLElement>(
    '[aria-label="Packing run output"]',
  )
  // A box the page does not have is a mistake of the test
  if (box === null) {
    throw new Error('The page has no log box.')
  }
  return box
}

/**
 * Finds a button by its name.
 *
 * @param name - The button's words.
 * @returns The button.
 * @throws When the page has none.
 */
function buttonNamed(name: string): HTMLElement {
  const button = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((candidate) => candidate.textContent === name)
  // A button the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button named ${name}.`)
  }
  return button
}

/**
 * Presses a button, as a mouse or a finger does.
 *
 * @param name - The button's words.
 */
function press(name: string): void {
  act(() => {
    buttonNamed(name).click()
  })
}

/**
 * Chooses how the container is marked, by pressing the radio of that name.
 *
 * @param name - The radio's words.
 * @throws When the page has no such radio.
 */
function chooseContainer(name: string): void {
  const radio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A radio the page does not have is a mistake of the test
  if (radio === undefined) {
    throw new Error(`The page has no radio named ${name}.`)
  }
  act(() => {
    radio.click()
  })
}

/**
 * Reads the words the strip says a screen reader reads aloud, one entry for each line.
 *
 * @returns The lines read aloud, in order.
 */
function spokenLines(): string[] {
  return Array.from(
    container.querySelectorAll('[data-log-announcement] li'),
  ).map((item) => item.textContent ?? '')
}

/**
 * Reads the name of the log's state from the status panel.
 *
 * @returns The state's name.
 */
function phaseName(): string {
  return container.querySelector('[data-log-phase]')?.textContent ?? ''
}

/**
 * Makes the log's box report a size and a scroll position, as a laid out page does, and scrolls it.
 *
 * @param scrollTop - How far the box is scrolled.
 */
function scrollBoxTo(scrollTop: number): void {
  const box = logBox()
  Object.defineProperty(box, 'scrollHeight', { configurable: true, value: 600 })
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 200 })
  box.scrollTop = scrollTop
  act(() => {
    box.dispatchEvent(new Event('scroll'))
  })
}

test('the log is a labelled box with the log role, a polite live region, and starts empty', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const box = logBox()

  // Assert
  expect(box.getAttribute('role')).toBe('log')
  expect(box.getAttribute('tabindex')).toBe('0')
  expect(phaseName()).toBe('Empty')
  expect(container.querySelector('[data-log-report="live"]')?.textContent).toBe(
    'polite (implied by the log role)',
  )
})

test('Add a line puts one line at the end of the log and the strip says that line is read', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Add a line')

  // Assert
  expect(logBox().querySelectorAll('p')).toHaveLength(1)
  expect(logBox().textContent).toContain('Sorting crate 1: twelve lanterns')
  expect(spokenLines()).toEqual(['Sorting crate 1: twelve lanterns'])
  expect(phaseName()).toBe('Appending')
})

test('Add 5 lines puts five lines in the log and the strip lists them in order', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press('Add 5 lines')

  // Assert
  expect(logBox().querySelectorAll('p')).toHaveLength(5)
  expect(spokenLines()).toEqual([
    'Sorting crate 1: twelve lanterns',
    'Sealing crate 2 with blue tape',
    'Weighing crate 3: 8.4 kg',
    'Labelling crate 4 for Pier 3',
    'Loading crate 5 onto the cart',
  ])
  expect(phaseName()).toBe('Burst')
})

test('a plain container loses the log role and the strip says nothing is read', async () => {
  // Arrange
  await drawSpecimen()
  chooseContainer('Plain container')

  // Act
  press('Add a line')

  // Assert
  expect(logBox().getAttribute('role')).toBe('group')
  expect(logBox().querySelectorAll('p')).toHaveLength(1)
  expect(spokenLines()).toEqual([])
  expect(
    container.querySelector('[data-log-announcement]')?.textContent,
  ).toContain('Nothing is read.')
})

test('Clear empties the log and names the state Cleared', async () => {
  // Arrange
  await drawSpecimen()
  press('Add 5 lines')

  // Act
  press('Clear')

  // Assert
  expect(logBox().querySelectorAll('p')).toHaveLength(0)
  expect(phaseName()).toBe('Cleared')
})

test('scrolling up pauses the view, counts the lines that arrive and the jump button brings the view back', async () => {
  // Arrange
  await drawSpecimen()
  press('Add 5 lines')

  // Act
  scrollBoxTo(0)
  const phaseAfterScroll = phaseName()
  press('Add a line')
  const counted = container.textContent?.includes('1 new line below')
  press('Jump to the newest line')

  // Assert
  expect(phaseAfterScroll).toBe('Paused')
  expect(counted).toBe(true)
  expect(container.textContent).toContain('The view follows the newest line.')
  expect(phaseName()).toBe('Appending')
})
