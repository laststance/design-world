import { expect, test } from 'vitest'

import {
  BOTTOM_SHEET_INITIAL_MESSAGE,
  TRAILS,
  bottomSheetReducer,
  closeWayOf,
  detentOfSnapPoint,
  handleLabelOf,
  initialBottomSheetState,
  snapPointsOf,
  stepDetent,
  trailById,
  trailIdOfTrigger,
  trailTriggerIdOf,
} from './bottom-sheet-model.ts'

test('a modal sheet rests at two heights and a standard sheet at three, lowest first, with full as the whole viewport', () => {
  // Arrange
  const modalKind = 'modal'
  const standardKind = 'standard'

  // Act
  const modalPoints = snapPointsOf(modalKind)
  const standardPoints = snapPointsOf(standardKind)

  // Assert
  expect(modalPoints).toEqual(['25rem', 1])
  expect(standardPoints).toEqual(['9rem', '25rem', 1])
})

test('a snap point of the drawer leads back to its height, and a point no height has leads to none', () => {
  // Arrange
  const fullPoint = 1

  // Act
  const heights = [
    detentOfSnapPoint('modal', fullPoint),
    detentOfSnapPoint('standard', '9rem'),
    detentOfSnapPoint('modal', '9rem'),
    detentOfSnapPoint('modal', null),
  ]

  // Assert
  expect(heights).toEqual(['full', 'peek', null, null])
})

test('the grab handle says Expand below the highest height and Collapse at it', () => {
  // Arrange
  const cases = [
    ['modal', 'half'],
    ['modal', 'full'],
    ['standard', 'peek'],
    ['standard', 'half'],
    ['standard', 'full'],
  ] as const

  // Act
  const labels = cases.map(([kind, detent]) => handleLabelOf(kind, detent))

  // Assert
  expect(labels).toEqual([
    'Expand sheet',
    'Collapse sheet',
    'Expand sheet',
    'Expand sheet',
    'Collapse sheet',
  ])
})

test('a step goes one height up or down and stays at the highest and the lowest', () => {
  // Arrange
  const kind = 'standard'

  // Act
  const heights = [
    stepDetent(kind, 'peek', 'up'),
    stepDetent(kind, 'half', 'up'),
    stepDetent(kind, 'full', 'up'),
    stepDetent(kind, 'full', 'down'),
    stepDetent(kind, 'peek', 'down'),
  ]

  // Assert
  expect(heights).toEqual(['half', 'full', 'full', 'half', 'peek'])
})

test('an opener id leads to its trail and back, and an id of something else leads to none', () => {
  // Arrange
  const openerId = 'trail-trigger-fox-ridge'

  // Act
  const trailId = trailIdOfTrigger(openerId)

  // Assert
  expect(trailTriggerIdOf('fox-ridge')).toBe(openerId)
  expect(trailId).toBe('fox-ridge')
  expect(trailIdOfTrigger('save-button')).toBeNull()
  expect(trailIdOfTrigger(undefined)).toBeNull()
})

test('a swipe, Escape, a press outside and the Close button each map to their own way of closing', () => {
  // Arrange
  const reasons = ['swipe', 'escape-key', 'outside-press', 'close-press']

  // Act
  const ways = reasons.map((reason) => closeWayOf(reason))

  // Assert
  expect(ways).toEqual(['swipe', 'escape', 'scrim', 'close-button'])
})

test('the closed state starts with the first trail at half height and nothing said yet, and the open state starts open', () => {
  // Arrange
  const closed = initialBottomSheetState('modal', false)

  // Act
  const opened = initialBottomSheetState('modal', true)

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.trailId).toBe('cedar-loop')
  expect(closed.detent).toBe('half')
  expect(closed.message).toBe(BOTTOM_SHEET_INITIAL_MESSAGE)
  expect(opened.isOpen).toBe(true)
})

test('opening a sheet for a trail shows that trail at half height even after an earlier sheet was raised to full', () => {
  // Arrange
  const raised = bottomSheetReducer(initialBottomSheetState('modal', true), {
    type: 'step',
    direction: 'up',
  })

  // Act
  const state = bottomSheetReducer(raised, {
    type: 'open',
    trailId: 'fox-ridge',
  })

  // Assert
  expect(raised.detent).toBe('full')
  expect(state.trailId).toBe('fox-ridge')
  expect(state.detent).toBe('half')
  expect(state.message).toBe('Opened Fox Ridge at half height.')
})

test('the handle steps a modal sheet to full and back, and a step past the ends changes nothing', () => {
  // Arrange
  const half = initialBottomSheetState('modal', true)

  // Act
  const full = bottomSheetReducer(half, { type: 'step', direction: 'up' })
  const back = bottomSheetReducer(full, { type: 'step', direction: 'down' })
  const pastTop = bottomSheetReducer(full, { type: 'step', direction: 'up' })
  const pastBottom = bottomSheetReducer(half, {
    type: 'step',
    direction: 'down',
  })

  // Assert
  expect(full.detent).toBe('full')
  expect(full.message).toBe('The sheet rests at full height.')
  expect(back.detent).toBe('half')
  expect(pastTop).toEqual(full)
  expect(pastBottom).toEqual(half)
})

test('a drag that snaps to a height the sheet rests at moves it there, and a height of the other kind is ignored', () => {
  // Arrange
  const modal = initialBottomSheetState('modal', true)

  // Act
  const toFull = bottomSheetReducer(modal, { type: 'snap', detent: 'full' })
  const toPeek = bottomSheetReducer(modal, { type: 'snap', detent: 'peek' })

  // Assert
  expect(toFull.detent).toBe('full')
  expect(toPeek).toEqual(modal)
})

test('a snap that the drawer reports while the sheet closes does not overwrite what the status line said about the close', () => {
  // Arrange
  const closed = bottomSheetReducer(initialBottomSheetState('standard', true), {
    type: 'close',
    via: 'close-button',
  })

  // Act
  const state = bottomSheetReducer(closed, { type: 'snap', detent: 'peek' })

  // Assert
  expect(state).toEqual(closed)
  expect(state.message).toBe('Closed with the Close button.')
})

test('each way of closing closes the sheet and the status line says which way it was', () => {
  // Arrange
  const opened = initialBottomSheetState('modal', true)

  // Act
  const lines = (['swipe', 'escape', 'close-button', 'scrim'] as const).map(
    (via) => bottomSheetReducer(opened, { type: 'close', via }),
  )

  // Assert
  expect(lines.map((state) => state.isOpen)).toEqual([
    false,
    false,
    false,
    false,
  ])
  expect(lines.map((state) => state.message)).toEqual([
    'Closed by dragging the sheet down.',
    'Closed with Escape.',
    'Closed with the Close button.',
    'Closed by a press on the dimmed page.',
  ])
})

test('closing a sheet that is already closed changes nothing', () => {
  // Arrange
  const closed = initialBottomSheetState('standard', false)

  // Act
  const state = bottomSheetReducer(closed, { type: 'close', via: 'escape' })

  // Assert
  expect(state).toEqual(closed)
})

test('choosing another trail while the sheet is open changes what it shows and says the page stayed usable', () => {
  // Arrange
  const opened = initialBottomSheetState('standard', true)

  // Act
  const state = bottomSheetReducer(opened, {
    type: 'select',
    trailId: 'salt-marsh',
  })

  // Assert
  expect(state.isOpen).toBe(true)
  expect(state.trailId).toBe('salt-marsh')
  expect(state.message).toBe(
    'Selected Salt Marsh Walk. The page behind stayed usable.',
  )
})

test('every trail has the six rows of facts the sheet lists, and an unknown id gives the first trail', () => {
  // Arrange
  const counts = TRAILS.map((trail) => trail.facts.length)

  // Act
  const fallback = trailById('missing')

  // Assert
  expect(counts).toEqual([6, 6, 6])
  expect(fallback.name).toBe('Cedar Loop')
})
