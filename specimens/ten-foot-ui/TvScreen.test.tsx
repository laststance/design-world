// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { initialTvState, tvReducer } from './tv-model.ts'
import type { TvAction, TvState } from './tv-model.ts'
import { TvScreen } from './TvScreen.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

// Card of the tests below: protects=the window the TV screen scrolls in follows the ring and the opened screen, at once on
// arrival and as the window's own `scroll-behavior` says after; fails_when=the window is not asked to scroll after the
// ring moves out of it, scrolls when the ring is in view, or never centres the opened screen; no_claim=the layout, which
// `tests/site/ten-foot-ui.spec.ts` measures in a browser (happy-dom lays nothing out)

/** What the window was asked to scroll to, in the order of the asks. */
interface ScrollAsk {
  readonly left: number | undefined
  readonly behavior: ScrollBehavior | undefined
}

let root: Root
let container: HTMLElement
let asks: ScrollAsk[] = []

beforeEach(() => {
  asks = []
  // happy-dom lays nothing out: the window is 360 px wide and the frame 960 px, which a phone's window gives the screen
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 360,
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
    configurable: true,
    get: () => 960,
  })
  // The fake `scrollTo` records the ask and moves the window there, as a browser does at once
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    writable: true,
    value: function scrollTo(this: HTMLElement, options: ScrollToOptions) {
      asks.push({ left: options.left, behavior: options.behavior })
      this.scrollLeft = options.left ?? 0
    },
  })
  // The TV's nudge uses the Web Animations API, which happy-dom lacks
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: () => ({ cancel: vi.fn() }),
  })
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollWidth')
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
  Reflect.deleteProperty(Element.prototype, 'animate')
})

/**
 * Draws the screen in a state.
 *
 * @param state - The TV's state.
 * @returns Nothing: the screen is in `container`.
 */
async function drawScreen(state: TvState): Promise<void> {
  await act(async () => {
    root.render(<TvScreen dispatch={vi.fn()} state={state} />)
  })
}

/**
 * Works the TV's reducer through a list of presses.
 *
 * @param actions - The presses, in order.
 * @returns The TV's state after them, from the state it starts in.
 */
function afterPresses(actions: readonly TvAction[]): TvState {
  return actions.reduce(tvReducer, initialTvState())
}

/** Down to the first poster, then right to the third: the ring on `continue-2`, at 79.6 units, with the row not scrolled. */
const TO_THIRD_POSTER: readonly TvAction[] = [
  { type: 'move', direction: 'down' },
  { type: 'move', direction: 'right' },
  { type: 'move', direction: 'right' },
]

test('the first scroll is at once and leaves a ring that is in view where it was', async () => {
  // Arrange
  const state = initialTvState()

  // Act
  await drawScreen(state)

  // Assert
  expect(asks).toEqual([{ left: 0, behavior: 'instant' }])
})

test('the window scrolls to centre a ring that moved out of it, and follows the window own smooth scroll', async () => {
  // Arrange
  await drawScreen(initialTvState())

  // Act
  await drawScreen(afterPresses(TO_THIRD_POSTER))

  // Assert
  // The third poster stands at 79.6 units, 398 px, and the window is 360 px wide
  expect(asks.at(-1)).toEqual({ left: 298, behavior: 'auto' })
})

test('the window keeps its place when the ring moves to a tile that is in view with room to spare', async () => {
  // Arrange
  await drawScreen(afterPresses(TO_THIRD_POSTER))
  const placeBefore = asks.at(-1)?.left

  // Act
  await drawScreen(
    afterPresses([...TO_THIRD_POSTER, { type: 'move', direction: 'down' }]),
  )

  // Assert
  expect(placeBefore).toBe(298)
  expect(asks.at(-1)?.left).toBe(298)
})

test('a specimen that opens with the ring deep in a row starts with the window scrolled to it, at once', async () => {
  // Arrange
  const state = afterPresses([
    { type: 'move', direction: 'down' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
  ])

  // Act
  await drawScreen(state)

  // Assert
  // The sixth poster stands at 150.4 units, so its middle is 832 px: more than the 600 px that the window can scroll
  expect(asks).toEqual([{ left: 600, behavior: 'instant' }])
})

test('an opened screen takes the window to the middle of the frame, where its words stand', async () => {
  // Arrange
  await drawScreen(afterPresses(TO_THIRD_POSTER))

  // Act
  await drawScreen(afterPresses([...TO_THIRD_POSTER, { type: 'select' }]))

  // Assert
  expect(asks.at(-1)?.left).toBe(300)
})

test('closing the opened screen takes the window back to a ring that the middle of the frame does not show', async () => {
  // Arrange
  const toSixthPoster: readonly TvAction[] = [
    { type: 'move', direction: 'down' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
    { type: 'move', direction: 'right' },
  ]
  await drawScreen(afterPresses([...toSixthPoster, { type: 'select' }]))

  // Act
  await drawScreen(
    afterPresses([...toSixthPoster, { type: 'select' }, { type: 'back' }]),
  )

  // Assert
  // The screen opened with the window at its middle, 300 px; the sixth poster's middle is 832 px, past the window
  expect(asks.map(({ left }) => left)).toEqual([300, 600])
})

test('the window is the grid and the one Tab stop, so that its edge can draw the focus ring in view at every pan', async () => {
  // Arrange
  await drawScreen(initialTvState())

  // Act
  const grid = container.querySelector('[role="grid"]')

  // Assert
  expect(grid?.getAttribute('tabindex')).toBe('0')
  expect(grid?.hasAttribute('data-tv-window')).toBe(true)
  expect(grid?.querySelector('[data-tv-frame]')).not.toBeNull()
  expect(grid?.className).toContain('overflow-x-auto')
  expect(grid?.className).toContain('@container')
})
