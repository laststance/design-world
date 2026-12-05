// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import DemoLoop from './DemoLoop.tsx'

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
    root.render(<DemoLoop />)
  })
}

/**
 * Lets time pass on the fake clock in short steps, drawing the page after each one, since React draws a change only
 * when its act ends and the loop schedules its next step from the draw.
 *
 * @param ms - How long to let pass, in milliseconds.
 */
async function pass(ms: number): Promise<void> {
  // Each short step is its own act, so that every step of the loop is drawn before the next is due
  for (let elapsed = 0; elapsed < ms; elapsed += 5) {
    await act(async () => {
      vi.advanceTimersByTime(5)
    })
  }
}

/**
 * Finds the control that pauses and plays the demo.
 *
 * @returns The control.
 * @throws When the page has none.
 */
function toggle(): HTMLElement {
  const found = Array.from(
    container.querySelectorAll<HTMLElement>('button'),
  ).find((button) => /the demo$/u.test(button.textContent))
  // A page with no such control is a mistake of the test
  if (found === undefined) {
    throw new Error('The page has no control for the demo.')
  }
  return found
}

/**
 * Reads the caption under the demo.
 *
 * @returns The caption's text.
 */
function caption(): string {
  return container.querySelector('figcaption')?.textContent ?? ''
}

test('for a reader who allows motion the demo plays at once and its control offers to pause it', async () => {
  // Arrange
  await render(false)

  // Act
  const words = toggle().textContent

  // Assert
  expect(words).toBe('Pause the demo')
  expect(caption()).toBe(
    'A silent demo of a made-up app. Scene 1 of 3: A request is typed.',
  )
})

test('the request is typed letter by letter, and the picture holds what is typed so far', async () => {
  // Arrange
  await render(false)

  // Act
  await pass(65 * 7 + 10)

  // Assert
  expect(container.textContent).toContain('Add a r')
  expect(container.textContent).not.toContain('Add a re')
})

test('the loop reaches the scene where a change waits for approval, and then starts again', async () => {
  // Arrange
  await render(false)

  // Act
  await pass(65 * 31 + 900 + 800 * 3 + 1400 + 100)
  const atTheChange = caption()
  await pass(1500 + 1800 + 65 + 10)

  // Assert
  expect(atTheChange).toBe(
    'A silent demo of a made-up app. Scene 3 of 3: A change waits for approval.',
  )
  expect(caption()).toBe(
    'A silent demo of a made-up app. Scene 1 of 3: A request is typed.',
  )
})

test('pausing holds the frame, and playing again carries on from it', async () => {
  // Arrange
  await render(false)
  await pass(65 * 3 + 10)

  // Act
  await act(async () => {
    toggle().click()
  })
  const pausedWords = toggle().textContent
  await pass(3000)
  const pausedText = container.textContent
  await act(async () => {
    toggle().click()
  })

  // Assert
  expect(pausedWords).toBe('Play the demo')
  expect(pausedText).toContain('Add')
  expect(pausedText).not.toContain('Add a')
  expect(toggle().textContent).toBe('Pause the demo')
})

test('a reader who asked for less motion is given the last scene standing still, and the control offers to play', async () => {
  // Arrange
  await render(true)

  // Act
  await pass(3000)

  // Assert
  expect(toggle().textContent).toBe('Play the demo')
  expect(caption()).toBe(
    'A silent demo of a made-up app. Scene 3 of 3: A change waits for approval.',
  )
})

test('the manual link keeps the page where it is and says what a real link would do', async () => {
  // Arrange
  await render(false)
  const link = container.querySelector<HTMLAnchorElement>('a')

  // Act
  await act(async () => {
    link?.click()
  })

  // Assert
  expect(container.querySelector('#download-note')?.textContent).toBe(
    'In a real page the file starts downloading again here.',
  )
})

test('the demo picture is hidden from assistive technology and holds nothing a reader could press', async () => {
  // Arrange
  await render(false)

  // Act
  const picture = container.querySelector('figure [aria-hidden="true"]')

  // Assert
  expect(picture?.querySelectorAll('button, a, input')).toHaveLength(0)
})
