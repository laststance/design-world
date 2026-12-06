// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import CornerAcceptReject from './CornerAcceptReject.tsx'
import { NOTICE_MOVE_MS } from './use-notice-presence.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/**
 * Makes the page answer the media query of reduced motion.
 *
 * @param isReduced - Whether the person asked their system for less motion.
 */
function answerReducedMotion(isReduced: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isReduced && query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

beforeEach(() => {
  vi.useFakeTimers()
  window.sessionStorage.clear()
  answerReducedMotion(false)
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
 * Draws the corner card, open or closed.
 *
 * @param initialState - The state the specimen starts in.
 */
async function draw(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<CornerAcceptReject initialState={initialState} />)
  })
}

/**
 * Presses the button that has the words as a keyboard reader does: the button holds the focus, then Enter clicks it.
 *
 * @param words - The button's accessible name.
 * @throws When the page has no such button.
 */
async function pressByKeyboard(words: string): Promise<void> {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.textContent.trim() === words ||
      candidate.getAttribute('aria-label') === words,
  )
  // A button the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${words}.`)
  }
  await act(async () => {
    button.focus()
    button.click()
  })
}

/**
 * Lets the clock run.
 *
 * @param milliseconds - How long.
 */
async function wait(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

/**
 * Names what holds the focus, by its tag and its words.
 *
 * @returns `body` for the page's body, else the tag and the words of the control.
 */
function whoHasTheFocus(): string {
  const holder = document.activeElement
  // A page whose focus fell to the body has no control that holds it
  if (holder === null || holder === document.body) {
    return 'body'
  }
  return `${holder.tagName.toLowerCase()}: ${holder.textContent.trim()}`
}

test('a keyboard reader who answers the notice has the focus on Cookie settings at once, and still after the notice has faded out', async () => {
  // Arrange
  await draw('open')

  // Act
  await pressByKeyboard('Reject')
  const inTheSameDraw = whoHasTheFocus()
  await wait(NOTICE_MOVE_MS + 1)
  const afterTheFade = whoHasTheFocus()

  // Assert
  expect(inTheSameDraw).toBe('button: Cookie settings')
  expect(afterTheFade).toBe('button: Cookie settings')
})

test('a reader who asked for less motion has the focus on Cookie settings, though the notice is taken out in the draw of the answer', async () => {
  // Arrange
  answerReducedMotion(true)
  await draw('open')

  // Act
  await pressByKeyboard('Accept')

  // Assert
  expect(whoHasTheFocus()).toBe('button: Cookie settings')
})

test('the close icon, an answer too, hands the focus to Cookie settings', async () => {
  // Arrange
  await draw('open')

  // Act
  await pressByKeyboard('Close and refuse optional cookies')

  // Assert
  expect(whoHasTheFocus()).toBe('button: Cookie settings')
})

test('Cookie settings brings the notice back with the focus on its first control, the one the stage focuses on arrival', async () => {
  // Arrange
  await draw('closed')

  // Act
  await pressByKeyboard('Cookie settings')

  // Assert
  expect(whoHasTheFocus()).toBe('button: Accept')
})

test('a notice that arrives open leaves the focus where it was: the first draw moves nothing', async () => {
  // Arrange
  const arrivalState = 'open'

  // Act
  await draw(arrivalState)

  // Assert
  expect(whoHasTheFocus()).toBe('body')
})
