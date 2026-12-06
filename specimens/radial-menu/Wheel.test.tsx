// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Wheel from './Wheel.tsx'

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
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(isMotionReduced = true): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<Wheel initialState="closed" />)
  })
}

/**
 * Finds a button or a radio by its words.
 *
 * @param name - The words of the control.
 * @returns The control.
 * @throws When the page has no such control.
 */
function controlNamed(name: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('button, [role="radio"]'),
  ).find((control) => control.textContent === name)
  // A page without the control is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no control named "${name}".`)
  }
  return found
}

/**
 * Presses a control, as a click does.
 *
 * @param name - The words of the control.
 */
async function press(name: string): Promise<void> {
  const control = controlNamed(name)
  await act(async () => {
    control.click()
  })
}

/**
 * Presses a key on the item that has focus.
 *
 * @param key - The key's name.
 */
async function pressKey(key: string): Promise<void> {
  await act(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true }),
    )
  })
}

/**
 * Lists the labels of the items that are out.
 *
 * @returns The labels, in the order the items stand.
 */
function itemLabels(): string[] {
  return Array.from(container.querySelectorAll('[role="menuitem"]')).map(
    (item) => item.textContent ?? '',
  )
}

test('the wheel opens closed: only the Tools button shows, and it says it is collapsed', async () => {
  // Arrange
  // Act
  await drawSpecimen()

  // Assert
  expect(itemLabels()).toEqual([])
  expect(controlNamed('Tools').getAttribute('aria-expanded')).toBe('false')
})

test('pressing Tools puts the six items of the full circle out, each with its label, and moves focus to the first', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Tools')

  // Assert
  expect(itemLabels()).toEqual([
    'Brush',
    'Erase',
    'Fill',
    'Text',
    'Shape',
    'Pick',
  ])
  expect(controlNamed('Tools').getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement?.textContent).toBe('Brush')
})

test('under reduced motion the items stand in their places at once, with no trip', async () => {
  // Arrange
  await drawSpecimen(true)

  // Act
  await press('Tools')

  // Assert
  const first = container.querySelector<HTMLElement>('[role="menuitem"]')
  expect(first?.style.translate).toBe('0px -112px')
  expect(first?.className).toContain('opacity-100')
})

test('the arrow keys go round the circle and only the item the keys are on is a tab stop', async () => {
  // Arrange
  await drawSpecimen()
  await press('Tools')

  // Act
  await pressKey('ArrowRight')
  const afterRight = document.activeElement?.textContent
  const tabStops = Array.from(
    container.querySelectorAll('[role="menuitem"][tabindex="0"]'),
  ).map((item) => item.textContent)
  await pressKey('ArrowLeft')
  await pressKey('ArrowLeft')

  // Assert
  expect(afterRight).toBe('Erase')
  expect(tabStops).toEqual(['Erase'])
  expect(document.activeElement?.textContent).toBe('Pick')
})

test('Escape closes the wheel and gives focus back to Tools', async () => {
  // Arrange
  await drawSpecimen()
  await press('Tools')

  // Act
  await pressKey('Escape')

  // Assert
  expect(itemLabels()).toEqual([])
  expect(document.activeElement).toBe(controlNamed('Tools'))
})

test('choosing an item closes the wheel, names the choice and returns focus to Tools', async () => {
  // Arrange
  await drawSpecimen()
  await press('Tools')

  // Act
  await press('Fill')

  // Assert
  expect(itemLabels()).toEqual([])
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Chose Fill.',
  )
  expect(document.activeElement).toBe(controlNamed('Tools'))
})

test('the half circle holds four items and the quarter circle three', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await press('Half circle')
  await press('Tools')
  const halfItems = itemLabels()
  await press('Quarter circle')

  // Assert
  expect(halfItems).toEqual(['Brush', 'Erase', 'Fill', 'Text'])
  expect(itemLabels()).toEqual(['Brush', 'Erase', 'Fill'])
})

test('where motion is welcome, a closed wheel keeps its items in the page, out of the keyboard and the screen reader, while they go back, and takes them away after 200 ms', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen(false)
  await press('Tools')

  // Act
  await pressKey('Escape')
  const labelsAtOnce = itemLabels()
  const menuAtOnce = container.querySelector('[role="menu"]')
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250)
  })

  // Assert
  expect(labelsAtOnce).toEqual([
    'Brush',
    'Erase',
    'Fill',
    'Text',
    'Shape',
    'Pick',
  ])
  expect(menuAtOnce?.hasAttribute('inert')).toBe(true)
  expect(itemLabels()).toEqual([])
  expect(document.activeElement).toBe(controlNamed('Tools'))
})

test('a wheel that is open keeps its menu in the keyboard and the screen reader', async () => {
  // Arrange
  await drawSpecimen(false)

  // Act
  await press('Tools')

  // Assert
  expect(container.querySelector('[role="menu"]')?.hasAttribute('inert')).toBe(
    false,
  )
})

test('the state key names every look of the wheel and holds no control that takes a press or a Tab', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const heading = container.querySelector('h2#states-heading')
  const names = Array.from(container.querySelectorAll('section h3')).map(
    (item) => item.textContent,
  )
  const pinnedControls = container.querySelectorAll(
    '[aria-hidden="true"] button, [aria-hidden="true"] a, [aria-hidden="true"] [tabindex]',
  )

  // Assert
  expect(heading?.textContent).toBe('States')
  expect(names).toEqual([
    'Closed',
    'Open, full circle',
    'Open, half circle',
    'Open, quarter circle',
    'Hover',
    'Focus',
    'Press',
    'Chosen',
  ])
  expect(pinnedControls).toHaveLength(0)
})
