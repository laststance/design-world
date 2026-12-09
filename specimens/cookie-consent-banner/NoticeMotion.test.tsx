// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { DOCKED_CLASS } from './class-names.ts'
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
 * Presses the button that has the words, as a mouse does: one click.
 *
 * @param words - The button's accessible name.
 * @throws When the page has no such button.
 */
async function press(words: string): Promise<void> {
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
 * Finds the slot that holds the first layer.
 *
 * @returns The slot, or `null` once the first layer is gone from the page.
 */
function noticeSlot(): HTMLElement | null {
  return container.querySelector('.group\\/notice')
}

test('a notice that is answered stays in the page, out of its place and out of reach, for as long as it takes to fade, and is then taken away', async () => {
  // Arrange
  await draw('open')

  // Act
  await press('Reject')
  const justAfterAnswering = {
    isMounted: noticeSlot() !== null,
    isClosed: noticeSlot()?.hasAttribute('data-closed'),
    isInert: noticeSlot()?.hasAttribute('inert'),
  }
  await wait(NOTICE_MOVE_MS - 1)
  const justBeforeTheEnd = noticeSlot() !== null
  await wait(2)

  // Assert
  expect(justAfterAnswering).toEqual({
    isMounted: true,
    isClosed: true,
    isInert: true,
  })
  expect(justBeforeTheEnd).toBe(true)
  expect(noticeSlot()).toBeNull()
})

test('a notice that Cookie settings brings back comes in from out of its place, one frame later than it is drawn', async () => {
  // Arrange
  await draw('closed')

  // Act
  await press('Cookie settings')
  const onArrival = noticeSlot()?.hasAttribute('data-closed')
  await wait(40)
  const afterAFrame = noticeSlot()?.hasAttribute('data-closed')

  // Assert
  expect(onArrival).toBe(true)
  expect(afterAFrame).toBe(false)
})

test('a specimen that arrives with its notice open draws it in its place at once, with no entrance', async () => {
  // Arrange
  const arrivalState = 'open'

  // Act
  await draw(arrivalState)

  // Assert
  expect(noticeSlot()).not.toBeNull()
  expect(noticeSlot()?.hasAttribute('data-closed')).toBe(false)
  expect(noticeSlot()?.hasAttribute('inert')).toBe(false)
})

test('a notice that Cookie settings brings back while it is still going out is the same node, back in its place', async () => {
  // Arrange
  await draw('open')
  await press('Reject')
  const nodeWhileLeaving = noticeSlot()
  await wait(NOTICE_MOVE_MS / 2)

  // Act
  await press('Cookie settings')
  await wait(40)

  // Assert
  expect(noticeSlot()).toBe(nodeWhileLeaving)
  expect(noticeSlot()?.hasAttribute('data-closed')).toBe(false)
  expect(noticeSlot()?.hasAttribute('inert')).toBe(false)
})

test('a reader who asked for less motion has the notice taken away in the same draw as the answer', async () => {
  // Arrange
  answerReducedMotion(true)
  await draw('open')

  // Act
  await press('Reject')

  // Assert
  expect(noticeSlot()).toBeNull()
})

test('the docked notice fades and rises in 200 ms, the time the hook keeps it in the page', () => {
  // Arrange
  const classes = DOCKED_CLASS.split(' ')

  // Act
  const duration = NOTICE_MOVE_MS

  // Assert
  expect(duration).toBe(200)
  expect(classes).toContain('motion-safe:duration-200')
  expect(classes).toContain('motion-safe:transition-[opacity,translate]')
  expect(classes).toContain('group-data-closed/notice:opacity-0')
  expect(classes).toContain('group-data-closed/notice:translate-y-2')
})

test('the docked notice enters and leaves on ease-out, the curve of the fade of the banner strip, never the default ease-in-out', () => {
  // Arrange
  const classes = DOCKED_CLASS.split(' ')

  // Act
  const curves = classes.filter((name) => name.includes('ease'))

  // Assert
  expect(curves).toEqual(['motion-safe:ease-out'])
})
