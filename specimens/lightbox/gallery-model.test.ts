import { expect, test } from 'vitest'

import {
  PICTURES,
  canGoNext,
  canGoPrevious,
  canZoomIn,
  canZoomOut,
  counterOf,
  initialViewerState,
  viewerReducer,
  zoomOf,
} from './gallery-model.ts'
import type { ViewerAction, ViewerState } from './gallery-model.ts'

/**
 * Applies actions one after the other, as the specimen's reducer receives them.
 *
 * @param actions - The actions, in order.
 * @param from - The state to start from.
 * @returns The state after the last action.
 */
function run(
  actions: readonly ViewerAction[],
  from: ViewerState = initialViewerState(8),
): ViewerState {
  return actions.reduce(viewerReducer, from)
}

test('the gallery holds eight drawn pictures, numbered from zero', () => {
  // Arrange
  // Act
  const indexes = PICTURES.map((picture) => picture.index)

  // Assert
  expect(indexes).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
})

test('opening a tile shows that picture, at its own size, with the counter in words', () => {
  // Arrange
  // Act
  const state = run([{ type: 'open', index: 2 }])

  // Assert
  expect(state.isOpen).toBe(true)
  expect(counterOf(state)).toBe('3 of 8')
  expect(zoomOf(state)).toBe(1)
})

test('Previous is off on the first picture and Next is off on the last, and neither wraps round', () => {
  // Arrange
  const first = run([{ type: 'open', index: 0 }])
  const last = run([{ type: 'open', index: 7 }])

  // Act
  const beforeFirst = viewerReducer(first, { type: 'previous' })
  const afterLast = viewerReducer(last, { type: 'next' })

  // Assert
  expect(canGoPrevious(first)).toBe(false)
  expect(canGoNext(last)).toBe(false)
  expect(beforeFirst.index).toBe(0)
  expect(afterLast.index).toBe(7)
})

test('Next and Previous move one picture and start the next picture at its own size', () => {
  // Arrange
  const zoomed = run([
    { type: 'open', index: 3 },
    { type: 'zoom-in' },
    { type: 'zoom-in' },
  ])

  // Act
  const next = viewerReducer(zoomed, { type: 'next' })
  const back = viewerReducer(next, { type: 'previous' })

  // Assert
  expect(zoomOf(zoomed)).toBe(2)
  expect(next.index).toBe(4)
  expect(zoomOf(next)).toBe(1)
  expect(back.index).toBe(3)
})

test('zoom stops at the largest and the smallest step', () => {
  // Arrange
  const largest = run([
    { type: 'open', index: 0 },
    { type: 'zoom-in' },
    { type: 'zoom-in' },
    { type: 'zoom-in' },
    { type: 'zoom-in' },
  ])
  const smallest = viewerReducer(largest, { type: 'zoom-out' })

  // Act
  const flat = run(
    [{ type: 'zoom-out' }, { type: 'zoom-out' }, { type: 'zoom-out' }],
    smallest,
  )

  // Assert
  expect(zoomOf(largest)).toBe(3)
  expect(canZoomIn(largest)).toBe(false)
  expect(zoomOf(flat)).toBe(1)
  expect(canZoomOut(flat)).toBe(false)
})

test('closing keeps the last picture, so that focus can return to its tile', () => {
  // Arrange
  const open = run([{ type: 'open', index: 5 }, { type: 'zoom-in' }])

  // Act
  const closed = viewerReducer(open, { type: 'close' })

  // Assert
  expect(closed.isOpen).toBe(false)
  expect(closed.index).toBe(5)
  expect(zoomOf(closed)).toBe(1)
})

test('the single-image form has one picture, no counter and nothing to go to', () => {
  // Arrange
  // Act
  const state = run([
    { type: 'set-total', total: 1 },
    { type: 'open', index: 0 },
  ])

  // Assert
  expect(counterOf(state)).toBeNull()
  expect(canGoNext(state)).toBe(false)
  expect(canGoPrevious(state)).toBe(false)
})
