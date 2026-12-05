import { expect, test } from 'vitest'

import {
  ANGLE_COUNT,
  DISTANCE_KEYS,
  ROUND_SIZE,
  SIZE_KEYS,
  START_CENTRE,
  START_UNITS,
  conditionAt,
  conditionLabel,
  describeRun,
  difficultyOf,
  fitLine,
  fittsReducer,
  formatBits,
  formatMilliseconds,
  indexOfDifficulty,
  initialFittsState,
  inputKindOf,
  placeTarget,
  positionOnBoard,
  statusLine,
  summariseCells,
} from './fitts-model.ts'
import type {
  Condition,
  FittsAction,
  FittsState,
  InputKind,
  Press,
} from './fitts-model.ts'

/**
 * Runs a list of actions through the reducer from the state the specimen starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly FittsAction[]): FittsState {
  return actions.reduce(fittsReducer, initialFittsState())
}

/**
 * Makes one finished press for the tests of the summaries.
 *
 * @param condition - The target pressed.
 * @param timeMs - How long the press took.
 * @param input - How it was pressed.
 * @returns The press.
 */
function pressOf(
  condition: Condition,
  timeMs: number,
  input: InputKind = 'pointer',
): Press {
  return { number: 1, condition, input, timeMs, misses: 0 }
}

test('the index of difficulty is the base-2 logarithm of twice the distance over the width, as NN/g and vocab.design write it', () => {
  // Arrange
  const distance = 48
  const width = 24

  // Act
  const bits = indexOfDifficulty(distance, width)

  // Assert
  expect(bits).toBe(2)
})

test('the nine targets have the indexes of difficulty of their size and distance, a wider one easier and a farther one harder', () => {
  // Arrange
  const conditions: Condition[] = SIZE_KEYS.flatMap((size) =>
    DISTANCE_KEYS.map((distance) => ({ size, distance })),
  )

  // Act
  const written = conditions.map(
    (condition) =>
      `${condition.size}-${condition.distance} ${difficultyOf(condition).toFixed(1)}`,
  )

  // Assert
  expect(written).toEqual([
    'small-near 2.0',
    'small-middle 2.9',
    'small-far 3.5',
    'medium-near 1.4',
    'medium-middle 2.3',
    'medium-far 2.8',
    'large-near 0.8',
    'large-middle 1.7',
    'large-far 2.3',
  ])
})

test('a bit count is written with one decimal and a time with a thousands separator', () => {
  // Arrange
  const bits = 3.4739
  const milliseconds = 1204.4

  // Act
  const writtenBits = formatBits(bits)
  const writtenTime = formatMilliseconds(milliseconds)

  // Assert
  expect(writtenBits).toBe('3.5 bits')
  expect(writtenTime).toBe('1,204 ms')
})

test('a round holds every size at every distance once, and the tenth target starts the next round with the first', () => {
  // Arrange
  const firstRound = Array.from({ length: ROUND_SIZE }, (_, index) =>
    conditionAt(index),
  )

  // Act
  const names = new Set(firstRound.map(conditionLabel))

  // Assert
  expect(names.size).toBe(9)
  expect(conditionAt(9)).toEqual({ size: 'medium', distance: 'middle' })
  expect(conditionAt(10)).toEqual({ size: 'small', distance: 'far' })
})

test('no two targets in a row of a round share a size or a distance, so the reader cannot guess the next one', () => {
  // Arrange
  const round = Array.from({ length: ROUND_SIZE }, (_, index) =>
    conditionAt(index),
  )

  // Act
  const pairs = round
    .slice(1)
    .map((condition, index) => [round[index], condition] as const)

  // Assert
  for (const [before, after] of pairs) {
    expect(
      before?.size === after.size && before.distance === after.distance,
    ).toBe(false)
  }
})

test('every target at every direction stays on the board and clears the Start button', () => {
  // Arrange
  const startHalf = START_UNITS / 2
  const conditions = SIZE_KEYS.flatMap((size) =>
    DISTANCE_KEYS.map((distance) => ({ size, distance })),
  )

  // Act
  const problems: string[] = []
  // Every condition is placed in every direction
  for (const condition of conditions) {
    // Each direction has its own place
    for (let angle = 0; angle < ANGLE_COUNT; angle += 1) {
      const place = placeTarget(condition, angle)
      const half = place.width / 2
      // The target must lie inside the board
      if (
        place.x - half < 0 ||
        place.x + half > 100 ||
        place.y - half < 0 ||
        place.y + half > 100
      ) {
        problems.push(
          `${conditionLabel(condition)} at direction ${angle} leaves the board`,
        )
      }
      // The target's box must not overlap the Start button's box
      const overlapsX = Math.abs(place.x - START_CENTRE.x) < half + startHalf
      const overlapsY = Math.abs(place.y - START_CENTRE.y) < half + startHalf
      // A target that overlaps the Start button is a fault
      if (overlapsX && overlapsY) {
        problems.push(
          `${conditionLabel(condition)} at direction ${angle} covers Start`,
        )
      }
    }
  }

  // Assert
  expect(problems).toEqual([])
})

test('a target stands the distance of its condition from the centre of Start', () => {
  // Arrange
  const condition: Condition = { size: 'large', distance: 'near' }

  // Act
  const place = placeTarget(condition, 0)

  // Assert
  expect(place.x).toBeCloseTo(50, 6)
  expect(place.y).toBeCloseTo(64, 6)
  expect(place.width).toBe(30)
})

test('a finger is touch and a mouse, a pen or anything else is a pointer', () => {
  // Arrange
  const types = ['touch', 'mouse', 'pen', '']

  // Act
  const kinds = types.map(inputKindOf)

  // Assert
  expect(kinds).toEqual(['touch', 'pointer', 'pointer', 'pointer'])
})

test('a press on the screen becomes a place on the board in board units, and a board with no size is the centre', () => {
  // Arrange
  const board = { left: 100, top: 10, width: 200, height: 200 }
  const hidden = { left: 0, top: 0, width: 0, height: 0 }

  // Act
  const onBoard = positionOnBoard(150, 60, board)
  const onHidden = positionOnBoard(150, 60, hidden)

  // Assert
  expect(onBoard).toEqual({ x: 25, y: 25 })
  expect(onHidden).toEqual({ x: 50, y: 50 })
})

test('Start shows the first target of the round and starts its clock', () => {
  // Arrange
  const actions: FittsAction[] = [{ type: 'start', at: 1000 }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('target-shown')
  expect(state.active?.condition).toEqual({
    size: 'medium',
    distance: 'middle',
  })
  expect(state.active?.shownAt).toBe(1000)
})

test('pressing the target records the time from the moment it showed, and the next Start brings the next target', () => {
  // Arrange
  const actions: FittsAction[] = [
    { type: 'start', at: 1000 },
    { type: 'press', at: 1640, input: 'pointer' },
    { type: 'start', at: 2000 },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.presses).toEqual([
    {
      number: 1,
      condition: { size: 'medium', distance: 'middle' },
      input: 'pointer',
      timeMs: 640,
      misses: 0,
    },
  ])
  expect(state.active?.condition).toEqual({ size: 'small', distance: 'far' })
})

test('a press right after the hit is the phase Hit and the ninth press ends the round with Finished', () => {
  // Arrange
  const oneTrial: FittsAction[] = [
    { type: 'start', at: 0 },
    { type: 'press', at: 500, input: 'keyboard' },
  ]
  const eightMore = Array.from({ length: 8 }, (): FittsAction[] => [
    { type: 'start', at: 0 },
    { type: 'press', at: 500, input: 'keyboard' },
  ]).flat()

  // Act
  const afterOne = run(oneTrial)
  const afterNine = run([...oneTrial, ...eightMore])

  // Assert
  expect(afterOne.phase).toBe('hit')
  expect(afterNine.phase).toBe('finished')
  expect(afterNine.presses).toHaveLength(9)
})

test('a miss keeps the target and the clock, remembers where it landed and is counted in the press that follows', () => {
  // Arrange
  const actions: FittsAction[] = [
    { type: 'start', at: 100 },
    { type: 'miss', x: 20, y: 30 },
    { type: 'miss', x: 25, y: 35 },
    { type: 'press', at: 900, input: 'touch' },
  ]

  // Act
  const afterMisses = run(actions.slice(0, 3))
  const afterPress = run(actions)

  // Assert
  expect(afterMisses.phase).toBe('miss')
  expect(afterMisses.active?.misses).toBe(2)
  expect(afterMisses.active?.lastMiss).toEqual({ x: 25, y: 35 })
  expect(afterPress.presses.at(0)?.misses).toBe(2)
  expect(afterPress.presses.at(0)?.timeMs).toBe(800)
})

test('a press, a miss and a second Start with no target to press, or with a target already on show, change nothing', () => {
  // Arrange
  const idle = initialFittsState()
  const running = run([{ type: 'start', at: 0 }])

  // Act
  const pressWithNoTarget = fittsReducer(idle, {
    type: 'press',
    at: 5,
    input: 'pointer',
  })
  const missWithNoTarget = fittsReducer(idle, { type: 'miss', x: 1, y: 1 })
  const startAgain = fittsReducer(running, { type: 'start', at: 50 })

  // Assert
  expect(pressWithNoTarget).toBe(idle)
  expect(missWithNoTarget).toBe(idle)
  expect(startAgain).toBe(running)
})

test('Reset clears the presses and the target and names the phase Reset', () => {
  // Arrange
  const state = run([
    { type: 'start', at: 0 },
    { type: 'press', at: 400, input: 'pointer' },
    { type: 'start', at: 500 },
    { type: 'reset' },
  ])

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('reset')
  expect(state.presses).toEqual([])
  expect(state.active).toBeNull()
})

test('the status line says what to do in every phase', () => {
  // Arrange
  const waiting = initialFittsState()
  const shown = run([{ type: 'start', at: 0 }])
  const missed = run([
    { type: 'start', at: 0 },
    { type: 'miss', x: 1, y: 1 },
  ])
  const hit = run([
    { type: 'start', at: 0 },
    { type: 'press', at: 612, input: 'pointer' },
  ])
  const reset = run([{ type: 'reset' }])

  // Act
  const lines = [waiting, shown, missed, hit, reset].map(statusLine)

  // Assert
  expect(lines).toEqual([
    'Press Start. Next: Medium target, middle, 2.3 bits.',
    'Press the highlighted target: medium target, middle, 2.3 bits.',
    'Missed 1 time. The clock keeps running: press the target.',
    'Hit in 612 ms (medium target, middle, mouse or pen). Press Start for the next target.',
    'Cleared. Press Start. Next: Medium target, middle, 2.3 bits.',
  ])
})

test('the status line after the ninth press says the round is done', () => {
  // Arrange
  const trial: FittsAction[] = [
    { type: 'start', at: 0 },
    { type: 'press', at: 300, input: 'pointer' },
  ]
  const state = run(Array.from({ length: 9 }, () => trial).flat())

  // Act
  const line = statusLine(state)

  // Assert
  expect(line).toBe(
    'Round of 9 done. Your results are below. Press Start for another round.',
  )
})

test('the table keeps a way of pressing apart from the others and averages the presses of one target', () => {
  // Arrange
  const target: Condition = { size: 'small', distance: 'near' }
  const presses = [
    pressOf(target, 800, 'pointer'),
    pressOf(target, 600, 'pointer'),
    pressOf(target, 300, 'keyboard'),
  ]

  // Act
  const pointerCells = summariseCells(presses, 'pointer')
  const keyboardCells = summariseCells(presses, 'keyboard')
  const touchCells = summariseCells(presses, 'touch')

  // Assert
  expect(pointerCells).toHaveLength(9)
  expect(pointerCells[0]?.meanMs).toBe(700)
  expect(pointerCells[0]?.count).toBe(2)
  expect(keyboardCells[0]?.meanMs).toBe(300)
  expect(touchCells.every((cell) => cell.meanMs === null)).toBe(true)
})

test('a run needs two different targets before it can say which was fastest and which slowest', () => {
  // Arrange
  const only = [pressOf({ size: 'small', distance: 'near' }, 700)]
  const two = [...only, pressOf({ size: 'large', distance: 'near' }, 450)]

  // Act
  const withOne = describeRun(only, 'pointer')
  const withTwo = describeRun(two, 'pointer')

  // Assert
  expect(withOne).toBeNull()
  expect(withTwo?.fastest.condition).toEqual({
    size: 'large',
    distance: 'near',
  })
  expect(withTwo?.slowest.condition).toEqual({
    size: 'small',
    distance: 'near',
  })
  expect(withTwo?.millisecondsPerBit).toBeNull()
})

test('with four or more presses the run says how many milliseconds each extra bit cost the reader', () => {
  // Arrange
  const presses = [
    pressOf({ size: 'large', distance: 'near' }, 400),
    pressOf({ size: 'medium', distance: 'near' }, 500),
    pressOf({ size: 'small', distance: 'near' }, 600),
    pressOf({ size: 'small', distance: 'far' }, 700),
  ]

  // Act
  const summary = describeRun(presses, 'pointer')

  // Assert
  expect(summary?.millisecondsPerBit).toBeGreaterThan(0)
  expect(summary?.fastest.condition).toEqual({
    size: 'large',
    distance: 'near',
  })
  expect(summary?.slowest.condition).toEqual({ size: 'small', distance: 'far' })
})

test('a line fitted through four points on one line gives that line, and fewer points or one difficulty give none', () => {
  // Arrange
  const onALine = [1, 2, 3, 4].map((bits) => ({
    bits,
    timeMs: 300 + 100 * bits,
  }))
  const tooFew = onALine.slice(0, 3)
  const sameDifficulty = [400, 500, 600, 700].map((timeMs) => ({
    bits: 2,
    timeMs,
  }))

  // Act
  const line = fitLine(onALine)

  // Assert
  expect(line?.intercept).toBeCloseTo(300, 6)
  expect(line?.slope).toBeCloseTo(100, 6)
  expect(fitLine(tooFew)).toBeNull()
  expect(fitLine(sameDifficulty)).toBeNull()
})
