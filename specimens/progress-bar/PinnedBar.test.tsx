// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import PinnedBar from './PinnedBar.tsx'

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
  vi.restoreAllMocks()
})

/**
 * Renders the page for a reader whose system allows or reduces motion.
 *
 * @param isReduced - Whether the system asks for less motion.
 */
async function render(isReduced: boolean): Promise<void> {
  // happy-dom has no media query of the system: the test answers for it
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: isReduced,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  )
  await act(async () => {
    root.render(<PinnedBar />)
  })
}

/**
 * Lets time pass on the fake clock in short steps, drawing the page after each one, since React draws a change only
 * when its act ends and the clock schedules its next line from the draw.
 *
 * @param ms - How long to let pass, in milliseconds.
 */
async function pass(ms: number): Promise<void> {
  // Each short step is its own act, so that every line is drawn before the next is due
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    await act(async () => {
      vi.advanceTimersByTime(50)
    })
  }
}

/**
 * Finds a control of the page by its words.
 *
 * @param words - The control's words.
 * @returns The control.
 * @throws When the page has none.
 */
function control(words: string): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((button) => button.textContent === words)
  // A page with no such control is a mistake of the test
  if (found === undefined) {
    throw new Error(`The page has no control "${words}".`)
  }
  return found
}

/**
 * Finds the row under the live terminal's log: the bar while the job runs, the prompt once it is done. The state key
 * further down the page holds terminals of its own, so the first log on the page is the live one.
 *
 * @returns The row's element.
 * @throws When the page has no terminal.
 */
function footerRow(): Element {
  const footer = container.querySelector('[role="log"]')?.nextElementSibling
  // A page with no terminal is a mistake of the test
  if (footer === null || footer === undefined) {
    throw new Error('The page has no terminal.')
  }
  return footer
}

/**
 * Reads the live bar row's label and the share a screen reader is given.
 *
 * @returns The row's text and its `aria-valuenow`, none when the bar is erased.
 */
function barRow(): { text: string; valueNow: string | null } {
  const row = footerRow()
  return {
    text: row.textContent,
    valueNow: row.getAttribute('aria-valuenow'),
  }
}

/**
 * Lists the rows of the live terminal's log.
 *
 * @returns The rows' elements, oldest first.
 */
function logRows(): Element[] {
  return Array.from(container.querySelector('[role="log"]')?.children ?? [])
}

test('a reader who asked for less motion gets the upgrade standing at 73 percent, with Play on offer and the bar at the foot', async () => {
  // Arrange
  await render(true)

  // Act
  const row = barRow()

  // Assert
  expect(control('Play')).toBeDefined()
  expect(row.text.startsWith('Upgrade: [ 73%] [####')).toBe(true)
  expect(row.valueNow).toBe('70')
})

test('a reader who allows motion gets the upgrade running, and a line prints about every 220 ms', async () => {
  // Arrange
  await render(false)
  const before = logRows().length
  const lastBefore = logRows().at(-1)?.textContent

  // Act
  await pass(300)

  // Assert
  expect(control('Pause')).toBeDefined()
  expect(before).toBe(13)
  expect(logRows().at(-1)?.textContent).not.toBe(lastBefore)
})

test('Pause stops the lines and the bar where they stand, and Play starts them again', async () => {
  // Arrange
  await render(false)
  await act(async () => {
    control('Pause').click()
  })
  const textWhilePaused = container.querySelector('[role="log"]')?.textContent

  // Act
  await pass(1000)
  const textAfterWaiting = container.querySelector('[role="log"]')?.textContent
  await act(async () => {
    control('Play').click()
  })
  await pass(500)

  // Assert
  expect(textAfterWaiting).toBe(textWhilePaused)
  expect(container.querySelector('[role="log"]')?.textContent).not.toBe(
    textWhilePaused,
  )
})

test('the live region says the share once for every ten percent, and the bar stands still at 90 percent through the slow step', async () => {
  // Arrange
  await render(false)

  // Act
  await pass(5000)
  const duringSlowStep = barRow().text
  await pass(1500)
  const laterInSlowStep = barRow().text
  const status = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(duringSlowStep.startsWith('Upgrade: [ 90%]')).toBe(true)
  expect(laterInSlowStep.startsWith('Upgrade: [ 90%]')).toBe(true)
  // The number stays with its unit: a no-break space stands between them
  expect(status).toBe('Upgrade at 90\u00a0percent.')
})

test('when the job ends the bar row is erased, the summary prints, the prompt returns and the same control runs it again', async () => {
  // Arrange
  await render(false)

  // Act
  await pass(20000)
  const hasBar = footerRow().getAttribute('role') === 'progressbar'
  const logText = container.querySelector('[role="log"]')?.textContent ?? ''

  // Assert
  expect(hasBar).toBe(false)
  expect(footerRow().textContent.startsWith('$')).toBe(true)
  expect(logText).toContain('Done. 10 packages upgraded.')
  expect(control('Run again')).toBeDefined()
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'Upgrade finished with two warnings. A restart is needed.',
  )
})

test('Restart starts the upgrade over from the line the page arrives at, running', async () => {
  // Arrange
  await render(true)

  // Act
  await act(async () => {
    control('Restart').click()
  })

  // Assert
  expect(control('Pause')).toBeDefined()
  expect(barRow().text.startsWith('Upgrade: [ 73%]')).toBe(true)
})
