// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Takeover from './Takeover.tsx'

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
    root.render(<Takeover />)
  })
}

/**
 * Lets time pass on the fake clock in short steps, drawing the page after each one.
 *
 * @param ms - How long to let pass, in milliseconds.
 */
async function pass(ms: number): Promise<void> {
  // Each short step is its own act, so that every step of the job is drawn before the next is due
  for (let elapsed = 0; elapsed < ms; elapsed += 50) {
    await act(async () => {
      vi.advanceTimersByTime(50)
    })
  }
}

/**
 * Finds a control of the page by its words, the first one when the bar and the controls both have it.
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
 * Reads what the live window says: the bar's sentence and the strip's label.
 *
 * @returns The two texts.
 */
function cues(): { banner: string; chip: string } {
  const windowElement = container.querySelector('section')
  return {
    banner: windowElement?.querySelector('p')?.textContent ?? '',
    chip: windowElement?.querySelector('[role="status"]')?.textContent ?? '',
  }
}

test('the window arrives with the assistant in charge: the bar, the frame and the strip name the first step', async () => {
  // Arrange
  await render(false)

  // Act
  const words = cues()

  // Assert
  expect(words).toEqual({
    banner: 'Tarnquoll is working in this window.',
    chip: 'Opening the rename dialog',
  })
  expect(container.querySelector('section')?.getAttribute('data-tone')).toBe(
    'agent',
  )
})

test('as the job runs the strip names each step in turn and the new name is typed into the dialog', async () => {
  // Arrange
  await render(false)

  // Act
  await pass(1100)
  const typing = cues().chip
  const typed = container.querySelector('section')?.textContent ?? ''
  await pass(2800)

  // Assert
  expect(typing).toBe('Entering the new name')
  expect(typed).toContain('Rename note')
  expect(cues().chip).toBe('Saving the new name')
})

test('a reader who asked for less motion gets the job standing before its first step, ready to start, until they press Play, which runs it from that step', async () => {
  // Arrange
  await render(true)

  // Act
  await pass(3000)
  const standing = container.querySelector('section')?.textContent ?? ''
  await act(async () => {
    control('Play').click()
  })
  await pass(1000)

  // Assert
  expect(standing).toContain('Ready to start')
  expect(standing).not.toContain('Rename note')
  expect(container.querySelector('section')?.textContent).toContain('Spri')
  expect(container.querySelector('section')?.textContent).not.toContain(
    'Spring',
  )
})

test('Take control, or a press on the page, stops the assistant where it is and the bar says who is in charge', async () => {
  // Arrange
  await render(false)
  await pass(500)

  // Act
  await act(async () => {
    control('Take control').click()
  })
  const afterButton = cues()
  await act(async () => {
    control('Start again').click()
  })
  await act(async () => {
    container
      .querySelector('[role="presentation"]')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  })

  // Assert
  expect(afterButton).toEqual({
    banner: 'You are in control. Tarnquoll waits for you.',
    chip: 'You are in control',
  })
  expect(cues().chip).toBe('You are in control')
})

test('Cancel in the bar stops the assistant for good and is dimmed afterwards, still reachable by the keyboard', async () => {
  // Arrange
  await render(false)

  // Act
  await act(async () => {
    control('Cancel').click()
  })

  // Assert
  expect(cues().chip).toBe('Stopped')
  expect(control('Cancel').getAttribute('aria-disabled')).toBe('true')
  expect(control('Take control').getAttribute('aria-disabled')).toBe('true')
})

test('Pause names the step in the strip and keeps the take-over on offer, and Resume goes on', async () => {
  // Arrange
  await render(false)
  await pass(1000)

  // Act
  await act(async () => {
    control('Pause').click()
  })
  const held = cues().chip
  await act(async () => {
    control('Resume').click()
  })

  // Assert
  expect(held).toBe('Paused: Entering the new name')
  expect(cues().chip).toBe('Entering the new name')
})

test('at the end of the job the page is handed back: the bar says the assistant finished', async () => {
  // Arrange
  await render(false)

  // Act
  await pass(6500)

  // Assert
  expect(cues()).toEqual({
    banner: 'Tarnquoll finished. You are in control.',
    chip: 'Finished',
  })
})
