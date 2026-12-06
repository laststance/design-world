import { expect, test } from 'vitest'

import {
  busyReducer,
  initialBusyModel,
  isRegionBusy,
  shouldFinish,
  skeletonRowCount,
  stateOf,
} from './busy-model.ts'
import type { BusyAction, BusyModel } from './busy-model.ts'

/**
 * Runs a list of events through the reducer from the state the page starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last event.
 */
function run(actions: readonly BusyAction[]): BusyModel {
  return actions.reduce(busyReducer, initialBusyModel())
}

/** Five rows arriving and then the end of the request. */
const WHOLE_LOAD: readonly BusyAction[] = [
  { type: 'load' },
  { type: 'row' },
  { type: 'row' },
  { type: 'row' },
  { type: 'row' },
  { type: 'row' },
  { type: 'finish' },
]

test('a page that has just started is not busy and has said nothing', () => {
  // Arrange
  const model = initialBusyModel()

  // Act
  const state = stateOf(model)

  // Assert
  expect(state).toBe('idle')
  expect(isRegionBusy(model)).toBe(false)
  expect(model.spoken).toEqual([])
})

test('while rows stream in under the flag the region is busy and nothing is read', () => {
  // Arrange
  const model = run([{ type: 'load' }, { type: 'row' }, { type: 'row' }])

  // Act
  const state = stateOf(model)

  // Assert
  expect(state).toBe('busy')
  expect(isRegionBusy(model)).toBe(true)
  expect(model.spoken).toEqual([])
})

test('a region whose flag comes down is read once, as one result, when the load ends', () => {
  // Arrange
  const model = run(WHOLE_LOAD)

  // Act
  const state = stateOf(model)

  // Assert
  expect(state).toBe('done')
  expect(isRegionBusy(model)).toBe(false)
  expect(model.spoken).toEqual([
    '5 results: Harbour tour, Lantern workshop, Rope knots class, Night market walk, Tea tasting',
  ])
})

test('a region with no flag is read a row at a time as each chunk arrives', () => {
  // Arrange
  const model = run([
    { type: 'marking', marking: 'none' },
    { type: 'load' },
    { type: 'row' },
    { type: 'row' },
    { type: 'row' },
  ])

  // Act
  const spoken = model.spoken

  // Assert
  expect(spoken).toEqual([
    'Harbour tour',
    'Lantern workshop',
    'Rope knots class',
  ])
})

test('a flag that is never taken down leaves the region silent for good, even for the error', () => {
  // Arrange
  const model = run([
    { type: 'marking', marking: 'stuck' },
    { type: 'outcome', outcome: 'fails' },
    { type: 'marking', marking: 'stuck' },
    { type: 'load' },
    { type: 'row' },
    { type: 'row' },
    { type: 'row' },
    { type: 'finish' },
  ])

  // Act
  const state = stateOf(model)

  // Assert
  expect(state).toBe('stuck')
  expect(isRegionBusy(model)).toBe(true)
  expect(model.spoken).toEqual([])
})

test('a failing request under a flag that is cleared is read once with its error', () => {
  // Arrange
  const model = run([
    { type: 'outcome', outcome: 'fails' },
    { type: 'load' },
    { type: 'row' },
    { type: 'row' },
    { type: 'row' },
    { type: 'finish' },
  ])

  // Act
  const spoken = model.spoken

  // Assert
  expect(model.phase).toBe('failed')
  expect(spoken).toEqual([
    '3 results: Harbour tour, Lantern workshop, Rope knots class',
    'Could not load the rest of the results.',
  ])
})

test('the request ends after the fifth row, or after the third when it is going to fail', () => {
  // Arrange
  const succeeding = run([
    { type: 'load' },
    { type: 'row' },
    { type: 'row' },
    { type: 'row' },
  ])
  const failing = run([
    { type: 'outcome', outcome: 'fails' },
    { type: 'load' },
    { type: 'row' },
    { type: 'row' },
    { type: 'row' },
  ])

  // Act
  const succeedingEnds = shouldFinish(succeeding)
  const failingEnds = shouldFinish(failing)

  // Assert
  expect(succeedingEnds).toBe(false)
  expect(failingEnds).toBe(true)
})

test('a new load starts again from no rows and nothing said', () => {
  // Arrange
  const model = run([...WHOLE_LOAD, { type: 'load' }])

  // Act
  const state = stateOf(model)

  // Assert
  expect(state).toBe('busy')
  expect(model.arrived).toBe(0)
  expect(model.spoken).toEqual([])
})

test('while a request runs there is one skeleton row for each row still to come, and none before, after or on failure', () => {
  // Arrange
  const loadedTwice = run([{ type: 'load' }, { type: 'row' }, { type: 'row' }])

  // Act
  const counts = {
    beforeLoad: skeletonRowCount(initialBusyModel()),
    justStarted: skeletonRowCount(run([{ type: 'load' }])),
    afterTwoRows: skeletonRowCount(loadedTwice),
    afterWholeLoad: skeletonRowCount(run(WHOLE_LOAD)),
    afterFailure: skeletonRowCount(
      run([
        { type: 'outcome', outcome: 'fails' },
        { type: 'load' },
        { type: 'row' },
        { type: 'row' },
        { type: 'row' },
        { type: 'finish' },
      ]),
    ),
  }

  // Assert
  expect(counts).toEqual({
    beforeLoad: 0,
    justStarted: 5,
    afterTwoRows: 3,
    afterWholeLoad: 0,
    afterFailure: 0,
  })
})
