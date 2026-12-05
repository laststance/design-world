import { expect, test } from 'vitest'

import {
  additiveReducer,
  canMove,
  clampPoint,
  demoDirectionsFor,
  describePoint,
  destinationOf,
  endOf,
  initialAdditiveState,
  jumpsOf,
  laneModesFor,
  pathOf,
  phaseOf,
  positionAt,
} from './additive-model.ts'
import type {
  AdditiveAction,
  AdditiveState,
  LaneModes,
  Press,
} from './additive-model.ts'

/** Both lanes animate: what a current browser with no request for less motion gets. */
const BOTH_RUN: LaneModes = { replace: 'replace', add: 'add' }

/** Both lanes cut: what reduced motion gets. */
const BOTH_CUT: LaneModes = { replace: 'cut', add: 'cut' }

/** The corner the series begin in. */
const CORNER = { x: 0, y: 0 }

/** Right at the start. */
const RIGHT_AT_START: Press = {
  id: 1,
  direction: 'right',
  atMs: 0,
  from: { x: 0, y: 0 },
  to: { x: 50, y: 0 },
}

/** Down 400 ms later, while the first move is still running. */
const DOWN_AT_400: Press = {
  id: 2,
  direction: 'down',
  atMs: 400,
  from: { x: 50, y: 0 },
  to: { x: 50, y: 50 },
}

/** The two presses the specimen's demo makes. */
const RIGHT_THEN_DOWN: readonly Press[] = [RIGHT_AT_START, DOWN_AT_400]

/**
 * Runs a list of actions through the reducer from the first state.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly AdditiveAction[]): AdditiveState {
  return actions.reduce(additiveReducer, initialAdditiveState())
}

test('reduced motion cuts both lanes, and so does a browser without Web Animations', () => {
  // Arrange
  const reduced = {
    canAnimate: true,
    hasComposite: true,
    isMotionReduced: true,
  }
  const noApi = {
    canAnimate: false,
    hasComposite: true,
    isMotionReduced: false,
  }

  // Act
  const modes = [laneModesFor(reduced), laneModesFor(noApi)]

  // Assert
  expect(modes).toEqual([BOTH_CUT, BOTH_CUT])
})

test('a browser with Web Animations but no composite add cuts only the Add lane', () => {
  // Arrange
  const facts = {
    canAnimate: true,
    hasComposite: false,
    isMotionReduced: false,
  }

  // Act
  const modes = laneModesFor(facts)

  // Assert
  expect(modes).toEqual({ replace: 'replace', add: 'cut' })
})

test('a current browser with no request for less motion runs both lanes', () => {
  // Arrange
  const facts = { canAnimate: true, hasComposite: true, isMotionReduced: false }

  // Act
  const modes = laneModesFor(facts)

  // Assert
  expect(modes).toEqual(BOTH_RUN)
})

test('a place outside the field is brought to its nearest edge', () => {
  // Arrange
  const places = [
    { x: 250, y: -10 },
    { x: -1, y: 140 },
    { x: 100, y: 50 },
  ]

  // Act
  const kept = places.map(clampPoint)

  // Assert
  expect(kept).toEqual([
    { x: 200, y: 0 },
    { x: 0, y: 100 },
    { x: 100, y: 50 },
  ])
})

test('a direction toward a wall cannot move the box and the others can', () => {
  // Arrange
  const corner = { x: 0, y: 0 }

  // Act
  const results = (['left', 'up', 'right', 'down'] as const).map((direction) =>
    canMove(corner, direction),
  )

  // Assert
  expect(results).toEqual([false, false, true, true])
})

test('the demo goes across and down from the corner and turns round at the far corner', () => {
  // Arrange
  const places = [
    { x: 0, y: 0 },
    { x: 200, y: 100 },
  ]

  // Act
  const demos = places.map(demoDirectionsFor)

  // Assert
  expect(demos).toEqual([
    ['right', 'down'],
    ['left', 'up'],
  ])
})

test('the first press of a series starts a move from the corner, and says one move is running in each lane', () => {
  // Arrange
  const actions: AdditiveAction[] = [
    { type: 'press', direction: 'right', nowMs: 5000, modes: BOTH_RUN },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.presses).toEqual([
    {
      id: 1,
      direction: 'right',
      atMs: 0,
      from: { x: 0, y: 0 },
      to: { x: 50, y: 0 },
    },
  ])
  expect(state.isRunning).toBe(true)
  expect(phaseOf(state)).toBe('one-move')
  expect(state.message).toBe(
    'Pressed Right. One move is running in each lane, ending at (50, 0).',
  )
})

test('a second press 400 ms in starts from the end of the first move, and the message says the Replace lane jumped 30 px', () => {
  // Arrange
  const actions: AdditiveAction[] = [
    { type: 'press', direction: 'right', nowMs: 5000, modes: BOTH_RUN },
    { type: 'press', direction: 'down', nowMs: 5400, modes: BOTH_RUN },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.presses[1]).toEqual({
    id: 2,
    direction: 'down',
    atMs: 400,
    from: { x: 50, y: 0 },
    to: { x: 50, y: 50 },
  })
  expect(phaseOf(state)).toBe('stacked')
  expect(state.message).toBe(
    'Pressed Down 400 ms in, while the last move was still running. The Replace lane jumped 30 px. The Add lane carried on.',
  )
})

test('with the Replace lane at the moment of a second press the box is drawn where the first move is going, 30 px ahead of where it was', () => {
  // Arrange
  const justBefore = 399.999

  // Act
  const before = positionAt('replace', CORNER, RIGHT_THEN_DOWN, justBefore)
  const after = positionAt('replace', CORNER, RIGHT_THEN_DOWN, 400)

  // Assert
  expect(before.x).toBeCloseTo(20, 1)
  expect(before.y).toBe(0)
  expect(after).toEqual({ x: 50, y: 0 })
})

test('with the Add lane the box at the moment of a second press is where it already was, and at 700 ms it has done 70 percent across and 30 percent down', () => {
  // Arrange
  const at400 = positionAt('add', CORNER, RIGHT_THEN_DOWN, 400)

  // Act
  const at700 = positionAt('add', CORNER, RIGHT_THEN_DOWN, 700)

  // Assert
  expect(at400).toEqual({ x: 20, y: 0 })
  expect(at700.x).toBeCloseTo(35, 5)
  expect(at700.y).toBeCloseTo(15, 5)
})

test('both lanes end at the same place once every move is over', () => {
  // Arrange
  const lastMs = endOf(RIGHT_THEN_DOWN)

  // Act
  const replaceEnd = positionAt('replace', CORNER, RIGHT_THEN_DOWN, lastMs)
  const addEnd = positionAt('add', CORNER, RIGHT_THEN_DOWN, lastMs)

  // Assert
  expect(lastMs).toBe(1400)
  expect(replaceEnd).toEqual({ x: 50, y: 50 })
  expect(addEnd).toEqual({ x: 50, y: 50 })
})

test('a lane that cuts has the box at the end of the newest move as soon as the move starts', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const atStart = positionAt('cut', CORNER, RIGHT_THEN_DOWN, 0)
  const atFirstMove = positionAt('cut', CORNER, RIGHT_THEN_DOWN, 200)
  const atSecondMove = positionAt('cut', CORNER, RIGHT_THEN_DOWN, 400)

  // Assert
  expect(atStart).toEqual({ x: 50, y: 0 })
  expect(atFirstMove).toEqual({ x: 50, y: 0 })
  expect(atSecondMove).toEqual({ x: 50, y: 50 })
})

test('before any press the box is where the series began', () => {
  // Arrange
  const origin = { x: 100, y: 50 }

  // Act
  const place = positionAt('add', origin, [], 300)

  // Assert
  expect(place).toEqual({ x: 100, y: 50 })
})

test('only the Replace lane jumps, once, 30 px at 400 ms', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const replace = jumpsOf('replace', CORNER, RIGHT_THEN_DOWN)
  const add = jumpsOf('add', CORNER, RIGHT_THEN_DOWN)
  const cut = jumpsOf('cut', CORNER, RIGHT_THEN_DOWN)

  // Assert
  expect(replace).toHaveLength(1)
  expect(replace[0]?.atMs).toBe(400)
  expect(replace[0]?.from.x).toBeCloseTo(20, 5)
  expect(replace[0]?.to).toEqual({ x: 50, y: 0 })
  expect(add).toEqual([])
  expect(cut).toEqual([])
})

test('a second press after the first move has ended makes no jump in any lane', () => {
  // Arrange
  const late: readonly Press[] = [
    RIGHT_AT_START,
    { ...DOWN_AT_400, atMs: 1000 },
  ]

  // Act
  const replace = jumpsOf('replace', CORNER, late)

  // Assert
  expect(replace).toEqual([])
})

test('the path of the Add lane never steps more than 2 px between two points, and the Replace path has one step of 31 px: the 30 px jump and one 1 px step of the clock', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const steps = (points: readonly { x: number; y: number }[]): number[] =>
    points
      .slice(1)
      .map((point, index) =>
        Math.hypot(
          point.x - (points[index]?.x ?? 0),
          point.y - (points[index]?.y ?? 0),
        ),
      )
  const addSteps = steps(pathOf('add', CORNER, RIGHT_THEN_DOWN))
  const replaceSteps = steps(pathOf('replace', CORNER, RIGHT_THEN_DOWN))

  // Assert
  expect(Math.max(...addSteps)).toBeLessThanOrEqual(2.01)
  expect(replaceSteps.filter((step) => step > 20)).toHaveLength(1)
  expect(Math.max(...replaceSteps)).toBeCloseTo(31, 5)
})

test('the paths of both lanes end on the same place, and a cut path joins the places the box was put at', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const replacePath = pathOf('replace', CORNER, RIGHT_THEN_DOWN)
  const addPath = pathOf('add', CORNER, RIGHT_THEN_DOWN)
  const cutPath = pathOf('cut', CORNER, RIGHT_THEN_DOWN)

  // Assert
  expect(replacePath.at(0)).toEqual({ x: 0, y: 0 })
  expect(replacePath.at(-1)).toEqual({ x: 50, y: 50 })
  expect(addPath.at(-1)).toEqual({ x: 50, y: 50 })
  expect(cutPath).toEqual([
    { x: 0, y: 0 },
    { x: 50, y: 0 },
    { x: 50, y: 50 },
  ])
})

test('a press at a wall changes nothing but the sentence', () => {
  // Arrange
  const actions: AdditiveAction[] = [
    { type: 'press', direction: 'left', nowMs: 100, modes: BOTH_RUN },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.presses).toEqual([])
  expect(state.isRunning).toBe(false)
  expect(state.message).toBe(
    'Left has nothing to move: the box is at the edge of the field.',
  )
})

test('with both lanes cut a press is never running, and the message says nothing moves', () => {
  // Arrange
  const actions: AdditiveAction[] = [
    { type: 'press', direction: 'right', nowMs: 100, modes: BOTH_CUT },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.isRunning).toBe(false)
  expect(phaseOf(state)).toBe('cut')
  expect(state.message).toBe(
    'Pressed Right. Both boxes went straight to (50, 0): nothing moves.',
  )
})

test('presses with both lanes cut join one series, so the road joins every place the boxes were put at', () => {
  // Arrange
  const actions: AdditiveAction[] = [
    { type: 'press', direction: 'right', nowMs: 100, modes: BOTH_CUT },
    { type: 'press', direction: 'down', nowMs: 5000, modes: BOTH_CUT },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.origin).toEqual({ x: 0, y: 0 })
  expect(state.presses).toHaveLength(2)
  expect(pathOf('cut', state.origin, state.presses)).toEqual([
    { x: 0, y: 0 },
    { x: 50, y: 0 },
    { x: 50, y: 50 },
  ])
})

test('without composite add the message says the Add lane cut while the Replace lane ran', () => {
  // Arrange
  const modes: LaneModes = { replace: 'replace', add: 'cut' }

  // Act
  const state = run([{ type: 'press', direction: 'right', nowMs: 100, modes }])

  // Assert
  expect(state.message).toBe(
    'Pressed Right. This browser has no composite add, so the Add lane cut to (50, 0) while the Replace lane ran.',
  )
  expect(state.isRunning).toBe(true)
})

test('the end of the newest move settles the series, and the end of an older move does not', () => {
  // Arrange
  const running = run([
    { type: 'press', direction: 'right', nowMs: 0, modes: BOTH_RUN },
    { type: 'press', direction: 'down', nowMs: 400, modes: BOTH_RUN },
  ])

  // Act
  const afterOlder = additiveReducer(running, { type: 'settled', pressId: 1 })
  const afterNewest = additiveReducer(running, { type: 'settled', pressId: 2 })

  // Assert
  expect(afterOlder.isRunning).toBe(true)
  expect(afterNewest.isRunning).toBe(false)
  expect(phaseOf(afterNewest)).toBe('settled')
})

test('a press after the series settled starts a new series from the place the last one ended at', () => {
  // Arrange
  const settled = additiveReducer(
    run([{ type: 'press', direction: 'right', nowMs: 0, modes: BOTH_RUN }]),
    { type: 'settled', pressId: 1 },
  )

  // Act
  const next = additiveReducer(settled, {
    type: 'press',
    direction: 'down',
    nowMs: 9000,
    modes: BOTH_RUN,
  })

  // Assert
  expect(next.origin).toEqual({ x: 50, y: 0 })
  expect(next.presses).toHaveLength(1)
  expect(next.presses[0]?.atMs).toBe(0)
  expect(next.presses[0]?.from).toEqual({ x: 50, y: 0 })
  expect(destinationOf(next.origin, next.presses)).toEqual({ x: 50, y: 50 })
})

test('reset puts both boxes back in the corner, counts the reset and keeps press numbers unique', () => {
  // Arrange
  const moved = run([
    { type: 'press', direction: 'right', nowMs: 0, modes: BOTH_RUN },
  ])

  // Act
  const reset = additiveReducer(moved, { type: 'reset' })
  const next = additiveReducer(reset, {
    type: 'press',
    direction: 'right',
    nowMs: 10,
    modes: BOTH_RUN,
  })

  // Assert
  expect(reset.presses).toEqual([])
  expect(reset.origin).toEqual({ x: 0, y: 0 })
  expect(reset.resetId).toBe(1)
  expect(reset.message).toBe('Both boxes are back in the corner.')
  expect(next.presses[0]?.id).toBe(2)
})

test('a place is read out in whole pixels', () => {
  // Arrange
  const place = { x: 34.6, y: 15.2 }

  // Act
  const words = describePoint(place)

  // Assert
  expect(words).toBe('(35, 15)')
})
