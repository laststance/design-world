// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { installChipRowWheel } from './search-chips.ts'

/**
 * Builds the dialog's row of chips in the page with the geometry a browser would give it: happy-dom does no layout, so
 * the numbers a scroll box reports are written onto the element, and its `scrollTo` is a spy.
 *
 * @param geometry - What the row reports: where it has scrolled, how wide it shows and how wide its chips are together.
 * @returns The row, which the page holds until the test ends, and its `scrollTo`.
 */
function rowWith(geometry: {
  scrollLeft: number
  clientWidth: number
  scrollWidth: number
}): { row: HTMLElement; scrollTo: ReturnType<typeof vi.fn> } {
  const row = document.createElement('div')
  row.setAttribute('data-blume-search-filters', '')
  // Each number a scroll box reports is written onto the element
  for (const name of ['scrollLeft', 'clientWidth', 'scrollWidth'] as const) {
    Object.defineProperty(row, name, {
      configurable: true,
      value: geometry[name],
    })
  }
  const scrollTo = vi.fn()
  Object.defineProperty(row, 'scrollTo', {
    configurable: true,
    value: scrollTo,
  })
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })
  return { row, scrollTo }
}

// protects=a mouse with no sideways wheel reaches the chips past the fade of the dialog's row (#537); fails_when=the
// row hears no wheel, or the wheel scrolls the list behind it as well; no_claim=where the row stops, which
// lib/sideways-wheel.test.ts holds
test('a wheel that runs down over the row of chips moves it sideways by as much, and not the list behind it', () => {
  // Arrange
  const { row, scrollTo } = rowWith({
    scrollLeft: 0,
    clientWidth: 351,
    scrollWidth: 1100,
  })
  const uninstall = installChipRowWheel(window)
  onTestFinished(uninstall)
  const wheel = new WheelEvent('wheel', {
    deltaY: 120,
    bubbles: true,
    cancelable: true,
  })

  // Act
  row.dispatchEvent(wheel)

  // Assert
  expect(scrollTo).toHaveBeenCalledWith({ left: 120, behavior: 'instant' })
  expect(wheel.defaultPrevented).toBe(true)
})

// protects=a reader is never held by the row (#537); fails_when=a wheel at the row's end is kept from the dialog;
// no_claim=the browser's own scroll of the list
test('a wheel that runs down over a row of chips at its end is left to the dialog', () => {
  // Arrange
  const { row, scrollTo } = rowWith({
    scrollLeft: 749,
    clientWidth: 351,
    scrollWidth: 1100,
  })
  const uninstall = installChipRowWheel(window)
  onTestFinished(uninstall)
  const wheel = new WheelEvent('wheel', {
    deltaY: 120,
    bubbles: true,
    cancelable: true,
  })

  // Act
  row.dispatchEvent(wheel)

  // Assert
  expect(scrollTo).not.toHaveBeenCalled()
  expect(wheel.defaultPrevented).toBe(false)
})

// protects=the row that the router brings in with a new page hears the wheel too, once; fails_when=the listener is
// added only to the first page's row, or twice to a row that stays; no_claim=Astro's router itself
test('a row of chips that a new page brings in hears the wheel, and a row that stays hears it once', () => {
  // Arrange
  const uninstall = installChipRowWheel(window)
  onTestFinished(uninstall)
  const { row, scrollTo } = rowWith({
    scrollLeft: 0,
    clientWidth: 351,
    scrollWidth: 1100,
  })

  // Act
  document.dispatchEvent(new Event('astro:page-load'))
  document.dispatchEvent(new Event('astro:page-load'))
  row.dispatchEvent(
    new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true }),
  )

  // Assert
  expect(scrollTo.mock.calls).toEqual([[{ left: 40, behavior: 'instant' }]])
})
