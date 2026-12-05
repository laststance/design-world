import { expect, test } from 'vitest'

import {
  clampValue,
  formatValue,
  initialOdometerState,
  odometerReducer,
  phaseOf,
  planColumns,
  randomValueOf,
  rollTransforms,
  transformAt,
} from './odometer-model.ts'
import type { OdometerAction, OdometerState } from './odometer-model.ts'

/**
 * Runs a list of actions through the reducer from a value at rest.
 *
 * @param start - The value the odometer starts at.
 * @param actions - What happens, in order.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The state after the last action.
 */
function run(
  start: number,
  actions: readonly OdometerAction[],
  isMotionReduced = false,
): OdometerState {
  return actions.reduce(
    odometerReducer,
    initialOdometerState(start, isMotionReduced),
  )
}

test('a value is kept to whole numbers from zero to nine million nine hundred ninety-nine thousand nine hundred ninety-nine', () => {
  // Arrange
  const values = [12_345_678, -4, 12.9, Number.NaN, 0, 9_999_999]

  // Act
  const kept = values.map(clampValue)

  // Assert
  expect(kept).toEqual([9_999_999, 0, 12, 0, 0, 9_999_999])
})

test('a value is written with a comma between each group of three digits', () => {
  // Arrange
  const values = [0, 999, 1000, 1248, 9_999_999]

  // Act
  const written = values.map(formatValue)

  // Assert
  expect(written).toEqual(['0', '999', '1,000', '1,248', '9,999,999'])
})

test('the random value takes its number of digits from the first draw and the digits from the second', () => {
  // Arrange
  const draws = [0.5, 0.5]
  const random = (): number => draws.shift() ?? 0

  // Act
  const value = randomValueOf(random)

  // Assert
  expect(value).toBe(5000)
})

test('the random value never leaves the range, even for the highest draws', () => {
  // Arrange
  const highest = (): number => 0.999_999_999

  // Act
  const value = randomValueOf(highest)

  // Assert
  expect(value).toBe(9_999_999)
})

test('pressing plus one starts a roll up from the old value, and says so', () => {
  // Arrange
  const state = run(1248, [{ type: 'set', value: 1249 }])

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('rolling-up')
  expect(state.previous).toBe(1248)
  expect(state.isRolling).toBe(true)
  expect(state.message).toBe('Rolled up to 1,249.')
})

test('a lower value starts a roll down', () => {
  // Arrange
  const state = run(1248, [{ type: 'set', value: 1247 }])

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('rolling-down')
  expect(state.message).toBe('Rolled down to 1,247.')
})

test('a number that grows a place names the roll Digit added', () => {
  // Arrange
  const state = run(999, [{ type: 'set', value: 1000 }])

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('digit-added')
})

test('a number that shrinks a place names the roll Digit removed', () => {
  // Arrange
  const state = run(1000, [{ type: 'set', value: 999 }])

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('digit-removed')
})

test('the end of the roll returns the odometer to rest on the new value', () => {
  // Arrange
  const rolling = run(8, [{ type: 'set', value: 9 }])

  // Act
  const rested = odometerReducer(rolling, { type: 'settled', rollId: 1 })

  // Assert
  expect(rested.isRolling).toBe(false)
  expect(rested.previous).toBe(9)
  expect(phaseOf(rested)).toBe('idle')
})

test('the end of an older roll does not stop a newer one', () => {
  // Arrange
  const rolling = run(8, [
    { type: 'set', value: 9 },
    { type: 'set', value: 10 },
  ])

  // Act
  const after = odometerReducer(rolling, { type: 'settled', rollId: 1 })

  // Assert
  expect(after).toBe(rolling)
  expect(after.rollId).toBe(2)
  expect(after.previous).toBe(9)
})

test('a press that asks for the value already shown rolls nothing and says which value it is', () => {
  // Arrange
  const state = initialOdometerState(1248, false)

  // Act
  const after = odometerReducer(state, { type: 'set', value: 1248 })

  // Assert
  expect(after.isRolling).toBe(false)
  expect(after.rollId).toBe(0)
  expect(after.message).toBe('Nothing changed: it already shows 1,248.')
})

test('more than the highest value, asked at the highest value, says it is the highest', () => {
  // Arrange
  const state = initialOdometerState(9_999_999, false)

  // Act
  const after = odometerReducer(state, { type: 'set', value: 10_000_009 })

  // Assert
  expect(after.message).toBe('Nothing changed: 9,999,999 is the highest value.')
  expect(phaseOf(after)).toBe('at-maximum')
})

test('less than zero, asked at zero, says that zero is the lowest', () => {
  // Arrange
  const state = initialOdometerState(0, false)

  // Act
  const after = odometerReducer(state, { type: 'set', value: -1 })

  // Assert
  expect(after.message).toBe('Nothing changed: 0 is the lowest value.')
  expect(phaseOf(after)).toBe('at-zero')
})

test('a value past the top is held at the top, and the roll goes there', () => {
  // Arrange
  const state = initialOdometerState(9_999_995, false)

  // Act
  const after = odometerReducer(state, { type: 'set', value: 10_000_005 })

  // Assert
  expect(after.value).toBe(9_999_999)
  expect(after.isRolling).toBe(true)
})

test('an empty field asks for nothing, and a typed number asks for that value', () => {
  // Arrange
  const state = initialOdometerState(50, false)

  // Act
  const emptied = odometerReducer(state, { type: 'field', value: null })
  const typed = odometerReducer(state, { type: 'field', value: 504 })

  // Assert
  expect(emptied).toBe(state)
  expect(typed.value).toBe(504)
  expect(typed.isRolling).toBe(true)
})

test('with less motion asked for, the digits change at once and no roll starts', () => {
  // Arrange
  const state = run(1248, [{ type: 'set', value: 1249 }], true)

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(state.value).toBe(1249)
  expect(state.previous).toBe(1249)
  expect(state.isRolling).toBe(false)
  expect(phase).toBe('idle')
  expect(state.message).toBe('Changed to 1,249 at once, with no roll.')
})

test('asking for less motion in the middle of a roll ends the roll, and asking for motion again leaves the odometer as it is', () => {
  // Arrange
  const rolling = run(8, [{ type: 'set', value: 9 }])

  // Act
  const reduced = odometerReducer(rolling, { type: 'motion', isReduced: true })
  const motionBack = odometerReducer(reduced, {
    type: 'motion',
    isReduced: false,
  })

  // Assert
  expect(reduced.isRolling).toBe(false)
  expect(reduced.previous).toBe(9)
  expect(motionBack.isMotionReduced).toBe(false)
  expect(motionBack.isRolling).toBe(false)
})

test('at rest the two ends of the range have names of their own and every other value is Idle', () => {
  // Arrange
  const values = [0, 1248, 9_999_999]

  // Act
  const phases = values.map((value) =>
    phaseOf(initialOdometerState(value, false)),
  )

  // Assert
  expect(phases).toEqual(['at-zero', 'idle', 'at-maximum'])
})

test('at rest each column holds its digit alone, with a comma after every third', () => {
  // Arrange
  const value = 1248

  // Act
  const columns = planColumns(value, value, false)

  // Assert
  expect(columns.map((column) => column.cells)).toEqual([
    ['1'],
    ['2'],
    ['4'],
    ['8'],
  ])
  expect(columns.map((column) => column.hasSeparator)).toEqual([
    true,
    false,
    false,
    false,
  ])
  expect(columns.map((column) => column.direction)).toEqual([
    null,
    null,
    null,
    null,
  ])
})

test('only the ones digit rolls when 1,248 becomes 1,249: from 8 up to 9', () => {
  // Arrange
  const from = 1248

  // Act
  const columns = planColumns(from, 1249, true)

  // Assert
  expect(columns.map((column) => column.direction)).toEqual([
    null,
    null,
    null,
    'up',
  ])
  expect(columns[3]).toMatchObject({
    cells: ['8', '9'],
    startIndex: 0,
    endIndex: 1,
  })
})

test('a digit that rolls down shows its cells the other way round, so that the new digit comes from above', () => {
  // Arrange
  const from = 1248

  // Act
  const columns = planColumns(from, 1245, true)

  // Assert
  expect(columns[3]).toMatchObject({
    cells: ['5', '6', '7', '8'],
    startIndex: 3,
    endIndex: 0,
    direction: 'down',
  })
})

test('a carry such as 1,999 to 2,000 rolls every digit that changes, each from 9 to 0 or from 1 to 2', () => {
  // Arrange
  const from = 1999

  // Act
  const columns = planColumns(from, 2000, true)

  // Assert
  expect(columns.map((column) => column.cells)).toEqual([
    ['1', '2'],
    ['9', '0'],
    ['9', '0'],
    ['9', '0'],
  ])
  expect(columns.every((column) => column.direction === 'up')).toBe(true)
})

test('a digit that goes from 9 up rolls through 0 and does not run back through the digits', () => {
  // Arrange
  const from = 19

  // Act
  const columns = planColumns(from, 21, true)

  // Assert
  expect(columns[1]?.cells).toEqual(['9', '0', '1'])
})

test('a digit that goes down from 0 wraps to 9', () => {
  // Arrange
  const from = 20

  // Act
  const columns = planColumns(from, 19, true)

  // Assert
  expect(columns[1]).toMatchObject({
    cells: ['9', '0'],
    startIndex: 1,
    endIndex: 0,
    direction: 'down',
  })
})

test('a number that grows a place adds a column that rolls in from a blank cell', () => {
  // Arrange
  const from = 999

  // Act
  const columns = planColumns(from, 1000, true)

  // Assert
  expect(columns).toHaveLength(4)
  expect(columns[0]).toMatchObject({
    cells: ['', '1'],
    isNew: true,
    isLeaving: false,
    hasSeparator: true,
    direction: 'up',
  })
})

test('a number that shrinks a place keeps its leaving column until the roll is over, rolling out to a blank cell', () => {
  // Arrange
  const from = 1000

  // Act
  const columns = planColumns(from, 999, true)

  // Assert
  expect(columns).toHaveLength(4)
  expect(columns[0]).toMatchObject({
    cells: ['', '1'],
    startIndex: 1,
    endIndex: 0,
    isNew: false,
    isLeaving: true,
    direction: 'down',
  })
})

test('after the roll the plan holds only the columns of the new number', () => {
  // Arrange
  const value = 999

  // Act
  const columns = planColumns(1000, value, false)

  // Assert
  expect(columns).toHaveLength(3)
  expect(columns.map((column) => column.key)).toEqual([
    'place-2',
    'place-1',
    'place-0',
  ])
})

test('a reel is moved by the height of a cell for each step, in em', () => {
  // Arrange
  const column = { startIndex: 0, endIndex: 3 }

  // Act
  const transforms = rollTransforms(column)

  // Assert
  expect(transforms).toEqual({
    from: 'translateY(-0em)',
    to: 'translateY(-3.3em)',
  })
  expect(transformAt(0.5)).toBe('translateY(-0.55em)')
})
