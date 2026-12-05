// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Deck from './Deck.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

/** How far the box is scrolled, which the cards' places on the screen follow. */
let scrolledPx = 0

/** The distance of each card below the top of the box when the box is not scrolled. */
const START_OFFSETS: Readonly<Record<string, number>> = {
  gather: 12,
  sort: 244,
  swap: 476,
  sow: 708,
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
  scrolledPx = 0
  setReducedMotion(false)
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
  })
  // happy-dom has no layout: a card stands where it would, given the scroll and the place it sticks at
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function boxOfSampleLayout(this: Element) {
      const cardId = this.getAttribute('data-stack-card')
      const stickyTop = Number(this.getAttribute('data-sticky-top') ?? 0)
      const top =
        cardId === null
          ? 0
          : Math.max((START_OFFSETS[cardId] ?? 0) - scrolledPx, stickyTop)
      return {
        left: 0,
        top,
        right: 300,
        bottom: top + 192,
        x: 0,
        y: top,
        width: 300,
        height: 192,
        toJSON: () => ({}),
      }
    },
  )
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/**
 * Draws the specimen and waits until it is on the page, with each card told where it sticks.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawDeck(): Promise<void> {
  await act(async () => {
    root.render(<Deck />)
  })
  // The cards carry their sticking place in their style; the stand-in layout reads it from an attribute
  for (const card of container.querySelectorAll<HTMLElement>(
    '[data-stack-card]',
  )) {
    card.setAttribute('data-sticky-top', card.style.top.replace('px', ''))
  }
}

/**
 * Scrolls the box and lets the page read the cards' places on the next frame.
 *
 * @param pixels - How far the box is scrolled.
 * @returns Nothing.
 */
async function scrollTo(pixels: number): Promise<void> {
  scrolledPx = pixels
  const scroller = container.querySelector('[role="region"]')
  await act(async () => {
    scroller?.dispatchEvent(new Event('scroll', { bubbles: true }))
    vi.advanceTimersByTime(20)
  })
}

/**
 * Reads the status of each card from the page.
 *
 * @returns The words on the cards, in the pile's order.
 */
function statusWords(): (string | null)[] {
  return Array.from(container.querySelectorAll('[data-stack-card]'), (card) =>
    card.getAttribute('data-card-status'),
  )
}

test('the box is a labelled region that the keyboard can reach, with four cards in it', async () => {
  // Arrange
  // Act
  await drawDeck()

  // Assert
  const region = container.querySelector('[role="region"]')
  expect(region?.getAttribute('tabindex')).toBe('0')
  expect(region?.getAttribute('aria-label')).toBe(
    "Cards of a seed-saving club's year, scrollable",
  )
  expect(container.querySelectorAll('[data-stack-card]')).toHaveLength(4)
})

test('each card sticks at its own distance from the top, 40 px lower than the one before it', async () => {
  // Arrange
  // Act
  await drawDeck()

  // Assert
  expect(
    Array.from(
      container.querySelectorAll<HTMLElement>('[data-stack-card]'),
      (card) => card.style.top,
    ),
  ).toEqual(['12px', '52px', '92px', '132px'])
})

test('the page opens with the first card stuck and the readout naming it', async () => {
  // Arrange
  // Act
  await drawDeck()

  // Assert
  expect(statusWords()).toEqual(['stuck', 'arriving', 'arriving', 'arriving'])
  expect(container.querySelector('[data-stack-readout]')?.textContent).toBe(
    'Card 1 of 4 is on top.',
  )
})

test('scrolling the box until the second card reaches its place covers the first, and the readout follows', async () => {
  // Arrange
  await drawDeck()

  // Act
  await scrollTo(200)
  const afterSecond = statusWords()
  const readout = container.querySelector('[data-stack-readout]')?.textContent
  await scrollTo(700)

  // Assert
  expect(afterSecond).toEqual(['covered', 'stuck', 'arriving', 'arriving'])
  expect(readout).toBe('Card 2 of 4 is on top.')
  expect(statusWords()).toEqual(['covered', 'covered', 'covered', 'stuck'])
})

test('Back to the first card scrolls the box to its top, instantly for a reader who asked for reduced motion', async () => {
  // Arrange
  setReducedMotion(true)
  await drawDeck()
  const scroller = container.querySelector('[role="region"]')
  const scrollTop = vi.fn()
  Object.defineProperty(scroller, 'scrollTo', { value: scrollTop })
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Back to the first card',
  )

  // Act
  await act(async () => {
    button?.click()
  })

  // Assert
  expect(scrollTop).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
})

test('Back to the first card scrolls smoothly when motion is welcome', async () => {
  // Arrange
  await drawDeck()
  const scroller = container.querySelector('[role="region"]')
  const scrollTop = vi.fn()
  Object.defineProperty(scroller, 'scrollTo', { value: scrollTop })
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === 'Back to the first card',
  )

  // Act
  await act(async () => {
    button?.click()
  })

  // Assert
  expect(scrollTop).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
})

test('a scroll that crosses no card over its place renders the page no more than once', async () => {
  // Arrange
  await drawDeck()
  await scrollTo(10)
  const before = container.innerHTML

  // Act
  await scrollTo(20)

  // Assert
  expect(container.innerHTML).toBe(before)
})

test('the key names the five states of the pile', async () => {
  // Arrange
  await drawDeck()

  // Act
  const names = Array.from(
    container.querySelectorAll('li > div:last-child > h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Arriving',
    'Stuck',
    'Covered',
    'Keyboard focus',
    'Complete pile',
  ])
})
