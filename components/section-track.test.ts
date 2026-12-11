// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installSectionTracks,
  scrollLeftToRevealPill,
  sidesWithMore,
} from './section-track.ts'

test('says only the end holds more pills for a row that has not scrolled', () => {
  // Arrange
  const nothingScrolled = 0

  // Act
  const sides = sidesWithMore(nothingScrolled, 340, 414)

  // Assert
  expect(sides).toEqual({ before: false, after: true })
})

test('says only the start holds more pills for a row scrolled to its end', () => {
  // Arrange
  const scrolledToTheEnd = 74

  // Act
  const sides = sidesWithMore(scrolledToTheEnd, 340, 414)

  // Assert
  expect(sides).toEqual({ before: true, after: false })
})

test('says both sides hold more pills for a row scrolled to the middle, and neither for a row that fits', () => {
  // Arrange
  const scrolledToTheMiddle = 40

  // Act
  const inTheMiddle = sidesWithMore(scrolledToTheMiddle, 340, 500)
  const fits = sidesWithMore(0, 340, 340)

  // Assert
  expect(inTheMiddle).toEqual({ before: true, after: true })
  expect(fits).toEqual({ before: false, after: false })
})

test('counts a fractional position that stops a pixel short of the end as the end', () => {
  // Arrange
  const lastReachablePosition = 73.4

  // Act
  const sides = sidesWithMore(lastReachablePosition, 340, 414)

  // Assert
  expect(sides.after).toBe(false)
})

test('scrolls a focused pill forward so it clears the end edge fade, clamped to the track’s maximum scroll', () => {
  // Arrange
  const track = {
    left: 24,
    right: 364,
    scrollLeft: 0,
    clientWidth: 340,
    scrollWidth: 500,
  }
  const pillUnderEndFade = { left: 290, right: 360 }
  const lastPillPastEnd = { left: 430, right: 520 }

  // Act
  const revealed = scrollLeftToRevealPill(track, pillUnderEndFade, 56)
  const clamped = scrollLeftToRevealPill(track, lastPillPastEnd, 56)

  // Assert
  // End fade starts at 364 - 56 = 308: 360 needs 52px; maxScroll is 160
  expect(revealed).toBe(52)
  expect(clamped).toBe(160)
})

test('scrolls a focused pill back so it clears the start edge fade, and leaves a pill in the clear middle band alone', () => {
  // Arrange
  const track = {
    left: 24,
    right: 364,
    scrollLeft: 80,
    clientWidth: 340,
    scrollWidth: 500,
  }
  const pillUnderStartFade = { left: 50, right: 120 }
  const pillInClearBand = { left: 100, right: 200 }

  // Act
  const revealed = scrollLeftToRevealPill(track, pillUnderStartFade, 56)
  const unchanged = scrollLeftToRevealPill(track, pillInClearBand, 56)

  // Assert
  // Start fade ends at 24 + 56 = 80: 50 needs 30px back (80 - 30 = 50)
  expect(revealed).toBe(50)
  expect(unchanged).toBe(80)
})

// protects=a pill whose edge lies between two pixels still ends clear of the fade in WebKit, which keeps a scroll position
// to whole pixels (the search dialog's chips stood 0.8px inside the fade); fails_when=the position is a fraction that a
// browser rounds back under the fade; no_claim=the browser's own rounding
test('scrolls by whole pixels past the fade when a focused pill’s edge lies between two pixels, forward and back', () => {
  // Arrange
  const track = {
    left: 24,
    right: 364,
    scrollLeft: 80,
    clientWidth: 340,
    scrollWidth: 500,
  }
  const pillPastTheEndFade = { left: 290, right: 340.8 }
  const pillUnderTheStartFade = { left: 50.4, right: 120 }

  // Act
  const forward = scrollLeftToRevealPill(track, pillPastTheEndFade, 32)
  const back = scrollLeftToRevealPill(track, pillUnderTheStartFade, 32)

  // Assert
  // The end fade starts at 364 - 32 = 332, 8.8px before the pill's end: 88.8 becomes 89
  expect(forward).toBe(89)
  // The start fade ends at 24 + 32 = 56, 5.6px after the pill's start: 74.4 becomes 74
  expect(back).toBe(74)
})

test('scrolls a section track when focus lands on a pill tucked under the end fade, and no more once it is removed', () => {
  // Arrange
  const track = document.createElement('ul')
  track.className = 'section-track'
  let scrollLeft = 0
  Object.defineProperty(track, 'scrollLeft', {
    configurable: true,
    get: () => scrollLeft,
    set: (value: number) => {
      scrollLeft = value
    },
  })
  Object.defineProperty(track, 'clientWidth', { value: 340 })
  Object.defineProperty(track, 'scrollWidth', { value: 500 })
  Object.defineProperty(track, 'clientLeft', { value: 1 })
  track.getBoundingClientRect = () => new DOMRect(23, 100, 342, 54)
  const item = document.createElement('li')
  const pill = document.createElement('a')
  pill.href = '#read'
  pill.textContent = 'Read'
  pill.getBoundingClientRect = () => new DOMRect(290, 106, 70, 40)
  item.append(pill)
  track.append(item)
  document.body.append(track)
  onTestFinished(() => {
    track.remove()
  })
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // Act
  pill.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  const afterTheFocus = scrollLeft
  stop()
  scrollLeft = 0
  pill.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

  // Assert
  // The end fade is 64px: it starts at 364 - 64 = 300, so the pill's end at 360 needs 60px
  expect([afterTheFocus, scrollLeft]).toEqual([60, 0])
})

test('takes every section track out of the Tab order, the page’s own and one the router brings in later, so that Firefox stops on the first pill and never on the list', () => {
  // Arrange
  const trackOnArrival = document.createElement('ul')
  trackOnArrival.className = 'section-track'
  trackOnArrival.innerHTML =
    '<li><a class="pill" href="#overview">Overview</a></li>'
  document.body.append(trackOnArrival)
  const trackOfTheNextPage = document.createElement('ol')
  trackOfTheNextPage.className = 'section-track'
  trackOfTheNextPage.innerHTML =
    '<li><a class="pill" href="#read">Read</a></li>'
  onTestFinished(() => {
    trackOnArrival.remove()
    trackOfTheNextPage.remove()
  })
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // Act
  const onArrival = trackOnArrival.getAttribute('tabindex')
  document.body.append(trackOfTheNextPage)
  document.dispatchEvent(new Event('astro:page-load'))

  // Assert
  expect([onArrival, trackOfTheNextPage.getAttribute('tabindex')]).toEqual([
    '-1',
    '-1',
  ])
})
