// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import {
  installSectionTracks,
  markSectionTrack,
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
