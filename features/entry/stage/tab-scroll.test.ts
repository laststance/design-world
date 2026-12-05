import { expect, test } from 'vitest'

import {
  scrollLeftToReveal,
  TAB_REVEAL_MARGIN_PX,
  tabTrackEdges,
} from './tab-scroll.ts'

test('marks no side of a track whose tabs all fit: no fade is drawn over a row that does not scroll', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 342 }

  // Act
  const edges = tabTrackEdges(track)

  // Assert
  expect(edges).toEqual({ hasMoreBefore: false, hasMoreAfter: false })
})

test('marks the far side of a track at its start: the fade says that more tabs wait after the last one shown', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 426 }

  // Act
  const edges = tabTrackEdges(track)

  // Assert
  expect(edges).toEqual({ hasMoreBefore: false, hasMoreAfter: true })
})

test('marks the near side of a track scrolled to its end: the fade says that more tabs wait before the first one shown', () => {
  // Arrange
  const track = { scrollLeft: 84, clientWidth: 342, scrollWidth: 426 }

  // Act
  const edges = tabTrackEdges(track)

  // Assert
  expect(edges).toEqual({ hasMoreBefore: true, hasMoreAfter: false })
})

test('marks both sides of a track scrolled to its middle', () => {
  // Arrange
  const track = { scrollLeft: 60, clientWidth: 342, scrollWidth: 600 }

  // Act
  const edges = tabTrackEdges(track)

  // Assert
  expect(edges).toEqual({ hasMoreBefore: true, hasMoreAfter: true })
})

test('takes a track a fraction of a pixel short of its end as at its end: a device pixel ratio of 3 scrolls to thirds of a pixel', () => {
  // Arrange
  const track = { scrollLeft: 83.67, clientWidth: 342, scrollWidth: 426 }

  // Act
  const edges = tabTrackEdges(track)

  // Assert
  expect(edges).toEqual({ hasMoreBefore: true, hasMoreAfter: false })
})

test('keeps the track where it is when the tab lies whole inside it, clear of the fades', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const tab = { left: 40, width: 139 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(0)
})

test('scrolls forward until a tab past the right edge lies whole inside the track, 32 px from the edge', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const tab = { left: 300, width: 143 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(133)
})

test('scrolls back until a tab before the left edge lies whole inside the track, 32 px from the edge', () => {
  // Arrange
  const track = { scrollLeft: 200, clientWidth: 342 }
  const tab = { left: 150, width: 139 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(118)
})

test('never scrolls before the start of the track to reveal the first tab', () => {
  // Arrange
  const track = { scrollLeft: 100, clientWidth: 342 }
  const tab = { left: 4, width: 139 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(0)
})

test('shows a tab wider than the track from its first word, so that a long name is read from its start', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const tab = { left: 150, width: 400 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(150 - TAB_REVEAL_MARGIN_PX)
})
