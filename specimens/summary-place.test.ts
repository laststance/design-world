// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'

import { holdInPlace, keepPressedSummariesInPlace } from './summary-place.ts'

/**
 * Puts an exclusive accordion of two sections on the page, the first open, and gives the second summary a place that
 * the fold above changes once the press has opened it.
 *
 * @param placesAfterPress - Where the second summary stands on each frame after the press.
 * @returns The block, the second summary and the scroll the page was asked for.
 */
function accordionOfTwo(placesAfterPress: readonly number[]): {
  block: HTMLElement
  second: HTMLElement
  scrolls: number[]
} {
  const block = document.createElement('div')
  block.innerHTML =
    '<details name="steps" open><summary>About you</summary><p>Name</p></details>' +
    '<details name="steps"><summary>Your project</summary><p>Title</p></details>'
  document.body.replaceChildren(block)
  const second = block.querySelectorAll('summary')[1]
  // A page without the second summary is a mistake the test must show
  if (!(second instanceof HTMLElement)) {
    throw new Error('The accordion has no second summary.')
  }
  // Where the fold puts the summary in the page on each read, before the page's scroll moves it
  const places = [300, ...placesAfterPress]
  const scrolls: number[] = []
  vi.spyOn(second, 'getBoundingClientRect').mockImplementation(() => {
    const place =
      places.length > 1 ? (places.shift() ?? 300) : (places[0] ?? 300)
    const scrolled = scrolls.reduce((sum, scroll) => sum + scroll, 0)
    return new DOMRect(0, place - scrolled, 200, 44)
  })
  const scroller = document.scrollingElement ?? document.body
  vi.spyOn(scroller, 'scrollBy').mockImplementation((options: unknown) => {
    const top =
      typeof options === 'object' && options !== null && 'top' in options
        ? Number(options.top)
        : 0
    scrolls.push(top)
  })
  return { block, second, scrolls }
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('opening a section below an open one scrolls the page back by what the fold above takes away', () => {
  // Arrange
  vi.useFakeTimers()
  const { block, second, scrolls } = accordionOfTwo([217, 134, 134])
  keepPressedSummariesInPlace(block)

  // Act
  second.click()
  vi.advanceTimersByTime(500)

  // Assert
  // The summary moved 83px and then 166px up as the section above folded: the page follows it back each frame
  expect(scrolls).toEqual([-83, -83])
})

test('opening the first section of the group moves nothing above it, so the page is left alone', () => {
  // Arrange
  vi.useFakeTimers()
  const { block, scrolls } = accordionOfTwo([300])
  const first = block.querySelector('details')
  first?.removeAttribute('open')
  block.querySelectorAll('details')[1]?.setAttribute('open', '')
  keepPressedSummariesInPlace(block)

  // Act
  block.querySelector('summary')?.click()
  vi.advanceTimersByTime(500)

  // Assert
  expect(scrolls).toEqual([])
})

test('the reader’s own wheel ends the hold, so the page never scrolls against them', () => {
  // Arrange
  vi.useFakeTimers()
  const { block, second, scrolls } = accordionOfTwo([217, 134, 134])
  keepPressedSummariesInPlace(block)

  // Act
  second.click()
  window.dispatchEvent(new Event('wheel'))
  vi.advanceTimersByTime(500)

  // Assert
  expect(scrolls).toEqual([])
})

test('a header button that a folding panel above lifts is held under the pointer by its own press, and a hold its signal ends scrolls nothing more', () => {
  // Arrange
  vi.useFakeTimers()
  const { second: held, scrolls: heldScrolls } = accordionOfTwo([212, 212])
  holdInPlace(held)
  vi.advanceTimersByTime(500)
  const { second: ended, scrolls: endedScrolls } = accordionOfTwo([212, 212])
  const unmount = new AbortController()
  unmount.abort()

  // Act
  holdInPlace(ended, unmount.signal)
  vi.advanceTimersByTime(500)

  // Assert
  expect(heldScrolls).toEqual([-88])
  expect(endedScrolls).toEqual([])
})

test('a press that closes an open section keeps the block as tall as it was, so that a page at its end does not pull the window up, and a press that opens one leaves the height alone', () => {
  // Arrange
  const { block } = accordionOfTwo([300])
  vi.spyOn(block, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 400, 612),
  )
  keepPressedSummariesInPlace(block)
  const [openSummary, closedSummary] = block.querySelectorAll('summary')
  closedSummary?.parentElement?.removeAttribute('name')
  closedSummary?.click()
  const afterOpening = block.style.minHeight

  // Act
  openSummary?.click()

  // Assert
  expect(afterOpening).toBe('')
  expect(block.style.minHeight).toBe('612px')
})
