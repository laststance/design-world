// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { FOLD_MS } from './FlipDigit.tsx'
import Timer from './Timer.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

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
  vi.useFakeTimers()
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
})

/**
 * Draws the timer and waits until it is on the page.
 *
 * @returns Nothing: the timer is in `container`.
 */
async function drawTimer(): Promise<void> {
  await act(async () => {
    root.render(<Timer />)
  })
}

/**
 * Finds a control by its words.
 *
 * @param name - What the control says.
 * @returns The button.
 * @throws When no button says it.
 */
function buttonSaying(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === name,
  )
  // A control the page does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The page has no button saying ${name}.`)
  }
  return button
}

/**
 * Presses a control.
 *
 * @param name - What the control says.
 * @returns Nothing.
 */
async function press(name: string): Promise<void> {
  await act(async () => {
    buttonSaying(name).click()
  })
}

/**
 * Lets the clock run for some time.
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
 * Reads the time as a screen reader finds it.
 *
 * @returns The words of the timer.
 */
function timeInWords(): string {
  return container.querySelector('[role="timer"] .sr-only')?.textContent ?? ''
}

/**
 * Reads the status line.
 *
 * @returns What the live region says.
 */
function statusLine(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

test('the page opens on three minutes, stopped, with nothing said and no card folding', async () => {
  // Arrange
  // Act
  await drawTimer()

  // Assert
  expect(timeInWords()).toBe('3 minutes')
  expect(statusLine()).toBe('')
  expect(
    container
      .querySelector('[role="timer"]')
      ?.getAttribute('data-clock-status'),
  ).toBe('stopped')
  expect(container.querySelectorAll('[role="timer"] [data-card]')).toHaveLength(
    4,
  )
})

test('Start counts the clock down a second at a time and the button becomes Pause, with no announcement of the seconds', async () => {
  // Arrange
  await drawTimer()

  // Act
  await press('Start')
  await runClock(3000)

  // Assert
  expect(timeInWords()).toBe('2 minutes 57 seconds')
  expect(buttonSaying('Pause')).toBeDefined()
  expect(statusLine()).toBe('Timer started.')
})

test('a card whose digit changes folds with two flaps over the hinge, and is at rest again once the fold has ended', async () => {
  // Arrange
  await drawTimer()
  await press('Start')

  // Act
  await runClock(1000)
  const flapsDuringFold = container.querySelectorAll(
    '[role="timer"] [data-card] > span.z-10',
  ).length
  await runClock(FOLD_MS)
  const flapsAfterFold = container.querySelectorAll(
    '[role="timer"] [data-card] > span.z-10',
  ).length

  // Assert
  expect(flapsDuringFold).toBe(6)
  expect(flapsAfterFold).toBe(0)
})

test('for a reader who asked for reduced motion a new digit replaces the old one at once, with no flap', async () => {
  // Arrange
  setReducedMotion(true)
  await drawTimer()
  await press('Start')

  // Act
  await runClock(1000)

  // Assert
  expect(timeInWords()).toBe('2 minutes 59 seconds')
  expect(
    container.querySelectorAll('[role="timer"] [data-card] > span.z-10'),
  ).toHaveLength(0)
  expect(
    Array.from(
      container.querySelectorAll('[role="timer"] [data-card]'),
      (card) => card.getAttribute('data-card'),
    ),
  ).toEqual(['0', '2', '5', '9'])
})

test('Pause stops the clock where it is and says where, and Start carries on from there', async () => {
  // Arrange
  await drawTimer()
  await press('Start')
  await runClock(5000)

  // Act
  await press('Pause')
  const saidOnPause = statusLine()
  await runClock(4000)
  const stillAt = timeInWords()
  await press('Start')
  await runClock(2000)

  // Assert
  expect(saidOnPause).toBe('Paused at 2 minutes 55 seconds.')
  expect(stillAt).toBe('2 minutes 55 seconds')
  expect(timeInWords()).toBe('2 minutes 53 seconds')
})

test('Reset puts the clock back to three minutes and +1 minute adds a minute', async () => {
  // Arrange
  await drawTimer()
  await press('Start')
  await runClock(10_000)

  // Act
  await press('+1 minute')
  const afterAdd = timeInWords()
  await press('Reset')

  // Assert
  expect(afterAdd).toBe('3 minutes 50 seconds')
  expect(timeInWords()).toBe('3 minutes')
  expect(statusLine()).toBe('Timer reset to 3 minutes.')
  expect(buttonSaying('Start')).toBeDefined()
})

test('the clock ends at zero with Time is up said once, and Start is dimmed and does nothing until Reset or +1 minute', async () => {
  // Arrange
  await drawTimer()
  await press('Reset')
  await press('Start')

  // Act
  await runClock(181_000)
  const startButton = buttonSaying('Start')
  const wasDimmed = startButton.getAttribute('aria-disabled')
  await press('Start')
  const afterStart = timeInWords()

  // Assert
  expect(afterStart).toBe('0 seconds')
  expect(statusLine()).toBe('Time is up.')
  expect(wasDimmed).toBe('true')
  expect(
    container
      .querySelector('[role="timer"]')
      ?.getAttribute('data-clock-status'),
  ).toBe('finished')
})

test('the key names the six states of the clock', async () => {
  // Arrange
  await drawTimer()

  // Act
  const names = Array.from(
    container.querySelectorAll('h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Stopped',
    'Running',
    'Mid-fold',
    'Paused',
    'Finished',
    'Reduced motion',
  ])
})
