// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import AtomicLiveRegion from './AtomicLiveRegion.tsx'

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
    root.render(<AtomicLiveRegion />)
  })
}

/**
 * Presses a button by its words.
 *
 * @param name - The button's words.
 * @throws When the page has none.
 */
async function press(name: string): Promise<void> {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === name,
  )
  // A button the page lacks is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads the announcements of one strip.
 *
 * @param mode - `partial` for the region that is not atomic, `atomic` for the other.
 * @returns The lines the strip lists, newest first.
 */
function spokenBy(mode: string): string[] {
  return Array.from(
    container.querySelectorAll(`[data-spoken="${mode}"] li`),
  ).map((line) => line.textContent ?? '')
}

test('the two regions are real live regions and differ only in aria-atomic', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const regions = Array.from(
    container.querySelectorAll('[aria-live="polite"]'),
  ).map((region) => region.getAttribute('aria-atomic'))

  // Assert
  expect(regions).toEqual(['false', 'true'])
})

test('changing the gate makes the region that is not atomic say B7 and the atomic one say the whole row', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Change the gate')

  // Assert
  expect(spokenBy('partial')).toEqual(['B7'])
  expect(spokenBy('atomic')).toEqual(['Flight AA21, Gate B7, Departs 14:20'])
})

test('the chat example adds a line, and the atomic region reads every line again', async () => {
  // Arrange
  await drawSpecimen()
  const chatRadio = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"]'),
  ).find((radio) => radio.textContent === 'Chat lines')

  // Act
  await act(async () => {
    chatRadio?.click()
  })
  await press('Add a line')

  // Assert
  expect(spokenBy('partial')).toEqual(['Jon: Is the bus here yet'])
  expect(spokenBy('atomic')).toEqual([
    'Mara: I am at the gate, Jon: Is the bus here yet',
  ])
})

test('Reset empties both strips and puts the gate back to B4', async () => {
  // Arrange
  await drawSpecimen()
  await press('Change the gate')

  // Act
  await press('Reset')

  // Assert
  expect(spokenBy('partial')).toEqual([])
  expect(container.textContent).toContain('Nothing yet. Change a part above.')
  expect(container.textContent).toContain('B4')
})

test('the key names the three settings', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual(['Partial', 'Atomic', 'Alert'])
})
