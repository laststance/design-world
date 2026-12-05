import { expect, test } from 'vitest'

import {
  chainOf,
  describeRun,
  describeSpan,
  findSpan,
  initialTraceState,
  moveSelection,
  spansOfLane,
  statusLine,
  traceReducer,
} from './trace-model.ts'

test('the first key of any direction lands on the first box of the first lane, so that a reader who has chosen nothing still moves', () => {
  // Arrange
  const nothingChosen = null

  // Act
  const landed = moveSelection(nothingChosen, 'down')

  // Assert
  expect(landed).toBe('loadShelf')
})

test('Down walks a lane one step at a time and stops on its last box, so that a key held down never leaves the lane', () => {
  // Arrange
  const lastOfLane = 'cache'

  // Act
  const walkedFromTop = moveSelection('fetchCovers', 'down')
  const stayed = moveSelection(lastOfLane, 'down')

  // Assert
  expect(walkedFromTop).toBe('resize')
  expect(stayed).toBe('cache')
})

test('Right from a box goes to the box of the next lane whose step is nearest, so that the choice stays level across lanes', () => {
  // Arrange
  const fromMain = 'fetchShelf'

  // Act
  const toCovers = moveSelection(fromMain, 'right')
  const toNotes = moveSelection('resize', 'right')

  // Assert
  expect(toCovers).toBe('fetchCovers')
  expect(toNotes).toBe('trim')
})

test('Left from the first lane and Right from the last lane leave the choice where it is', () => {
  // Arrange
  const inFirstLane = 'publish'
  const inLastLane = 'trim'

  // Act
  const stayedLeft = moveSelection(inFirstLane, 'left')
  const stayedRight = moveSelection(inLastLane, 'right')

  // Assert
  expect(stayedLeft).toBe('publish')
  expect(stayedRight).toBe('trim')
})

test('Home and End go to the top and the bottom of the lane the choice is in', () => {
  // Arrange
  const inMiddle = 'resize'

  // Act
  const top = moveSelection(inMiddle, 'first')
  const bottom = moveSelection(inMiddle, 'last')

  // Assert
  expect(top).toBe('fetchCovers')
  expect(bottom).toBe('cache')
})

test('the boxes of one lane come from the top down, whatever order the run began them in', () => {
  // Arrange
  const lane = 1

  // Act
  const ids = spansOfLane(lane).map((span) => span.id)

  // Assert
  expect(ids).toEqual(['loadShelf', 'fetchShelf', 'publish'])
})

test('a box is told in words with its line, its runs and its lane, and a single run says time and not times', () => {
  // Arrange
  const resize = findSpan('resize')
  const fetchNotes = findSpan('fetchNotes')

  // Act
  const manyRuns = resize === undefined ? '' : describeSpan(resize)
  const oneRun = fetchNotes === undefined ? '' : describeRun(fetchNotes)

  // Assert
  expect(manyRuns).toBe('resize, line 4, ran 3 times, lane 2')
  expect(oneRun).toBe('ran 1 time, lane 3')
})

test('the status line says nothing is chosen until a box is, and then names the box', () => {
  // Arrange
  const nothing = null

  // Act
  const before = statusLine(nothing)
  const after = statusLine('trim')

  // Assert
  expect(before).toBe('Nothing is chosen. Choose a box in the lanes.')
  expect(after).toBe('Chosen: trim, line 5, ran 2 times, lane 3.')
})

test('choosing a box opens the chain it belongs to in the tree and keeps the chains already open', () => {
  // Arrange
  const first = traceReducer(initialTraceState(), {
    type: 'select',
    id: 'cache',
  })

  // Act
  const second = traceReducer(first, { type: 'select', id: 'trim' })

  // Assert
  expect(first.openChains).toEqual(['from-line-4'])
  expect(second.openChains).toEqual(['from-line-4', 'from-line-5'])
  expect(second.selectedId).toBe('trim')
})

test('clearing the choice leaves the tree as it was, and a chain that is toggled twice is closed again', () => {
  // Arrange
  const chosen = traceReducer(initialTraceState(), {
    type: 'select',
    id: 'publish',
  })

  // Act
  const cleared = traceReducer(chosen, { type: 'select', id: null })
  const closed = traceReducer(cleared, { type: 'toggleChain', id: 'to-line-7' })

  // Assert
  expect(cleared.selectedId).toBeNull()
  expect(cleared.openChains).toEqual(['to-line-7'])
  expect(closed.openChains).toEqual([])
})

test('the zoom and the pane change alone and leave the choice as it was', () => {
  // Arrange
  const chosen = traceReducer(initialTraceState(), {
    type: 'select',
    id: 'resize',
  })

  // Act
  const zoomed = traceReducer(chosen, { type: 'zoom', zoom: 'out' })
  const shown = traceReducer(zoomed, { type: 'pane', pane: 'code' })

  // Assert
  expect(shown.zoom).toBe('out')
  expect(shown.pane).toBe('code')
  expect(shown.selectedId).toBe('resize')
})

test('a span belongs to the one chain that lists it, and a span no chain lists belongs to none', () => {
  // Arrange
  const listed = 'trim'

  // Act
  const chain = chainOf(listed)
  const none = chainOf('loadShelf')

  // Assert
  expect(chain).toBe('from-line-5')
  expect(none).toBeUndefined()
})
