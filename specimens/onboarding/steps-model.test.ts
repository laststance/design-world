import { expect, test } from 'vitest'

import {
  LAST_INDEX,
  TOUR_STEPS,
  initialTourState,
  isBackDisabled,
  isSegmentReached,
  phaseOf,
  stepCountOf,
  tourReducer,
} from './steps-model.ts'
import type { TourAction, TourState } from './steps-model.ts'

/**
 * Presses a list of buttons in order, as a reader would.
 *
 * @param actions - The presses.
 * @returns The state after all of them.
 */
function pressed(...actions: readonly TourAction[]): TourState {
  return actions.reduce(tourReducer, initialTourState())
}

test('a welcome that has just opened is on step 1 and in the first-step phase', () => {
  // Arrange
  const state = initialTourState()

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(state.stepIndex).toBe(0)
  expect(phase).toBe('first-step')
  expect(stepCountOf(state.stepIndex)).toBe('Step 1 of 4')
})

test('Next moves to the following step and asks for focus to follow to its heading', () => {
  // Arrange
  const state = initialTourState()

  // Act
  const next = tourReducer(state, { type: 'next' })

  // Assert
  expect(next.stepIndex).toBe(1)
  expect(next.focusRequest).toBe(1)
  expect(next.message).toBe(
    'Moved on to Step 2 of 4: Write a note in one move.',
  )
  expect(phaseOf(next)).toBe('middle-step')
})

test('Back on the first step changes nothing and is reported as disabled', () => {
  // Arrange
  const state = initialTourState()

  // Act
  const back = tourReducer(state, { type: 'back' })

  // Assert
  expect(back).toBe(state)
  expect(isBackDisabled(state)).toBe(true)
})

test('Back after Next returns to step 1 and keeps the furthest step filled in the progress', () => {
  // Arrange
  const state = pressed({ type: 'next' }, { type: 'next' }, { type: 'back' })

  // Act
  const isThirdSegmentReached = isSegmentReached(state, 2)

  // Assert
  expect(state.stepIndex).toBe(1)
  expect(isThirdSegmentReached).toBe(true)
  expect(isSegmentReached(state, 3)).toBe(false)
})

test('Next on the last step changes nothing, because Done stands in its place', () => {
  // Arrange
  const state = pressed({ type: 'next' }, { type: 'next' }, { type: 'next' })

  // Act
  const next = tourReducer(state, { type: 'next' })

  // Assert
  expect(state.stepIndex).toBe(LAST_INDEX)
  expect(phaseOf(state)).toBe('last-step')
  expect(next).toBe(state)
})

test('Skip works from the first step and says how to take the welcome again', () => {
  // Arrange
  const state = initialTourState()

  // Act
  const skipped = tourReducer(state, { type: 'skip' })

  // Assert
  expect(phaseOf(skipped)).toBe('skipped')
  expect(skipped.message).toBe(
    'Skipped at step 1 of 4. You can take the welcome again from Help.',
  )
  expect(skipped.focusRequest).toBe(1)
})

test('Skip works from the last step as well', () => {
  // Arrange
  const state = pressed({ type: 'next' }, { type: 'next' }, { type: 'next' })

  // Act
  const skipped = tourReducer(state, { type: 'skip' })

  // Assert
  expect(skipped.status).toBe('skipped')
  expect(skipped.message).toBe(
    'Skipped at step 4 of 4. You can take the welcome again from Help.',
  )
})

test('Close keeps the step so that Resume picks the welcome up where it was left', () => {
  // Arrange
  const closed = pressed({ type: 'next' }, { type: 'next' }, { type: 'pause' })

  // Act
  const resumed = tourReducer(closed, { type: 'resume' })

  // Assert
  expect(phaseOf(closed)).toBe('paused')
  expect(closed.stepIndex).toBe(2)
  expect(resumed.status).toBe('open')
  expect(resumed.stepIndex).toBe(2)
  expect(resumed.message).toBe(
    'Resumed at Step 3 of 4: Keep notes in notebooks.',
  )
})

test('Resume does nothing on a welcome that was not closed', () => {
  // Arrange
  const state = initialTourState()

  // Act
  const resumed = tourReducer(state, { type: 'resume' })

  // Assert
  expect(resumed).toBe(state)
})

test('Done on the last step finishes the welcome and fills every segment', () => {
  // Arrange
  const last = pressed({ type: 'next' }, { type: 'next' }, { type: 'next' })

  // Act
  const done = tourReducer(last, { type: 'finish' })

  // Assert
  expect(phaseOf(done)).toBe('all-set')
  expect(done.message).toBe('Welcome finished. You are all set.')
  expect(TOUR_STEPS.map((_, index) => isSegmentReached(done, index))).toEqual([
    true,
    true,
    true,
    true,
  ])
})

test('Done before the last step changes nothing', () => {
  // Arrange
  const state = pressed({ type: 'next' })

  // Act
  const finished = tourReducer(state, { type: 'finish' })

  // Assert
  expect(finished).toBe(state)
})

test('a welcome that was skipped ignores Next, Back and Skip until it is restarted', () => {
  // Arrange
  const skipped = pressed({ type: 'skip' })

  // Act
  const afterNext = tourReducer(skipped, { type: 'next' })
  const afterBack = tourReducer(skipped, { type: 'back' })
  const afterSkip = tourReducer(skipped, { type: 'skip' })

  // Assert
  expect(afterNext).toBe(skipped)
  expect(afterBack).toBe(skipped)
  expect(afterSkip).toBe(skipped)
})

test('Restart after Skip returns to step 1 with only the first segment filled', () => {
  // Arrange
  const skipped = pressed({ type: 'next' }, { type: 'next' }, { type: 'skip' })

  // Act
  const restarted = tourReducer(skipped, { type: 'restart' })

  // Assert
  expect(restarted.status).toBe('open')
  expect(restarted.stepIndex).toBe(0)
  expect(isSegmentReached(restarted, 1)).toBe(false)
  expect(restarted.message).toBe(
    'Started again at Step 1 of 4: Welcome to Quillmark.',
  )
})

test('Restart does nothing while the welcome is open, so a press never throws progress away', () => {
  // Arrange
  const state = pressed({ type: 'next' })

  // Act
  const restarted = tourReducer(state, { type: 'restart' })

  // Assert
  expect(restarted).toBe(state)
})
