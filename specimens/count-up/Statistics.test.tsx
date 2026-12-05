// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Statistics from './Statistics.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/** The callbacks of the observers the page made, so that a test can say what is on the screen. */
let observerCallbacks: IntersectionObserverCallback[] = []

/**
 * Stands in for the browser's observer: it records the callback, and a test calls it when the group is "seen".
 */
class StubObserver {
  public constructor(callback: IntersectionObserverCallback) {
    observerCallbacks.push(callback)
  }

  public observe(): void {}

  public disconnect(): void {}
}

/**
 * Sets what the reader's "reduce motion" setting answers.
 *
 * @param isReduced - Whether the reader asked for reduced motion.
 */
function setReducedMotion(isReduced: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: isReduced && query.includes('reduce'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

beforeEach(() => {
  observerCallbacks = []
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  })
  vi.stubGlobal('IntersectionObserver', StubObserver)
  setReducedMotion(false)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawStatistics(): Promise<void> {
  await act(async () => {
    root.render(<Statistics />)
  })
}

/**
 * Tells the specimen that the group is on the screen, as the browser's observer does.
 *
 * @returns Nothing.
 */
async function showGroup(): Promise<void> {
  await act(async () => {
    // Every observer the page made is told that the group is on the screen
    for (const callback of observerCallbacks) {
      callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    }
  })
}

/**
 * Lets the clock run for some time, a frame at a time.
 *
 * @param milliseconds - How long.
 * @returns Nothing.
 */
async function runClock(milliseconds: number): Promise<void> {
  await act(async () => {
    vi.advanceTimersByTime(milliseconds)
  })
}

/**
 * Reads the digits on their way, figure by figure.
 *
 * @returns The text of each figure's counting digits.
 */
function digitsOnTheWay(): string[] {
  return Array.from(
    container.querySelectorAll('[data-count-digits]'),
    (digits) => digits.textContent,
  )
}

/**
 * Reads the totals a screen reader finds, figure by figure.
 *
 * @returns The text of each figure that is not hidden.
 */
function totalsForScreenReaders(): string[] {
  return Array.from(
    container.querySelectorAll('[data-statistic] .sr-only'),
    (total) => total.textContent,
  )
}

test('the figures wait at zero until the group is seen, and a screen reader finds the totals from the start', async () => {
  // Arrange
  // Act
  await drawStatistics()

  // Assert
  expect(digitsOnTheWay()).toEqual(['0', '0', '0.0', '0'])
  expect(totalsForScreenReaders()).toEqual(['1,248', '38', '4.8', '1,284,903'])
  expect(
    container
      .querySelector('[data-count-phase]')
      ?.getAttribute('data-count-phase'),
  ).toBe('waiting')
})

test('the first sight of the group counts up to the totals in two seconds, with the figures on their way hidden from a screen reader', async () => {
  // Arrange
  await drawStatistics()

  // Act
  await showGroup()
  await runClock(1000)
  const midway = digitsOnTheWay()
  const phaseMidway = container
    .querySelector('[data-count-phase]')
    ?.getAttribute('data-count-phase')
  await runClock(1200)

  // Assert
  expect(midway).toEqual(['1,088', '33', '4.2', '1,120,404'])
  expect(phaseMidway).toBe('counting')
  expect(digitsOnTheWay()).toEqual(['1,248', '38', '4.8', '1,284,903'])
  expect(
    container
      .querySelector('[data-count-phase]')
      ?.getAttribute('data-count-phase'),
  ).toBe('done')
  expect(
    Array.from(container.querySelectorAll('[data-count-digits]')).every(
      (digits) => digits.getAttribute('aria-hidden') === 'true',
    ),
  ).toBe(true)
})

test('seeing the group again after the count has finished does not start it again', async () => {
  // Arrange
  await drawStatistics()
  await showGroup()
  await runClock(2400)

  // Act
  await showGroup()
  await runClock(100)

  // Assert
  expect(digitsOnTheWay()).toEqual(['1,248', '38', '4.8', '1,284,903'])
})

test('Replay count sends the figures back to zero and counts again, also while a count is on its way', async () => {
  // Arrange
  await drawStatistics()
  await showGroup()
  await runClock(1000)
  const replay = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Replay count',
  )

  // Act
  await act(async () => {
    replay?.click()
  })
  await runClock(16)
  const justAfterReplay = digitsOnTheWay()
  await runClock(2400)

  // Assert
  expect(justAfterReplay[0]).not.toBe('1,248')
  expect(Number(justAfterReplay[1])).toBeLessThan(10)
  expect(digitsOnTheWay()).toEqual(['1,248', '38', '4.8', '1,284,903'])
})

test('for a reader who asked for reduced motion the totals are there from the start and Replay count changes nothing', async () => {
  // Arrange
  setReducedMotion(true)
  await drawStatistics()

  // Act
  const atStart = digitsOnTheWay()
  const replay = Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === 'Replay count',
  )
  await act(async () => {
    replay?.click()
  })

  // Assert
  expect(atStart).toEqual(['1,248', '38', '4.8', '1,284,903'])
  expect(digitsOnTheWay()).toEqual(['1,248', '38', '4.8', '1,284,903'])
  expect(
    container
      .querySelector('[data-count-phase]')
      ?.getAttribute('data-count-phase'),
  ).toBe('done')
})

test('a browser with no observer counts at once instead of never', async () => {
  // Arrange
  vi.stubGlobal('IntersectionObserver', undefined)

  // Act
  await drawStatistics()
  await runClock(2400)

  // Assert
  expect(digitsOnTheWay()).toEqual(['1,248', '38', '4.8', '1,284,903'])
})

test('the key names the seven states of the count', async () => {
  // Arrange
  await drawStatistics()

  // Act
  const names = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Before it starts',
    'Counting',
    'Finished',
    'Replaying',
    'Reduced motion',
    'Long number',
    'Decimals',
  ])
})
