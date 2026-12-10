// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installSectionTracks,
  markSectionTrack,
  scrollLeftToRevealPill,
  sidesWithMore,
} from './section-track.ts'

/**
 * Builds a section track in the page with the geometry a browser would give it: happy-dom does no layout, so the
 * numbers a scroll box reports are written onto the element.
 *
 * @param geometry - What the box reports: where it has scrolled, how wide it shows and how wide its pills are together.
 * @returns The track, which the page holds until the test ends.
 */
function trackWith(geometry: {
  scrollLeft: number
  clientWidth: number
  scrollWidth: number
}): HTMLElement {
  const track = document.createElement('ul')
  track.className = 'section-track'
  // Each number a scroll box reports is written onto the element
  for (const name of ['scrollLeft', 'clientWidth', 'scrollWidth'] as const) {
    Object.defineProperty(track, name, {
      configurable: true,
      value: geometry[name],
    })
  }
  document.body.append(track)
  onTestFinished(() => {
    track.remove()
  })
  return track
}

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

test('marks the track with the side that holds more pills, so that the page can draw a fade there', () => {
  // Arrange
  const track = trackWith({ scrollLeft: 0, clientWidth: 340, scrollWidth: 414 })

  // Act
  markSectionTrack(track)

  // Assert
  expect(track.hasAttribute('data-more-before')).toBe(false)
  expect(track.hasAttribute('data-more-after')).toBe(true)
})

test('takes the mark of the end off when the row has scrolled to it, and puts the mark of the start on', () => {
  // Arrange
  const track = trackWith({ scrollLeft: 0, clientWidth: 340, scrollWidth: 414 })
  markSectionTrack(track)
  Object.defineProperty(track, 'scrollLeft', { value: 74 })

  // Act
  markSectionTrack(track)

  // Assert
  expect(track.hasAttribute('data-more-before')).toBe(true)
  expect(track.hasAttribute('data-more-after')).toBe(false)
})

test('marks every track of the page when it starts, and the one that scrolls afterwards', () => {
  // Arrange
  const track = trackWith({ scrollLeft: 0, clientWidth: 340, scrollWidth: 414 })
  const stop = installSectionTracks(window)
  onTestFinished(stop)

  // Act
  Object.defineProperty(track, 'scrollLeft', { value: 74 })
  track.dispatchEvent(new Event('scroll'))

  // Assert
  expect(track.hasAttribute('data-more-before')).toBe(true)
  expect(track.hasAttribute('data-more-after')).toBe(false)
})

test('leaves a box that is no section track alone when it scrolls', () => {
  // Arrange
  const stop = installSectionTracks(window)
  onTestFinished(stop)
  const other = document.createElement('div')
  document.body.append(other)
  onTestFinished(() => {
    other.remove()
  })

  // Act
  other.dispatchEvent(new Event('scroll'))

  // Assert
  expect(other.hasAttribute('data-more-after')).toBe(false)
})

test('stops hearing scrolls once it is removed', () => {
  // Arrange
  const track = trackWith({ scrollLeft: 0, clientWidth: 340, scrollWidth: 414 })
  const stop = installSectionTracks(window)
  stop()

  // Act
  Object.defineProperty(track, 'scrollLeft', { value: 74 })
  track.dispatchEvent(new Event('scroll'))

  // Assert
  expect(track.hasAttribute('data-more-before')).toBe(false)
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

test('scrolls a section track and updates its edge marks when focus lands on a pill tucked under the end fade', () => {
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
  onTestFinished(installSectionTracks(window))

  // Act
  pill.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))

  // Assert
  expect(scrollLeft).toBe(52)
  expect(track.hasAttribute('data-more-before')).toBe(true)
  expect(track.hasAttribute('data-more-after')).toBe(true)
})
