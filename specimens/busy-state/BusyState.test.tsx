// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import BusyState from './BusyState.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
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

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<BusyState />)
  })
}

/**
 * Presses a button or a radio by its words.
 *
 * @param name - The control's words.
 * @throws When the page has none.
 */
async function press(name: string): Promise<void> {
  const control = Array.from(
    container.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find((candidate) => candidate.textContent === name)
  // A control the page lacks is a mistake of the test
  if (control === undefined) {
    throw new Error(`The page has no control ${name}.`)
  }
  await act(async () => {
    control.click()
  })
}

/**
 * Lets the clock run in steps of 100 ms, each inside its own act(), so that React draws and sets the next timer between
 * two steps, as it does in a browser.
 *
 * @param ms - How many milliseconds pass.
 */
async function wait(ms: number): Promise<void> {
  // One step at a time, so that a state that sets a timer has drawn before the next step
  for (let passed = 0; passed < ms; passed += 100) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })
  }
}

/**
 * Finds the results region.
 *
 * @returns The list that the page names Search results.
 * @throws When the page has none.
 */
function region(): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    '[aria-label="Search results"]',
  )
  // A page with no region is a mistake of the test
  if (found === null) {
    throw new Error('The page has no results region.')
  }
  return found
}

/**
 * Reads what the strip says a screen reader reads.
 *
 * @returns One entry for each line.
 */
function spoken(): string[] {
  return Array.from(container.querySelectorAll('[data-busy-spoken] li')).map(
    (line) => line.textContent ?? '',
  )
}

test('the results region is a polite live region that is not busy before the first load', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const list = region()

  // Assert
  expect(list.getAttribute('aria-live')).toBe('polite')
  expect(list.hasAttribute('aria-busy')).toBe(false)
})

test('while rows arrive the region carries aria-busy true and the strip stays empty', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Load results')
  await wait(1100)

  // Assert
  expect(region().getAttribute('aria-busy')).toBe('true')
  expect(region().querySelectorAll('li:not([data-skeleton])')).toHaveLength(2)
  expect(spoken()).toEqual([])
})

test('when the load ends the flag comes down and the region is read once', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Load results')
  await wait(3500)

  // Assert
  expect(region().hasAttribute('aria-busy')).toBe(false)
  expect(spoken()).toEqual([
    '5 results: Harbour tour, Lantern workshop, Rope knots class, Night market walk, Tea tasting',
  ])
  expect(container.querySelector('[data-busy-status]')?.textContent).toBe(
    'Loaded 5 results.',
  )
})

test('with no aria-busy every row is read as it arrives', async () => {
  // Arrange
  await drawSpecimen()
  await press('No aria-busy')

  // Act
  await press('Load results')
  await wait(1600)

  // Assert
  expect(region().hasAttribute('aria-busy')).toBe(false)
  expect(spoken()).toEqual([
    'Harbour tour',
    'Lantern workshop',
    'Rope knots class',
  ])
})

test('a flag that is never cleared leaves the region busy and silent after the load', async () => {
  // Arrange
  await drawSpecimen()
  await press('Never cleared')

  // Act
  await press('Load results')
  await wait(3500)

  // Assert
  expect(region().getAttribute('aria-busy')).toBe('true')
  expect(spoken()).toEqual([])
  expect(
    container
      .querySelector('[data-busy-state]')
      ?.getAttribute('data-busy-state'),
  ).toBe('stuck')
})

test('a failing request puts its error in the region and says that the results are partial', async () => {
  // Arrange
  await drawSpecimen()
  await press('Fails')

  // Act
  await press('Load results')
  await wait(2500)

  // Assert
  expect(region().textContent).toContain(
    'Could not load the rest of the results.',
  )
  expect(container.querySelector('[data-busy-status]')?.textContent).toBe(
    'Loading stopped. The results below are partial.',
  )
})

test('the key names the four states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
  ).map((heading) => heading.textContent)

  // Assert
  expect(names).toEqual(['Not busy', 'Busy', 'Done', 'Stuck busy'])
})

test('before the first load the frame names itself in words, inside the box', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const words = region().textContent

  // Assert
  expect(words).toBe('Search results appear here after you press Load results.')
  expect(region().getAttribute('aria-label')).toBe('Search results')
})

test('while rows arrive each row still to come is a skeleton row hidden from a screen reader, and none is left when the load ends', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Load results')
  await wait(1100)
  const skeletons = Array.from(region().querySelectorAll('[data-skeleton]'))
  await wait(2500)

  // Assert
  expect(skeletons).toHaveLength(3)
  expect(skeletons.map((row) => row.getAttribute('aria-hidden'))).toEqual([
    'true',
    'true',
    'true',
  ])
  expect(region().querySelectorAll('[data-skeleton]')).toHaveLength(0)
  expect(region().querySelectorAll('li')).toHaveLength(5)
})

test('a failing request leaves no skeleton row behind: the failure line stands where the rows were to come', async () => {
  // Arrange
  await drawSpecimen()
  await press('Fails')

  // Act
  await press('Load results')
  await wait(2500)

  // Assert
  expect(region().querySelectorAll('[data-skeleton]')).toHaveLength(0)
  expect(region().querySelectorAll('li')).toHaveLength(4)
})
