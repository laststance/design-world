// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { installChipRow } from './search-chips.ts'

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
  const uninstall = installChipRow(window)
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
  const uninstall = installChipRow(window)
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
  const uninstall = installChipRow(window)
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

// protects=the Tab key brings a chip whole into view, its ring clear of the fade (pr564-wd-101: Chromium and WebKit left
// a chip that showed 32px where it was, under the end fade); fails_when=the row is not moved, or moved so that the chip
// or its ring still stands under the fade; no_claim=the browser's own scroll on focus
test('a chip that the Tab key reaches under the end fade is brought into view with its ring clear of the fade', () => {
  // Arrange
  const row = document.createElement('div')
  row.setAttribute('data-blume-search-filters', '')
  // The fade's 32px and the 4px the chip's ring reaches past it
  row.style.scrollPaddingInlineStart = '36px'
  let scrollLeft = 0
  Object.defineProperty(row, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  Object.defineProperty(row, 'clientWidth', { value: 351 })
  Object.defineProperty(row, 'scrollWidth', { value: 1100 })
  Object.defineProperty(row, 'clientLeft', { value: 0 })
  row.getBoundingClientRect = () => new DOMRect(400, 600, 351, 57)
  const chip = document.createElement('button')
  chip.textContent = 'Accessibility 3'
  // The chip begins 315px into the row and ends 84px past its edge
  chip.getBoundingClientRect = () => new DOMRect(715, 608, 120, 40)
  row.append(chip)
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })
  onTestFinished(installChipRow(window))

  // Act
  chip.focus()

  // Assert
  // The chip must end 36px before the row's edge, at 751 - 36 = 715, and ends at 835: the row moves by 120px
  expect(scrollLeft).toBe(120)
})

// protects=Shift+Tab brings a chip at the row's start whole into view (pr564-wd-101: Patterns 2 stood 46px past the
// start); fails_when=the row is not moved back clear of the start fade; no_claim=the end, which the test above reads
test('a chip that Shift+Tab reaches under the start fade is brought back into view with its ring clear of the fade', () => {
  // Arrange
  const row = document.createElement('div')
  row.setAttribute('data-blume-search-filters', '')
  // The fade's 32px and the 4px the chip's ring reaches past it
  row.style.scrollPaddingInlineStart = '36px'
  let scrollLeft = 616
  Object.defineProperty(row, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  Object.defineProperty(row, 'clientWidth', { value: 351 })
  Object.defineProperty(row, 'scrollWidth', { value: 1100 })
  Object.defineProperty(row, 'clientLeft', { value: 0 })
  row.getBoundingClientRect = () => new DOMRect(400, 600, 351, 57)
  const chip = document.createElement('button')
  chip.textContent = 'Patterns 2'
  // The chip begins 46px before the row's start
  chip.getBoundingClientRect = () => new DOMRect(354, 608, 100, 40)
  row.append(chip)
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })
  onTestFinished(installChipRow(window))

  // Act
  chip.focus()

  // Assert
  // The chip must begin 36px after the row's start, at 400 + 36 = 436, and begins at 354: the row moves back by 82px
  expect(scrollLeft).toBe(534)
})

// protects=a mouse's press on a chip half under the end fade still toggles it: Chromium focuses a button on the press,
// and a row that moved before the release sent the click to the row; fails_when=the row moves for a focus that no
// keyboard gave (no :focus-visible); no_claim=the keyboard's chips, which the tests above read
test('a chip that a mouse presses under the end fade stays under the pointer: the row moves for the keyboard alone', () => {
  // Arrange
  const row = document.createElement('div')
  row.setAttribute('data-blume-search-filters', '')
  row.style.scrollPaddingInlineStart = '36px'
  let scrollLeft = 0
  Object.defineProperty(row, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  Object.defineProperty(row, 'clientWidth', { value: 351 })
  Object.defineProperty(row, 'scrollWidth', { value: 1100 })
  Object.defineProperty(row, 'clientLeft', { value: 0 })
  row.getBoundingClientRect = () => new DOMRect(400, 600, 351, 57)
  const chip = document.createElement('button')
  chip.textContent = 'Accessibility 3'
  chip.getBoundingClientRect = () => new DOMRect(715, 608, 120, 40)
  row.append(chip)
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })
  onTestFinished(installChipRow(window))

  // Act
  // The focus a press gives a button: the event, with no keyboard behind it, so no :focus-visible
  chip.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

  // Assert
  expect(scrollLeft).toBe(0)
})

// protects=Firefox puts no nameless stop between the results and the first chip (pr564-wd-106); fails_when=the row is
// left in the Tab order; no_claim=Firefox's own rule for boxes that scroll, which tests/site/search-dialog.spec.ts reads
test('the row of chips is no Tab stop of its own, so that the Tab key goes from the results to the first chip', () => {
  // Arrange
  const row = document.createElement('div')
  row.setAttribute('data-blume-search-filters', '')
  document.body.append(row)
  onTestFinished(() => {
    row.remove()
  })

  // Act
  onTestFinished(installChipRow(window))

  // Assert
  expect(row.getAttribute('tabindex')).toBe('-1')
})
