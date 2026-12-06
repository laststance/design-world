import { expect, test } from 'vitest'

import {
  INITIAL_TASK_STATE,
  TASK_ROWS,
  headerOf,
  isRunning,
  kindOf,
  leadOf,
  resultOf,
  statusOf,
  taskReducer,
} from './task-results-model.ts'

/**
 * Finds a step of the task by its place.
 *
 * @param place - The step's place in the task.
 * @returns The step.
 * @throws When the task has no step there.
 */
function rowAt(place: number): (typeof TASK_ROWS)[number] {
  const row = TASK_ROWS[place]
  // A place outside the task is a mistake of the test
  if (row === undefined) {
    throw new Error(`The task has no step at ${String(place)}.`)
  }
  return row
}

test('the task arrives with two steps done, the third running with a live fraction and the fourth next', () => {
  // Arrange
  const state = INITIAL_TASK_STATE

  // Act
  const kinds = TASK_ROWS.map((_, place) => kindOf(state, place))

  // Assert
  expect(kinds).toEqual(['done', 'done', 'running', 'next'])
  expect(resultOf(rowAt(2), 'running')).toBe('7 of 12 slides')
})

test('a finished row ends in its figure, in the past tense, and the running one in its fraction, as it happens', () => {
  // Arrange
  const row = rowAt(1)

  // Act
  const words = [
    `${leadOf(row, 'done')}: ${resultOf(row, 'done')}`,
    `${leadOf(row, 'running')}: ${resultOf(row, 'running')}`,
    `${leadOf(row, 'queued')}: ${resultOf(row, 'queued')}`,
  ]

  // Assert
  expect(words).toEqual([
    'Filled the price sheet in: 24 rows',
    'Filling the price sheet in: 9 of 24 rows',
    'Fill the price sheet in: Queued',
  ])
})

test('Advance ends the running step and starts the next, and the header says Done once the last one ends', () => {
  // Arrange
  const state = INITIAL_TASK_STATE

  // Act
  const third = taskReducer(state, { type: 'advance' })
  const last = taskReducer(third, { type: 'advance' })

  // Assert
  expect(kindOf(third, 3)).toBe('running')
  expect(headerOf(third)).toEqual({ words: 'Running', tone: 'running' })
  expect(last.finished).toBe(4)
  expect(headerOf(last)).toEqual({ words: 'Done', tone: 'done' })
  expect(statusOf(last)).toBe('All 4 steps are done.')
})

test('Advance does nothing once every step is done, so a press on a spent control changes no row', () => {
  // Arrange
  const done = { finished: 4, hasFailed: false }

  // Act
  const next = taskReducer(done, { type: 'advance' })

  // Assert
  expect(next).toBe(done)
  expect(isRunning(done)).toBe(false)
})

test('a failure stops the task at the running step: it reads Stopped and the steps after it are not run', () => {
  // Arrange
  const state = INITIAL_TASK_STATE

  // Act
  const failed = taskReducer(state, { type: 'fail' })

  // Assert
  expect(kindOf(failed, 2)).toBe('failed')
  expect(resultOf(rowAt(2), 'failed')).toBe('Stopped')
  expect(kindOf(failed, 3)).toBe('skipped')
  expect(resultOf(rowAt(3), 'skipped')).toBe('Not run')
  expect(headerOf(failed)).toEqual({ words: 'Stopped', tone: 'failed' })
  expect(statusOf(failed)).toBe(
    'Step 3 of 4 failed: Building the summary in Slides. The steps after it did not run.',
  )
})

test('Advance and Fail do nothing after a failure, and Start over goes back to the first step', () => {
  // Arrange
  const failed = taskReducer(INITIAL_TASK_STATE, { type: 'fail' })

  // Act
  const afterAdvance = taskReducer(failed, { type: 'advance' })
  const afterFail = taskReducer(failed, { type: 'fail' })
  const reset = taskReducer(failed, { type: 'reset' })

  // Assert
  expect(afterAdvance).toBe(failed)
  expect(afterFail).toBe(failed)
  expect(reset).toEqual({ finished: 0, hasFailed: false })
  expect(kindOf(reset, 0)).toBe('running')
})
