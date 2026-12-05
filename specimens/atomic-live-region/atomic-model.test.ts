import { expect, test } from 'vitest'

import {
  readAloud,
  initialRegionState,
  regionReducer,
  regionText,
} from './atomic-model.ts'
import type { RegionAction, RegionState } from './atomic-model.ts'

/**
 * Runs a list of actions through the reducer from the state the page starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly RegionAction[]): RegionState {
  return actions.reduce(regionReducer, initialRegionState())
}

test('the page starts on the flight row with nothing said yet', () => {
  // Arrange
  const state = initialRegionState()

  // Act
  const text = regionText(state.fragments)

  // Assert
  expect(text).toBe('Flight AA21, Gate B4, Departs 14:20')
  expect(state.spoken).toEqual({ partial: [], atomic: [] })
})

test('a changed gate is read as B7 alone by the region that is not atomic and as the whole row by the atomic one', () => {
  // Arrange
  const state = run([{ type: 'change' }])

  // Act
  const partial = state.spoken.partial
  const atomic = state.spoken.atomic

  // Assert
  expect(partial).toEqual(['B7'])
  expect(atomic).toEqual(['Flight AA21, Gate B7, Departs 14:20'])
})

test('each change adds a newest-first entry to each strip, and a strip keeps four', () => {
  // Arrange
  const state = run([
    { type: 'change' },
    { type: 'change' },
    { type: 'change' },
    { type: 'change' },
    { type: 'change' },
  ])

  // Act
  const partial = state.spoken.partial

  // Assert
  expect(partial).toEqual(['B7', 'B4', 'A9', 'C2'])
  expect(state.spoken.atomic).toHaveLength(4)
})

test('in the chat a new line is read alone by the region that is not atomic and every line again by the atomic one', () => {
  // Arrange
  const state = run([{ type: 'example', example: 'chat' }, { type: 'change' }])

  // Act
  const partial = state.spoken.partial
  const atomic = state.spoken.atomic

  // Assert
  expect(partial).toEqual(['Jon: Is the bus here yet'])
  expect(atomic).toEqual(['Mara: I am at the gate, Jon: Is the bus here yet'])
})

test('the chat keeps its last four lines', () => {
  // Arrange
  const state = run([
    { type: 'example', example: 'chat' },
    { type: 'change' },
    { type: 'change' },
    { type: 'change' },
    { type: 'change' },
  ])

  // Act
  const lines = state.fragments.map((fragment) => fragment.value)

  // Assert
  expect(lines).toEqual([
    'Jon: Is the bus here yet',
    'Mara: Yes, at platform two',
    'Jon: See you there',
    'Mara: I am at the gate',
  ])
})

test('choosing an example starts it over and forgets what was said', () => {
  // Arrange
  const state = run([{ type: 'change' }, { type: 'example', example: 'chat' }])

  // Act
  const text = regionText(state.fragments)

  // Assert
  expect(text).toBe('Mara: I am at the gate')
  expect(state.spoken).toEqual({ partial: [], atomic: [] })
})

test('Reset puts the example back to its start', () => {
  // Arrange
  const state = run([{ type: 'change' }, { type: 'reset' }])

  // Act
  const text = regionText(state.fragments)

  // Assert
  expect(text).toBe('Flight AA21, Gate B4, Departs 14:20')
  expect(state.changes).toBe(0)
})

test('an announcement of a part that is not there is empty', () => {
  // Arrange
  const fragments = [{ label: 'Gate', value: 'B7' }]

  // Act
  const said = readAloud('partial', fragments, 3)

  // Assert
  expect(said).toBe('')
})
