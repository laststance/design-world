// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import SetupWait from './SetupWait.tsx'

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
    root.render(<SetupWait />)
  })
}

/**
 * Lets time pass on the fake clock in short steps, drawing the page after each one.
 *
 * @param ms - How long to let pass, in milliseconds.
 */
async function pass(ms: number): Promise<void> {
  // Each short step is its own act, so that every small step of the bar is drawn before the next is due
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
 * Reads the bar's fill as the share it is scaled to.
 *
 * @returns The fill's `scaleX`, from 0 to 1.
 */
function fillScale(): number {
  const fill = container.querySelector<HTMLElement>('[role="progressbar"] span')
  const match = /scaleX\(([\d.]+)\)/u.exec(fill?.style.transform ?? '')
  return Number(match?.[1] ?? 'NaN')
}

test('the bar arrives a third full with a tip under it and a link to more', async () => {
  // Arrange
  await render(false)

  // Act
  const lead = container.querySelector('section h1')?.textContent

  // Assert
  expect(fillScale()).toBeCloseTo(0.33, 2)
  expect(lead).toBe('Saving setup of field-notes-app')
  expect(container.textContent).toContain(
    'Tip: Tarnquoll is good at small fixes',
  )
  expect(container.querySelector('a')?.textContent).toBe('See how teams use it')
})

test('a reader who asked for less motion gets the bar standing at its first third until they press Play', async () => {
  // Arrange
  await render(true)

  // Act
  await pass(2000)
  const standing = fillScale()
  await act(async () => {
    control('Play').click()
  })
  await pass(2000)

  // Assert
  expect(standing).toBeCloseTo(0.33, 2)
  expect(fillScale()).toBeGreaterThan(0.36)
})

test('the bar creeps on, never going back, while the job runs', async () => {
  // Arrange
  await render(false)
  const first = fillScale()

  // Act
  await pass(3000)
  const second = fillScale()
  await pass(3000)
  const third = fillScale()

  // Assert
  expect(second).toBeGreaterThan(first)
  expect(third).toBeGreaterThan(second)
})

test('Finish now fills the bar, says the setup is saved and dims the controls that no longer apply', async () => {
  // Arrange
  await render(false)

  // Act
  await act(async () => {
    control('Finish now').click()
  })

  // Assert
  expect(fillScale()).toBe(1)
  expect(container.querySelector('section h1')?.textContent).toBe(
    'Saved setup of field-notes-app',
  )
  expect(control('Fail').getAttribute('aria-disabled')).toBe('true')
  expect(container.querySelectorAll('[role="status"]')[1]?.textContent).toBe(
    'Setup saved.',
  )
})

test('Fail turns the page to a failure with Try again in the column, and Try again starts the wait over with the focus on a control', async () => {
  // Arrange
  await render(false)
  await act(async () => {
    control('Fail').click()
  })
  const lead = container.querySelector('section h1')?.textContent

  // Act
  const tryAgain = control('Try again')
  tryAgain.focus()
  await act(async () => {
    tryAgain.click()
  })

  // Assert
  expect(lead).toBe('Could not save setup of field-notes-app')
  expect(container.querySelector('section h1')?.textContent).toBe(
    'Saving setup of field-notes-app',
  )
  expect(document.activeElement?.textContent).toBe('Pause')
})

test('a press on the tip link says what a real page would do and leaves the page where it is', async () => {
  // Arrange
  await render(false)
  const link = container.querySelector<HTMLElement>('a')

  // Act
  await act(async () => {
    link?.click()
  })

  // Assert
  expect(container.querySelector('section [role="status"]')?.textContent).toBe(
    'A real page opens the teams page here.',
  )
})
