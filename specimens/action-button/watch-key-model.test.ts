import { expect, test } from 'vitest'

import {
  initialWatchKeyState,
  watchActionOf,
  watchKeyReducer,
} from './watch-key-model.ts'
import type { WatchKeyAction, WatchKeyState } from './watch-key-model.ts'

/**
 * Runs a list of actions through the reducer from a fresh watch.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly WatchKeyAction[]): WatchKeyState {
  return actions.reduce(watchKeyReducer, initialWatchKeyState())
}

test('the first press starts the chosen workout', () => {
  // Arrange
  const actions: WatchKeyAction[] = [{ type: 'press' }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('active')
  expect(state.message).toBe('Start run: the workout began.')
})

test('a press after the first one runs the secondary function and keeps the workout going', () => {
  // Arrange
  const actions: WatchKeyAction[] = [
    { type: 'press' },
    { type: 'press' },
    { type: 'press' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('active')
  expect(state.markCount).toBe(2)
  expect(state.message).toBe('Mark segment 2.')
})

test('both keys together pause an active workout and carry a paused one on', () => {
  // Arrange
  const paused: WatchKeyAction[] = [{ type: 'press' }, { type: 'pressBoth' }]
  const resumed: WatchKeyAction[] = [...paused, { type: 'pressBoth' }]

  // Act
  const pausedState = run(paused)
  const resumedState = run(resumed)

  // Assert
  expect(pausedState.phase).toBe('paused')
  expect(resumedState.phase).toBe('active')
})

test('the Action button alone does nothing while the workout is paused, and says how to carry on', () => {
  // Arrange
  const actions: WatchKeyAction[] = [
    { type: 'press' },
    { type: 'pressBoth' },
    { type: 'press' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('paused')
  expect(state.markCount).toBe(0)
  expect(state.message).toBe('Paused. Press both keys together to carry on.')
})

test('both keys together do nothing when no workout runs', () => {
  // Arrange
  const fresh = initialWatchKeyState()

  // Act
  const state = watchKeyReducer(fresh, { type: 'pressBoth' })

  // Assert
  expect(state).toBe(fresh)
})

test('the End button on the screen ends the workout and clears its marks', () => {
  // Arrange
  const actions: WatchKeyAction[] = [
    { type: 'press' },
    { type: 'press' },
    { type: 'end' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('idle')
  expect(state.markCount).toBe(0)
  expect(state.message).toBe('Workout ended from the screen.')
})

test('choosing another workout resets the watch and the secondary function follows the workout', () => {
  // Arrange
  const actions: WatchKeyAction[] = [
    { type: 'press' },
    { type: 'assign', action: 'swim' },
    { type: 'press' },
    { type: 'press' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.assigned).toBe('swim')
  expect(state.message).toBe('Mark lap 1.')
  expect(watchActionOf('hike').secondary).toBe('Mark stop')
})
