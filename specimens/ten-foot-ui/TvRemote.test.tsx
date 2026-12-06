// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { SpecimenState } from '../../lib/specimen-states.ts'

import TvRemote from './TvRemote.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement
/** The elements the fake `animate` was asked to nudge, one for each edge that was hit. */
let nudged: Element[] = []

beforeEach(() => {
  nudged = []
  // happy-dom has no Web Animations: the test records which element was asked to nudge
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: function animate(this: Element) {
      nudged.push(this)
      return { cancel: vi.fn() }
    },
  })
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

/**
 * Draws the specimen on a screen that does, or does not, ask for less motion.
 *
 * @param isMotionReduced - Whether the person's system asks for less motion.
 * @param initialState - The state the host starts the specimen in.
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(
  isMotionReduced = false,
  initialState: SpecimenState = 'closed',
): Promise<void> {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isMotionReduced,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  await act(async () => {
    root.render(<TvRemote initialState={initialState} />)
  })
}

/**
 * Finds the screen's grid.
 *
 * @returns The grid.
 * @throws When the page has none.
 */
function grid(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="grid"]')
  // A page with no grid is a mistake of the test
  if (found === null) {
    throw new Error('The page has no grid.')
  }
  return found
}

/**
 * Presses a key on the screen's grid, as the keyboard does.
 *
 * @param key - The key's name.
 * @param type - `keydown` or `keyup`.
 * @returns The event, so that a test can ask whether it was cancelled.
 */
async function pressOnScreen(
  key: string,
  type: 'keydown' | 'keyup' = 'keydown',
): Promise<KeyboardEvent> {
  const event = new KeyboardEvent(type, {
    key,
    bubbles: true,
    cancelable: true,
  })
  await act(async () => {
    grid().dispatchEvent(event)
  })
  return event
}

/**
 * Presses a button of the remote on the page.
 *
 * @param name - The button's name.
 * @throws When the page has no such button.
 */
async function pressRemote(name: string): Promise<void> {
  const button = container.querySelector<HTMLElement>(
    `[data-remote] button[aria-label="${name}"]`,
  )
  // A button the page does not have is a mistake of the test
  if (button === null) {
    throw new Error(`The remote has no button named ${name}.`)
  }
  await act(async () => {
    button.click()
  })
}

/**
 * Reads a part of the readout under the screen.
 *
 * @param part - The `data-` name: `focus`, `outcome`, `last-key` or `message`.
 * @returns The part's text.
 */
function readout(part: string): string {
  return container.querySelector(`[data-${part}]`)?.textContent ?? ''
}

test('the screen starts at rest with the focus on Play and the grid naming it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const active = grid().getAttribute('aria-activedescendant')

  // Assert
  expect(active).toBe('tile-hero-0')
  expect(readout('outcome')).toBe('Rest')
  expect(readout('focus')).toBe('Focus: Play, Featured, 1 of 2')
})

test('the arrow keys move the focus to the nearest tile and keep the page from scrolling', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const event = await pressOnScreen('ArrowDown')
  await pressOnScreen('ArrowRight')

  // Assert
  expect(event.defaultPrevented).toBe(true)
  expect(grid().getAttribute('aria-activedescendant')).toBe('tile-continue-1')
  expect(readout('outcome')).toBe('Focus moved')
  expect(readout('last-key')).toBe('Right')
  expect(readout('focus')).toBe('Focus: Night Ferry, Continue watching, 2 of 7')
})

test('the focused tile wears the focus look and the others rest', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const focused = container.querySelector('#tile-hero-0')?.className ?? ''
  const resting = container.querySelector('#tile-hero-1')?.className ?? ''

  // Assert
  expect(focused).toContain('scale-110')
  expect(resting).toContain('scale-100')
})

test('a poster past the safe margin scrolls its row so that the focused poster stays inside', async () => {
  // Arrange
  await drawSpecimen()
  await pressOnScreen('ArrowDown')

  // Act
  for (let press = 0; press < 5; press += 1) {
    await pressOnScreen('ArrowRight')
  }

  // Assert
  const sixth = container.querySelector<HTMLElement>('#tile-continue-5')
  expect(readout('focus')).toBe(
    'Focus: Quiet Harbour, Continue watching, 6 of 7',
  )
  // The tile stands at its place in the row and the row's scroll slides it left
  const standsAt = Number.parseFloat(sixth?.style.left ?? '')
  const slidBy = Number.parseFloat(sixth?.style.translate ?? '')
  expect(standsAt + slidBy).toBeCloseTo(150.4, 3)
})

test('pressing right at the end of a row says the focus is at an edge and nudges the ring once', async () => {
  // Arrange
  await drawSpecimen()
  await pressOnScreen('ArrowDown')

  // Act
  await pressOnScreen('ArrowLeft')

  // Assert
  expect(readout('outcome')).toBe('At an edge')
  expect(readout('message')).toBe(
    'Left from Tide Tables: nothing there. The focus stays.',
  )
  expect(nudged.map((element) => element.id)).toEqual(['tile-continue-0'])
})

test('the ring does not nudge when the system asks for less motion, and the state still says it is at an edge', async () => {
  // Arrange
  await drawSpecimen(true)
  await pressOnScreen('ArrowDown')

  // Act
  await pressOnScreen('ArrowLeft')

  // Assert
  expect(nudged).toHaveLength(0)
  expect(readout('outcome')).toBe('At an edge')
})

test('Enter held down marks the tile pressed and letting it go selects it and opens its screen', async () => {
  // Arrange
  await drawSpecimen()
  await pressOnScreen('ArrowDown')

  // Act
  await pressOnScreen('Enter')
  const whileHeld = readout('outcome')
  await pressOnScreen('Enter', 'keyup')

  // Assert
  expect(whileHeld).toBe('Pressed')
  expect(readout('outcome')).toBe('Selected')
  expect(container.querySelector('[data-now-showing]')?.textContent).toContain(
    'Tide Tables',
  )
})

test('Escape closes the screen that OK opened and puts the focus back on its tile', async () => {
  // Arrange
  await drawSpecimen()
  await pressOnScreen('ArrowDown')
  await pressOnScreen('Enter')
  await pressOnScreen('Enter', 'keyup')

  // Act
  await pressOnScreen('Escape')

  // Assert
  expect(container.querySelector('[data-now-showing]')).toBeNull()
  expect(readout('message')).toBe(
    'Back closed Tide Tables. The focus is on its tile again.',
  )
})

test('Escape from deep in a row takes the focus to Home and Backspace on Home would leave the app', async () => {
  // Arrange
  await drawSpecimen(false, 'open')

  // Act
  await pressOnScreen('Escape')
  const afterFirst = grid().getAttribute('aria-activedescendant')
  await pressOnScreen('Backspace')

  // Assert
  expect(afterFirst).toBe('tile-nav-0')
  expect(readout('message')).toBe(
    'Back on Home would leave the app. In this demonstration it stays here.',
  )
})

test('while Back has something to do, the page marks an overlay open so that Escape is the screen and not the stage', async () => {
  // Arrange
  await drawSpecimen()
  await pressOnScreen('ArrowUp')
  const onHome = container.querySelector('[data-specimen-overlay][data-open]')

  // Act
  await pressOnScreen('ArrowDown')

  // Assert
  expect(onHome).toBeNull()
  expect(
    container.querySelector('[data-specimen-overlay][data-open]'),
  ).not.toBeNull()
})

test('the buttons of the remote do what the arrow keys, Enter and Escape do', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  await pressRemote('Down')
  await pressRemote('Right')
  const moved = readout('focus')
  await pressRemote('OK')
  const selected = readout('outcome')
  await pressRemote('Back')

  // Assert
  expect(moved).toBe('Focus: Night Ferry, Continue watching, 2 of 7')
  expect(selected).toBe('Selected')
  expect(readout('outcome')).toBe('Back')
})

test('OK on the poster that is not out yet says so and opens nothing', async () => {
  // Arrange
  await drawSpecimen()
  await pressRemote('Down')
  await pressRemote('Down')
  // Seven presses of Right reach the last poster of the row
  for (let press = 0; press < 7; press += 1) {
    await pressRemote('Right')
  }

  // Act
  await pressRemote('OK')

  // Assert
  expect(readout('focus')).toBe('Focus: Coming soon, New this week, 8 of 8')
  expect(readout('outcome')).toBe('Disabled tile')
  expect(container.querySelector('[data-now-showing]')).toBeNull()
  expect(
    container.querySelector('#tile-fresh-7')?.getAttribute('aria-disabled'),
  ).toBe('true')
})

test('the safe margin button hides and draws the dashed line', async () => {
  // Arrange
  await drawSpecimen()
  const shown = container.querySelector('[data-safe-area]') !== null
  const toggle = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Safe margin',
  )

  // Act
  await act(async () => {
    toggle?.click()
  })

  // Assert
  expect(shown).toBe(true)
  expect(container.querySelector('[data-safe-area]')).toBeNull()
  expect(toggle?.getAttribute('aria-pressed')).toBe('false')
})

test('Reset brings the focus back to Play', async () => {
  // Arrange
  await drawSpecimen(false, 'open')
  const reset = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Reset',
  )

  // Act
  await act(async () => {
    reset?.click()
  })

  // Assert
  expect(grid().getAttribute('aria-activedescendant')).toBe('tile-hero-0')
})

test('the open state starts with the focus deep in the first row of posters', async () => {
  // Arrange
  await drawSpecimen(false, 'open')

  // Act
  const active = grid().getAttribute('aria-activedescendant')

  // Assert
  expect(active).toBe('tile-continue-5')
})

test('the key under the screen names the seven states', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const names = Array.from(container.querySelectorAll('li h3')).map(
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Rest',
    'Focus moved',
    'Pressed',
    'Selected',
    'Disabled tile',
    'At an edge',
    'Back',
  ])
})
