// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import FittsLaw from './FittsLaw.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The reading the fake clock gives to the next press. */
let clock = 0

beforeEach(() => {
  clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<FittsLaw />)
  })
}

/**
 * Finds an element by the data attribute the specimen marks it with.
 *
 * @param name - The attribute, such as `data-fitts-start`.
 * @returns The element, or `null` when the page has none.
 */
function marked(name: string): HTMLElement | null {
  return container.querySelector<HTMLElement>(`[${name}]`)
}

/**
 * Presses Start, as a mouse click does, at a time on the fake clock.
 *
 * @param at - The clock's reading.
 */
function pressStart(at: number): void {
  clock = at
  act(() => {
    marked('data-fitts-start')?.click()
  })
}

/**
 * Presses the target with a pointer that goes down on it, at a time on the fake clock.
 *
 * @param at - The clock's reading.
 * @param pointerType - `mouse`, `pen` or `touch`.
 */
function pressTargetWith(at: number, pointerType: string): void {
  clock = at
  act(() => {
    marked('data-fitts-target')?.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType,
      }),
    )
  })
}

/**
 * Reads the name of the specimen's state from the status panel.
 *
 * @returns The name, such as `Target shown`.
 */
function phaseName(): string {
  return marked('data-fitts-phase')?.textContent ?? ''
}

/**
 * Reads the sentence the status panel says.
 *
 * @returns The sentence under the state's name.
 */
function message(): string {
  return marked('data-fitts-message')?.textContent ?? ''
}

test('the specimen starts waiting, with no target on the board, Start ready and an empty result', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const start = marked('data-fitts-start')

  // Assert
  expect(phaseName()).toBe('Waiting')
  expect(message()).toBe('Press Start. Next: Medium target, middle, 2.3 bits.')
  expect(start?.getAttribute('aria-disabled')).toBe('false')
  expect(marked('data-fitts-target')).toBeNull()
  expect(marked('data-fitts-empty')?.textContent).toContain(
    'Nothing measured yet',
  )
})

test('Start shows a target named by its size and distance, and Start turns disabled while it shows', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressStart(1000)

  // Assert
  expect(phaseName()).toBe('Target shown')
  expect(marked('data-fitts-target')?.getAttribute('aria-label')).toBe(
    'Target: medium target, middle',
  )
  expect(marked('data-fitts-start')?.getAttribute('aria-disabled')).toBe('true')
})

test('pressing the target with a mouse times the press from the moment it showed and fills the mouse table', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(1000)

  // Act
  pressTargetWith(1640, 'mouse')

  // Assert
  expect(phaseName()).toBe('Hit')
  expect(message()).toBe(
    'Hit in 640 ms (medium target, middle, mouse or pen). Press Start for the next target.',
  )
  expect(marked('data-fitts-target')).toBeNull()
  expect(
    container.querySelector(
      '[data-fitts-table="pointer"] [data-fitts-cell="medium-middle"]',
    )?.textContent,
  ).toContain('640 ms')
  expect(container.querySelector('[data-fitts-list]')?.textContent).toContain(
    '640 ms',
  )
})

test('a finger, a mouse and the keyboard each get a table of their own, so no time of one joins another', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  pressStart(0)
  pressTargetWith(500, 'mouse')
  pressStart(1000)
  pressTargetWith(1700, 'touch')
  pressStart(2000)
  clock = 2300
  act(() => {
    marked('data-fitts-target')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 0 }),
    )
  })

  // Assert
  expect(container.querySelector('[data-fitts-table="pointer"]')).not.toBeNull()
  expect(container.querySelector('[data-fitts-table="touch"]')).not.toBeNull()
  expect(
    container.querySelector('[data-fitts-table="keyboard"]'),
  ).not.toBeNull()
  expect(
    container.querySelector(
      '[data-fitts-table="keyboard"] [data-fitts-cell="large-near"]',
    )?.textContent,
  ).toContain('300 ms')
  expect(
    container.querySelector('[data-fitts-table="keyboard"]')?.textContent,
  ).toContain('whatever its size or distance')
})

test('the keyboard press hands the focus back to Start, so a keyboard reader does not lose its place', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)

  // Act
  clock = 400
  act(() => {
    marked('data-fitts-target')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 0 }),
    )
  })

  // Assert
  expect(document.activeElement).toBe(marked('data-fitts-start'))
})

test('the click that follows a mouse press is no second press', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)

  // Act
  pressTargetWith(500, 'mouse')
  act(() => {
    marked('data-fitts-start')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 1 }),
    )
  })

  // Assert
  expect(container.querySelectorAll('[data-fitts-list] li')).toHaveLength(1)
})

test('a press on the bare board while the target shows is a miss: it is marked, the target stays and the miss is counted in the hit', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)

  // Act
  clock = 200
  act(() => {
    marked('data-fitts-board')?.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
      }),
    )
  })
  const whileMissed = phaseName()
  const markShown = marked('data-fitts-miss') !== null
  const targetStays = marked('data-fitts-target') !== null
  pressTargetWith(900, 'mouse')

  // Assert
  expect(whileMissed).toBe('Miss')
  expect(markShown).toBe(true)
  expect(targetStays).toBe(true)
  expect(container.querySelector('[data-fitts-list]')?.textContent).toContain(
    '900 ms, 1 miss',
  )
})

test('a press on Start while the target shows is no miss', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)

  // Act
  act(() => {
    marked('data-fitts-start')?.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        pointerType: 'mouse',
      }),
    )
  })

  // Assert
  expect(phaseName()).toBe('Target shown')
})

test('after nine presses the round is Finished, and Start brings the first target again', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  for (let trial = 0; trial < 9; trial += 1) {
    pressStart(trial * 1000)
    pressTargetWith(trial * 1000 + 500, 'mouse')
  }
  const finishedName = phaseName()
  pressStart(20_000)

  // Assert
  expect(finishedName).toBe('Finished')
  expect(marked('data-fitts-target')?.getAttribute('aria-label')).toBe(
    'Target: medium target, middle',
  )
})

test('Reset empties the tables and the list and names the state Reset', async () => {
  // Arrange
  await drawSpecimen()
  pressStart(0)
  pressTargetWith(500, 'mouse')

  // Act
  act(() => {
    Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Reset')
      ?.click()
  })

  // Assert
  expect(phaseName()).toBe('Reset')
  expect(container.querySelector('[data-fitts-table]')).toBeNull()
  expect(container.querySelector('[data-fitts-list]')).toBeNull()
  expect(marked('data-fitts-empty')).not.toBeNull()
})

test('the key under the results names Waiting, Target shown, Hit, Miss, Finished, Reset, Hover, Focus, Press and Disabled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(
    container.querySelectorAll('#states-heading ~ ul h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Waiting',
    'Target shown',
    'Hit',
    'Miss',
    'Finished',
    'Reset',
    'Hover',
    'Focus',
    'Press',
    'Disabled',
  ])
})
