import { expect, test } from 'vitest'

import {
  focusAfterStepGone,
  scrollLeftAfterWheel,
  scrollLeftForStep,
  scrollLeftToReveal,
  tabsOutOfSight,
} from './tab-scroll.ts'

/** Four tabs of 120 px in a track of 342 px that holds 494 px of them: 152 px of scroll. */
const FOUR_TABS = [
  { left: 4, width: 120 },
  { left: 126, width: 120 },
  { left: 248, width: 120 },
  { left: 370, width: 120 },
]

/** Nine tabs of 120 px in a track of 342 px that holds 1104 px of them: 762 px of scroll. */
const NINE_TABS = [4, 126, 248, 370, 492, 614, 736, 858, 980].map((left) => ({
  left,
  width: 120,
}))

test('counts no tab out of sight in a track whose tabs all fit: no step and no fade are drawn over a row that does not scroll', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const tabs = [
    { left: 4, width: 100 },
    { left: 106, width: 100 },
  ]

  // Act
  const outOfSight = tabsOutOfSight(track, tabs)

  // Assert
  expect(outOfSight).toEqual({ before: 0, after: 0 })
})

test('counts the tabs after the last clear one at the start of a track, the tab cut by the edge and the one under the step included', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }

  // Act
  const outOfSight = tabsOutOfSight(track, FOUR_TABS)

  // Assert
  expect(outOfSight).toEqual({ before: 0, after: 2 })
})

test('counts the tabs before the first clear one at the end of a track', () => {
  // Arrange
  const track = { scrollLeft: 152, clientWidth: 342 }

  // Act
  const outOfSight = tabsOutOfSight(track, FOUR_TABS)

  // Assert
  expect(outOfSight).toEqual({ before: 2, after: 0 })
})

test('counts the tabs on both sides of a track scrolled to its middle', () => {
  // Arrange
  const track = { scrollLeft: 100, clientWidth: 342 }

  // Act
  const outOfSight = tabsOutOfSight(track, FOUR_TABS)

  // Assert
  expect(outOfSight).toEqual({ before: 2, after: 1 })
})

test('takes a track a fraction of a pixel short of its end as at its end: a device pixel ratio of 3 scrolls to thirds of a pixel', () => {
  // Arrange
  const track = { scrollLeft: 151.67, clientWidth: 342 }

  // Act
  const outOfSight = tabsOutOfSight(track, FOUR_TABS)

  // Assert
  expect(outOfSight).toEqual({ before: 2, after: 0 })
})

test('shows no step before the first tab is cut by more than the pixel of room, and one tab before once it is', () => {
  // Arrange
  const nearlyAtTheStart = { scrollLeft: 3, clientWidth: 342 }
  const cutByAPixel = { scrollLeft: 6, clientWidth: 342 }

  // Act
  const atThree = tabsOutOfSight(nearlyAtTheStart, FOUR_TABS)
  const atSix = tabsOutOfSight(cutByAPixel, FOUR_TABS)

  // Assert
  expect([atThree, atSix]).toEqual([
    { before: 0, after: 2 },
    { before: 1, after: 2 },
  ])
})

test('keeps the track where it is when the tab lies whole inside it, clear of the steps', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const tab = { left: 60, width: 139 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(0)
})

test('scrolls forward until a tab past the right edge lies whole inside the track, 56 px from the edge', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const tab = { left: 300, width: 143 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(157)
})

test('scrolls back until a tab before the left edge lies whole inside the track, 56 px from the edge', () => {
  // Arrange
  const track = { scrollLeft: 200, clientWidth: 342 }
  const tab = { left: 150, width: 139 }

  // Act
  const scrollLeft = scrollLeftToReveal(track, tab)

  // Assert
  expect(scrollLeft).toBe(94)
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
  expect(scrollLeft).toBe(94)
})

test('takes a track one page on a press on the later step: the first tab out of sight becomes the first clear tab', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 1104 }

  // Act
  const firstPage = scrollLeftForStep(track, NINE_TABS, 'after')
  const secondPage = scrollLeftForStep(
    { ...track, scrollLeft: firstPage },
    NINE_TABS,
    'after',
  )

  // Assert
  expect([firstPage, secondPage]).toEqual([192, 314])
})

test('takes a track no further than its end on a press on the later step', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 494 }

  // Act
  const scrollLeft = scrollLeftForStep(track, FOUR_TABS, 'after')

  // Assert
  expect(scrollLeft).toBe(152)
})

test('takes a track one page back on a press on the earlier step: the last tab out of sight becomes the last clear tab', () => {
  // Arrange
  const track = { scrollLeft: 762, clientWidth: 342, scrollWidth: 1104 }

  // Act
  const firstPage = scrollLeftForStep(track, NINE_TABS, 'before')
  const secondPage = scrollLeftForStep(
    { ...track, scrollLeft: firstPage },
    NINE_TABS,
    'before',
  )

  // Assert
  expect([firstPage, secondPage]).toEqual([570, 448])
})

test('takes a track no further back than its start on a press on the earlier step', () => {
  // Arrange
  const track = { scrollLeft: 100, clientWidth: 342, scrollWidth: 494 }

  // Act
  const scrollLeft = scrollLeftForStep(track, FOUR_TABS, 'before')

  // Assert
  expect(scrollLeft).toBe(0)
})

test('moves the row by the height of a wheel that runs up and down, so that a mouse with no sideways wheel reaches the tabs', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBe(100)
})

test('moves the row back for a wheel that runs up', () => {
  // Arrange
  const track = { scrollLeft: 150, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: -100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBe(50)
})

test('stops the row at its end for a wheel that goes further, and leaves the wheel to the page once the row is there', () => {
  // Arrange
  const nearTheEnd = { scrollLeft: 250, clientWidth: 342, scrollWidth: 600 }
  const atTheEnd = { scrollLeft: 258, clientWidth: 342, scrollWidth: 600 }
  const wheel = { deltaX: 0, deltaY: 100, deltaMode: 0 }

  // Act
  const toTheEnd = scrollLeftAfterWheel(nearTheEnd, wheel)
  const pastTheEnd = scrollLeftAfterWheel(atTheEnd, wheel)

  // Assert
  expect([toTheEnd, pastTheEnd]).toEqual([258, null])
})

test('leaves a wheel that runs up to the page at the start of the row, so that a reader is never held by the row', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: -100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBeNull()
})

test('leaves a wheel that runs along the row to the browser, which moves it by itself', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 600 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 100,
    deltaY: 10,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBeNull()
})

test('leaves a wheel to the page when the tabs all fit and there is no row to move', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 342 }

  // Act
  const scrollLeft = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 100,
    deltaMode: 0,
  })

  // Assert
  expect(scrollLeft).toBeNull()
})

test('reads a wheel of lines as 16 px a line and a wheel of pages as the width of the track', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342, scrollWidth: 1104 }

  // Act
  const byLines = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 3,
    deltaMode: 1,
  })
  const byPages = scrollLeftAfterWheel(track, {
    deltaX: 0,
    deltaY: 1,
    deltaMode: 2,
  })

  // Assert
  expect([byLines, byPages]).toEqual([48, 342])
})

test('hands the focus of a step that went at the end of the row to the step at the other end when the selected tab is out of sight, so that the keyboard reader still sees it', () => {
  // Arrange
  const trackAtItsEnd = { scrollLeft: 762, clientWidth: 342 }
  const selectedTabAtTheStart = { left: 4, width: 120 }

  // Act
  const handOver = focusAfterStepGone(
    trackAtItsEnd,
    selectedTabAtTheStart,
    { before: true, after: false },
    'after',
  )

  // Assert
  expect(handOver).toBe('other-step')
})

test('hands the focus to the selected tab when it lies whole in the track and clear of the step that remains', () => {
  // Arrange
  const trackAtItsEnd = { scrollLeft: 762, clientWidth: 342 }
  const selectedTabAtTheEnd = { left: 858, width: 120 }

  // Act
  const handOver = focusAfterStepGone(
    trackAtItsEnd,
    selectedTabAtTheEnd,
    { before: true, after: false },
    'after',
  )

  // Assert
  expect(handOver).toBe('selected-tab')
})

test('keeps the focus on the selected tab when it lies under the step that remains and no step stands at the other end', () => {
  // Arrange
  const trackAtItsStart = { scrollLeft: 0, clientWidth: 342 }
  const selectedTabUnderTheStep = { left: 4, width: 120 }

  // Act
  const handOver = focusAfterStepGone(
    trackAtItsStart,
    selectedTabUnderTheStep,
    { before: false, after: false },
    'before',
  )

  // Assert
  expect(handOver).toBe('selected-tab')
})
