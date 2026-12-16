import { expect, test } from 'vitest'

import {
  focusAfterStepGone,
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

// protects=the step at the end of the choice cards' row at 390px says how many tabs a reader cannot see whole: one, where
// the second tab stands whole 6.5px before the step (#1066: it said 2); fails_when=a tab that ends before the step's own
// box counts as out of sight; no_claim=the step's box, which the stage measures (tests/site/stage.spec.ts reads it)
test('counts a tab that stands whole beside the step as in sight: the choice cards at 390 px have one later variant out of sight', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const choiceCards = [
    { left: 4, width: 146.2 },
    { left: 152.2, width: 135.3 },
    { left: 289.5, width: 191.8 },
  ]
  const stepOfATouchScreen = { before: 48, after: 48 }

  // Act
  const outOfSight = tabsOutOfSight(track, choiceCards, stepOfATouchScreen)

  // Assert
  expect(outOfSight).toEqual({ before: 0, after: 1 })
})

// protects=a tab that the step covers in part still counts (the search field's second tab runs under the step at
// 390px); fails_when=only a tab past the track's edge counts; no_claim=the fade under the step, which the page draws
test('counts a tab that the step covers in part as out of sight: the search field at 390 px has two later variants out of sight', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 342 }
  const searchField = [
    { left: 4, width: 143 },
    { left: 149, width: 224 },
    { left: 375, width: 244.7 },
  ]
  const stepOfATouchScreen = { before: 48, after: 48 }

  // Act
  const outOfSight = tabsOutOfSight(track, searchField, stepOfATouchScreen)

  // Assert
  expect(outOfSight).toEqual({ before: 0, after: 2 })
})

// protects=the bulk action bar's row at 768px under a mouse says three later variants, where its third tab ends 6.7px
// before a step of 41px (#1066: it said 4); fails_when=the count takes the room of a revealed tab (56px) for the step's
// own box; no_claim=a touch screen's wider step, which the stage measures as it is
test('counts the tabs out of sight against the step’s own width under a mouse: the bulk action bar at 768 px has three later variants out of sight', () => {
  // Arrange
  const track = { scrollLeft: 0, clientWidth: 362 }
  const bulkActionBar = [
    { left: 4, width: 88.2 },
    { left: 94.2, width: 110.8 },
    { left: 207, width: 103 },
    { left: 312, width: 164.6 },
    { left: 478.6, width: 86.8 },
    { left: 567.4, width: 106.2 },
  ]
  const stepOfAMouse = { before: 45, after: 45 }

  // Act
  const outOfSight = tabsOutOfSight(track, bulkActionBar, stepOfAMouse)

  // Assert
  expect(outOfSight).toEqual({ before: 0, after: 3 })
})

// protects=the earlier step counts by the same rule: a tab whole beside it is in sight, a tab it covers in part is not
// (#1066's second line); fails_when=the earlier side keeps the room of a revealed tab; no_claim=where a press on it takes
// the row, which scrollLeftForStep reads
test('counts the tabs before the earlier step by its own width too: a tab whole beside it is in sight, one under it is not', () => {
  // Arrange
  const choiceCards = [
    { left: 4, width: 146.2 },
    { left: 152.2, width: 135.3 },
    { left: 289.5, width: 191.8 },
  ]
  const stepOfATouchScreen = { before: 48, after: 48 }

  // Act
  const besideTheStep = tabsOutOfSight(
    { scrollLeft: 104, clientWidth: 342 },
    choiceCards,
    stepOfATouchScreen,
  )
  const underTheStep = tabsOutOfSight(
    { scrollLeft: 110, clientWidth: 342 },
    choiceCards,
    stepOfATouchScreen,
  )

  // Assert
  expect([besideTheStep, underTheStep]).toEqual([
    { before: 1, after: 1 },
    { before: 2, after: 1 },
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
