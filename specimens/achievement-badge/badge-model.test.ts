import { expect, test } from 'vitest'

import {
  BADGE_IDS,
  habitReducer,
  initialHabitState,
  progressOf,
  startingHabitState,
  statusOf,
  statusWords,
} from './badge-model.ts'
import type { HabitAction, HabitState } from './badge-model.ts'

const WALK: HabitAction = { type: 'log', habit: 'walk' }
const NOTE: HabitAction = { type: 'log', habit: 'note' }
const RESET: HabitAction = { type: 'reset' }

/**
 * Runs a list of actions from an empty log.
 *
 * @param actions - What the person did, in order.
 * @returns The log afterwards.
 */
function afterActions(actions: readonly HabitAction[]): HabitState {
  return actions.reduce(habitReducer, initialHabitState())
}

/**
 * Names the status of the four badges, in the page's order.
 *
 * @param state - The habit log.
 * @returns The four statuses.
 */
function statusesOf(state: HabitState): string[] {
  return BADGE_IDS.map((id) => statusOf(state, id))
}

test('a log with nothing done shows three locked badges and one hidden badge', () => {
  // Arrange
  const state = initialHabitState()

  // Act
  const statuses = statusesOf(state)

  // Assert
  expect(statuses).toEqual(['locked', 'locked', 'locked', 'hidden'])
})

test('one walk makes Three walks in progress at 1 of 3 and leaves Three notes locked', () => {
  // Arrange
  const state = afterActions([WALK])

  // Act
  const walks = progressOf(state, 'three-walks')

  // Assert
  expect(walks).toEqual({ current: 1, target: 3 })
  expect(statusOf(state, 'three-walks')).toBe('in-progress')
  expect(statusOf(state, 'three-notes')).toBe('locked')
})

test('the third walk unlocks Three walks and the announcement names it', () => {
  // Arrange
  const state = afterActions([WALK, WALK, WALK])

  // Act
  const status = statusOf(state, 'three-walks')

  // Assert
  expect(status).toBe('just-unlocked')
  expect(state.message).toBe('Walk 3 logged. Unlocked: Three walks.')
})

test('a badge that was just unlocked becomes plain unlocked after the next action', () => {
  // Arrange
  const state = afterActions([WALK, WALK, WALK, NOTE])

  // Act
  const status = statusOf(state, 'three-walks')

  // Assert
  expect(status).toBe('unlocked')
  expect(state.message).toBe('Note 1 logged. Three notes is 1 of 3.')
})

test('a walk after Three walks is unlocked only reports the count', () => {
  // Arrange
  const state = afterActions([WALK, WALK, WALK, WALK])

  // Act
  const message = state.message

  // Assert
  expect(message).toBe('Walk 4 logged.')
})

test('two walks and two notes unlock Both feet', () => {
  // Arrange
  const state = afterActions([WALK, WALK, NOTE, NOTE])

  // Act
  const progress = progressOf(state, 'both-feet')

  // Assert
  expect(progress).toEqual({ current: 4, target: 4 })
  expect(statusOf(state, 'both-feet')).toBe('just-unlocked')
  expect(state.message).toBe('Note 2 logged. Unlocked: Both feet.')
})

test('progress of Both feet stops at 2 of 4 however many walks are logged', () => {
  // Arrange
  const state = afterActions([WALK, WALK, WALK, WALK, WALK])

  // Act
  const progress = progressOf(state, 'both-feet')

  // Assert
  expect(progress).toEqual({ current: 2, target: 4 })
})

test('the hidden Full set unlocks in the same action that unlocks the last of the other three', () => {
  // Arrange
  const state = afterActions([WALK, WALK, NOTE, NOTE, WALK, NOTE])

  // Act
  const status = statusOf(state, 'full-set')

  // Assert
  expect(status).toBe('just-unlocked')
  expect(state.message).toBe(
    'Note 3 logged. Unlocked: Three notes and Full set.',
  )
  expect(state.unlocked).toEqual([
    'both-feet',
    'three-walks',
    'three-notes',
    'full-set',
  ])
})

test('a hidden badge shows no progress words until it is earned', () => {
  // Arrange
  const state = afterActions([WALK, WALK, NOTE, NOTE])

  // Act
  const words = statusWords(
    statusOf(state, 'full-set'),
    progressOf(state, 'full-set'),
  )

  // Assert
  expect(words).toBe('Hidden until earned')
})

test('the words of each status carry the count where there is one', () => {
  // Arrange
  const progress = { current: 2, target: 3 }

  // Act
  const words = [
    statusWords('locked', { current: 0, target: 3 }),
    statusWords('in-progress', progress),
    statusWords('unlocked', progress),
    statusWords('just-unlocked', progress),
  ]

  // Assert
  expect(words).toEqual([
    'Locked: 0 of 3',
    'In progress: 2 of 3',
    'Unlocked',
    'Just unlocked',
  ])
})

test('reset locks every badge again and says so', () => {
  // Arrange
  const state = afterActions([WALK, WALK, WALK, NOTE, RESET])

  // Act
  const statuses = statusesOf(state)

  // Assert
  expect(statuses).toEqual(['locked', 'locked', 'locked', 'hidden'])
  expect(state.walks).toBe(0)
  expect(state.message).toBe('Progress reset. Every badge is locked again.')
})

test('the open starting state holds one just unlocked badge, one unlocked, one in progress and one hidden', () => {
  // Arrange
  const state = startingHabitState(true)

  // Act
  const statuses = statusesOf(state)

  // Assert
  expect(statuses).toEqual([
    'in-progress',
    'just-unlocked',
    'unlocked',
    'hidden',
  ])
})

test('the closed starting state is the empty log', () => {
  // Arrange
  const state = startingHabitState(false)

  // Act
  const walks = state.walks

  // Assert
  expect(walks).toBe(0)
  expect(state.message).toBe(
    'Nothing logged yet. Log a walk or write a note to fill the badges.',
  )
})
