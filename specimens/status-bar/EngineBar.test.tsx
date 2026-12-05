// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import EngineBar from './EngineBar.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<EngineBar />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Finds a button by its name.
 *
 * @param name - The button's accessible name: its `aria-label`, or its words.
 * @returns The button.
 * @throws When the page has none with that name.
 */
function button(name: string): HTMLElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  )
  // A button the page lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no button ${name}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Reads the words of the engine's status.
 *
 * @returns The words the status holds.
 */
function engineStatus(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the bar's figures.
 *
 * @returns The text of the list of figures.
 */
function figures(): string {
  return (
    container.querySelector('[aria-label="Resource use"]')?.textContent ?? ''
  )
}

test('the bar opens on the engine running with the memory of the engine and two services added up', () => {
  // Arrange
  const words = engineStatus()

  // Act
  const text = figures()

  // Assert
  expect(words).toBe('Engine running')
  expect(text).toContain('970 MB of 4.0 GB')
  expect(text).toContain('1.0%')
  expect(text).toContain('3.4 GB of 40 GB')
})

test('starting a service grows the memory figure and the row says Running and offers Stop', async () => {
  // Arrange
  const start = button('Start queue-worker')

  // Act
  await press(start)

  // Assert
  expect(figures()).toContain('1.7 GB of 4.0 GB')
  expect(button('Stop queue-worker').textContent).toBe('Stop')
})

test('stopping the engine says so in words, empties the memory and processor figures and turns every row button off', async () => {
  // Arrange
  const stopEngine = button('Stop engine')

  // Act
  await press(stopEngine)

  // Assert
  expect(engineStatus()).toBe('Engine stopped')
  expect(figures()).toContain('Memory --')
  expect(figures()).toContain('CPU --')
  expect(button('Start queue-worker').hasAttribute('data-disabled')).toBe(true)
  expect(container.textContent).toContain(
    'The engine is not running, so no service can be switched.',
  )
})

test('starting the engine again passes through Engine starting and is running after its moment, with the old services back', async () => {
  // Arrange
  await press(button('Stop engine'))

  // Act
  await press(button('Start engine'))
  const whileStarting = engineStatus()
  await act(async () => {
    vi.advanceTimersByTime(1300)
  })

  // Assert
  expect(whileStarting).toBe('Engine starting')
  expect(engineStatus()).toBe('Engine running')
  expect(figures()).toContain('970 MB of 4.0 GB')
})

test('the memory figure gains the word High when the services together come near the limit', async () => {
  // Arrange
  await press(button('Start indexer'))

  // Act
  await press(button('Start queue-worker'))

  // Assert
  expect(figures()).toContain('4.1 GB of 4.0 GB')
  expect(figures()).toContain('High')
})

test('the filter lists only the running services and says so when none runs', async () => {
  // Arrange
  // The switch is driven by a hidden check box, which a click on the switch presses
  const filter = container.querySelector<HTMLElement>(
    'label input[type="checkbox"]',
  )
  // A page without the switch is a mistake of the test
  if (filter === null) {
    throw new Error('The page has no filter switch.')
  }

  // Act
  await press(filter)
  const names = Array.from(container.querySelectorAll('tbody th')).map(
    (cell) => cell.textContent,
  )
  await press(button('Stop engine'))

  // Assert
  expect(names).toEqual(['web-front', 'cache'])
  expect(container.querySelector('tbody')?.textContent).toBe(
    'No service is running.',
  )
})
