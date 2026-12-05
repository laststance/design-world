// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Article from './Article.tsx'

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
  setReducedMotion(false)
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawArticle(): Promise<void> {
  await act(async () => {
    root.render(<Article />)
  })
}

/**
 * Finds the scroll box.
 *
 * @returns The box.
 * @throws When the page has none.
 */
function scrollBox(): HTMLElement {
  const box = container.querySelector<HTMLElement>('[role="region"]')
  // A page with no box is a mistake of the test
  if (box === null) {
    throw new Error('The page has no scroll box.')
  }
  return box
}

/**
 * Scrolls the box to a place, as the browser reports it to the page, in a box 448 px high.
 *
 * @param pixels - How far the box is scrolled.
 * @returns Nothing.
 */
async function scrollBoxTo(pixels: number): Promise<void> {
  const box = scrollBox()
  Object.defineProperty(box, 'clientHeight', {
    configurable: true,
    value: 448,
  })
  Object.defineProperty(box, 'scrollTop', {
    configurable: true,
    value: pixels,
  })
  await act(async () => {
    box.dispatchEvent(new Event('scroll', { bubbles: true }))
  })
}

/**
 * Finds the Back to top button.
 *
 * @returns The button, or `null` while it is not on the page.
 */
function backToTopButton(): HTMLElement | null {
  return container.querySelector('[data-back-to-top-button]')
}

test('the box is a labelled region the keyboard reaches, and the button is not on the page at the top of the article', async () => {
  // Arrange
  // Act
  await drawArticle()

  // Assert
  expect(scrollBox().getAttribute('tabindex')).toBe('0')
  expect(scrollBox().getAttribute('aria-label')).toBe('Article, scrollable')
  expect(backToTopButton()).toBeNull()
})

test('the button is not on the page before one screen of scrolling, so Tab has nothing hidden to land on', async () => {
  // Arrange
  await drawArticle()

  // Act
  await scrollBoxTo(300)

  // Assert
  expect(backToTopButton()).toBeNull()
  expect(
    container
      .querySelector('[data-back-to-top]')
      ?.getAttribute('data-back-to-top'),
  ).toBe('hidden')
})

test('after one screen of scrolling the button appears with the name Back to top, and goes again when the box is back near its top', async () => {
  // Arrange
  await drawArticle()

  // Act
  await scrollBoxTo(500)
  const shown = backToTopButton()
  await scrollBoxTo(0)

  // Assert
  expect(shown?.getAttribute('aria-label')).toBe('Back to top')
  expect(backToTopButton()).toBeNull()
})

test('pressing the button moves focus to the title and scrolls the box to its start with a smooth scroll', async () => {
  // Arrange
  await drawArticle()
  await scrollBoxTo(900)
  const scrollTo = vi.fn()
  Object.defineProperty(scrollBox(), 'scrollTo', { value: scrollTo })

  // Act
  await act(async () => {
    backToTopButton()?.click()
  })

  // Assert
  expect(document.activeElement?.tagName).toBe('H2')
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
})

test('for a reader who asked for reduced motion the jump to the top is instant', async () => {
  // Arrange
  setReducedMotion(true)
  await drawArticle()
  await scrollBoxTo(900)
  const scrollTo = vi.fn()
  Object.defineProperty(scrollBox(), 'scrollTo', { value: scrollTo })

  // Act
  await act(async () => {
    backToTopButton()?.click()
  })

  // Assert
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
})

test('the key names the six states of the button', async () => {
  // Arrange
  await drawArticle()

  // Act
  const names = Array.from(
    container.querySelectorAll('li > div:last-child > h3'),
    (heading) => heading.textContent,
  )

  // Assert
  expect(names).toEqual([
    'Hidden',
    'Shown',
    'Hover',
    'Focus',
    'Press',
    'After a press',
  ])
})
