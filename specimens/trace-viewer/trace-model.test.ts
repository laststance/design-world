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
  expect(landed).toBe('load')
})

test('Down walks a lane one step at a time and stops on its last box, so that a key held down never leaves the lane', () => {
  // Arrange
  const lastOfLane = 'cache'

  // Act
  const walkedFromTop = moveSelection('getCovers', 'down')
  const stayed = moveSelection(lastOfLane, 'down')

  // Assert
  expect(walkedFromTop).toBe('resize')
  expect(stayed).toBe('cache')
})

test('Right from a box goes to the box of the next lane whose step is nearest, so that the choice stays level across lanes', () => {
  // Arrange
  const fromMain = 'getShelf'

  // Act
  const toCovers = moveSelection(fromMain, 'right')
  const toNotes = moveSelection('resize', 'right')

  // Assert
  expect(toCovers).toBe('getCovers')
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
  expect(top).toBe('getCovers')
  expect(bottom).toBe('cache')
})

test('the boxes of one lane come from the top down, whatever order the run began them in', () => {
  // Arrange
  const lane = 1

  // Act
  const ids = spansOfLane(lane).map((span) => span.id)

  // Assert
  expect(ids).toEqual(['load', 'getShelf', 'publish'])
})

test('a box is told in words with its line, its runs and its lane, and a single run says time and not times', () => {
  // Arrange
  const resize = findSpan('resize')
  const getNotes = findSpan('getNotes')

  // Act
  const manyRuns = resize === undefined ? '' : describeSpan(resize)
  const oneRun = getNotes === undefined ? '' : describeRun(getNotes)

  // Assert
  expect(manyRuns).toBe('resize, line 6, ran 3 times, lane 2')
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
  expect(after).toBe('Chosen: trim, line 8, ran 2 times, lane 3.')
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
  expect(first.openChains).toEqual(['from-line-5'])
  expect(second.openChains).toEqual(['from-line-5', 'from-line-8'])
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
  const closed = traceReducer(cleared, {
    type: 'toggleChain',
    id: 'to-line-10',
  })

  // Assert
  expect(cleared.selectedId).toBeNull()
  expect(cleared.openChains).toEqual(['from-line-5', 'to-line-10'])
  expect(closed.openChains).toEqual(['from-line-5'])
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
  const none = chainOf('load')

  // Assert
  expect(chain).toBe('from-line-8')
  expect(none).toBeUndefined()
})

test('the run opens on the box resize chosen with its chain open, so that the first screen shows a ring and a boxed line', () => {
  // Arrange
  const state = initialTraceState()

  // Act
  const words = statusLine(state.selectedId)

  // Assert
  expect(state.openChains).toEqual(['from-line-5'])
  expect(state.zoom).toBe('in')
  expect(words).toBe('Chosen: resize, line 6, ran 3 times, lane 2.')
})
