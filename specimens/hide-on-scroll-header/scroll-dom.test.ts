// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'

import { scrollerBy, scrollerTo } from './scroll-dom.ts'

/**
 * Builds an element that records the calls that scroll it.
 *
 * @returns The element and its two spies.
 */
function recordingScroller(): {
  scroller: HTMLElement
  scrollTo: ReturnType<typeof vi.fn>
  scrollBy: ReturnType<typeof vi.fn>
} {
  const scroller = document.createElement('div')
  const scrollTo = vi.fn()
  const scrollBy = vi.fn()
  scroller.scrollTo = scrollTo
  scroller.scrollBy = scrollBy
  return { scroller, scrollTo, scrollBy }
}

test('scrolling to the top glides there when motion is allowed', () => {
  // Arrange
  const { scroller, scrollTo } = recordingScroller()

  // Act
  scrollerTo(scroller, 0, false)

  // Assert
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
})

test('scrolling to the top jumps there when less motion is asked for', () => {
  // Arrange
  const { scroller, scrollTo } = recordingScroller()

  // Act
  scrollerTo(scroller, 0, true)

  // Assert
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
})

test('scrolling by a distance glides when motion is allowed and jumps when less is asked for', () => {
  // Arrange
  const { scroller, scrollBy } = recordingScroller()

  // Act
  scrollerBy(scroller, 240, false)
  scrollerBy(scroller, -120, true)

  // Assert
  expect(scrollBy).toHaveBeenNthCalledWith(1, { top: 240, behavior: 'smooth' })
  expect(scrollBy).toHaveBeenNthCalledWith(2, { top: -120, behavior: 'auto' })
})

test('scrolling a page that is not on the screen yet does nothing and does not fail', () => {
  // Arrange
  const scrollerBeforeItIsOnThePage = null

  // Act
  const scrollWithoutPage = (): void => {
    scrollerTo(scrollerBeforeItIsOnThePage, 0, false)
    scrollerBy(scrollerBeforeItIsOnThePage, 10, false)
  }

  // Assert
  expect(scrollWithoutPage).not.toThrow()
})
