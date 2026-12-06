// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import GlyphStatus from './GlyphStatus.tsx'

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
    root.render(<GlyphStatus />)
  })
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
 * Reads the live status block: its label and its counters, as the page says them.
 *
 * @returns The label and the counters' text.
 */
function liveLine(): { label: string; counters: string } {
  const label = container.querySelector('[role="status"]')
  return {
    label: label?.textContent ?? '',
    counters: label?.nextElementSibling?.textContent ?? '',
  }
}

test('the block arrives at 13 seconds and 736 tokens, with the label naming the work and the tip under it', async () => {
  // Arrange
  await render(false)

  // Act
  const line = liveLine()

  // Assert
  expect(line.label).toBe('Indexing notes…')
  expect(line.counters).toBe('(13s ·736 tokens)')
  expect(container.textContent).toContain(
    'Tip: Use --watch to keep the index fresh',
  )
})

test('every second the timer ticks up by one and the token count climbs', async () => {
  // Arrange
  await render(false)

  // Act
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })
  const afterOne = liveLine().counters
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })
  const afterTwo = liveLine().counters

  // Assert
  expect(afterOne).toBe('(14s ·794 tokens)')
  expect(afterTwo).toBe('(15s ·851 tokens)')
})

test('a reader who asked for less motion gets the counters standing still until Play, and the label still names the work', async () => {
  // Arrange
  await render(true)

  // Act
  await act(async () => {
    vi.advanceTimersByTime(3000)
  })
  const standing = liveLine()
  await act(async () => {
    control('Play').click()
  })
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Assert
  expect(standing).toEqual({
    label: 'Indexing notes…',
    counters: '(13s ·736 tokens)',
  })
  expect(liveLine().counters).toBe('(14s ·794 tokens)')
})

test('Pause says so in the label and holds the counters, and Resume goes on from them', async () => {
  // Arrange
  await render(false)
  await act(async () => {
    control('Pause').click()
  })

  // Act
  await act(async () => {
    vi.advanceTimersByTime(3000)
  })
  const held = liveLine()
  await act(async () => {
    control('Resume').click()
  })

  // Assert
  expect(held).toEqual({
    label: 'Indexing notes, paused',
    counters: '(13s ·736 tokens)',
  })
  expect(liveLine().label).toBe('Indexing notes…')
})

test('Stop ends the job with its figures and dims Stop, and Run again starts from nothing', async () => {
  // Arrange
  await render(false)
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })

  // Act
  await act(async () => {
    control('Stop').click()
  })
  const done = liveLine()
  const stopIsDimmed = control('Stop').getAttribute('aria-disabled')
  await act(async () => {
    control('Run again').click()
  })

  // Assert
  expect(done).toEqual({
    label: 'Indexed notes',
    counters: '(15s ·851 tokens)',
  })
  expect(stopIsDimmed).toBe('true')
  expect(liveLine().counters).toBe('(0s ·0 tokens)')
})
