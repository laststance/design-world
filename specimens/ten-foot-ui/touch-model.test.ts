import { expect, test } from 'vitest'

import {
  initialTouchState,
  startingTouchState,
  touchReducer,
} from './touch-model.ts'

test('a tap on a poster opens it and says how to put it away', () => {
  // Arrange
  const state = initialTouchState()

  // Act
  const next = touchReducer(state, { type: 'select', id: 'continue-0' })

  // Assert
  expect(next.openedId).toBe('continue-0')
  expect(next.message).toBe('Tide Tables is showing. Tap Close to put it away.')
})

test('a tap on the poster that is not out yet opens nothing and says why', () => {
  // Arrange
  const state = initialTouchState()

  // Act
  const next = touchReducer(state, { type: 'select', id: 'fresh-7' })

  // Assert
  expect(next.openedId).toBeNull()
  expect(next.message).toBe(
    'Coming soon is not out yet, so a tap opens nothing.',
  )
})

test('a tap on the disabled poster leaves the poster that was showing in place', () => {
  // Arrange
  const state = touchReducer(initialTouchState(), {
    type: 'select',
    id: 'continue-2',
  })

  // Act
  const next = touchReducer(state, { type: 'select', id: 'fresh-7' })

  // Assert
  expect(next.openedId).toBe('continue-2')
})

test('Close puts the showing poster away and names it', () => {
  // Arrange
  const state = touchReducer(initialTouchState(), {
    type: 'select',
    id: 'continue-2',
  })

  // Act
  const next = touchReducer(state, { type: 'close' })

  // Assert
  expect(next.openedId).toBeNull()
  expect(next.message).toBe('Salt Flats was closed with the Close button.')
})

test('Close with nothing showing says nothing is showing', () => {
  // Arrange
  const state = initialTouchState()

  // Act
  const next = touchReducer(state, { type: 'close' })

  // Assert
  expect(next.message).toBe('Nothing is showing.')
})

test('the open starting state has the second poster of the first row showing', () => {
  // Arrange
  const state = startingTouchState(true)

  // Act
  const opened = state.openedId

  // Assert
  expect(opened).toBe('continue-1')
})
