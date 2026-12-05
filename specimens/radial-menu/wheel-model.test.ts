import { expect, test } from 'vitest'

import {
  actionForKey,
  initialWheelState,
  itemsOf,
  positionOf,
  wheelReducer,
} from './wheel-model.ts'
import type { WheelAction, WheelState } from './wheel-model.ts'

/**
 * Applies actions one after the other, as the specimen's reducer receives them.
 *
 * @param actions - The actions, in order.
 * @param from - The state to start from.
 * @returns The state after the last action.
 */
function run(
  actions: readonly WheelAction[],
  from: WheelState = initialWheelState(false),
): WheelState {
  return actions.reduce(wheelReducer, from)
}

test('a full circle holds six items, a half circle four and a quarter circle three', () => {
  // Arrange
  // Act
  const counts = [
    itemsOf('full').length,
    itemsOf('half').length,
    itemsOf('quarter').length,
  ]

  // Assert
  expect(counts).toEqual([6, 4, 3])
})

test('the first item of the full circle stands straight above the centre and the next a sixth of a turn clockwise', () => {
  // Arrange
  // Act
  const first = positionOf('full', 0)
  const second = positionOf('full', 1)

  // Assert
  expect(first).toEqual({ x: 0, y: -112 })
  expect(second).toEqual({ x: 97, y: -56 })
})

test('the half circle runs from the left edge to the right edge over the top', () => {
  // Arrange
  // Act
  const places = [0, 1, 2, 3].map((index) => positionOf('half', index))

  // Assert
  expect(places).toEqual([
    { x: -120, y: 0 },
    { x: -60, y: -103.9 },
    { x: 60, y: -103.9 },
    { x: 120, y: 0 },
  ])
})

test('the quarter circle runs from the top to the right', () => {
  // Arrange
  // Act
  const places = [0, 1, 2].map((index) => positionOf('quarter', index))

  // Assert
  expect(places).toEqual([
    { x: 0, y: -120 },
    { x: 84.9, y: -84.9 },
    { x: 120, y: 0 },
  ])
})

test('no two items of any arc are close enough to touch, so each stays at least 44 px tall and apart', () => {
  // Arrange
  const arcs = ['full', 'half', 'quarter'] as const

  // Act
  const overlaps = arcs.flatMap((arc) => {
    const places = itemsOf(arc).map((_, index) => positionOf(arc, index))
    return places.flatMap((a, indexA) =>
      places.slice(indexA + 1).filter(
        // Two 80 by 44 px items overlap when both of their offsets are inside the item's size
        (b) => Math.abs(a.x - b.x) < 80 && Math.abs(a.y - b.y) < 44,
      ),
    )
  })

  // Assert
  expect(overlaps).toEqual([])
})

test('opening starts the keys on the first item and toggling again closes the wheel', () => {
  // Arrange
  // Act
  const open = run([{ type: 'toggle' }, { type: 'move', by: 2 }])
  const reopened = run([
    { type: 'toggle' },
    { type: 'toggle' },
    { type: 'toggle' },
  ])

  // Assert
  expect(open.isOpen).toBe(true)
  expect(open.active).toBe(2)
  expect(reopened.isOpen).toBe(true)
  expect(reopened.active).toBe(0)
})

test('the arrow keys go round the circle: past the last item they come back to the first and before the first to the last', () => {
  // Arrange
  const open = run([{ type: 'toggle' }])

  // Act
  const forward = run(
    Array.from({ length: 6 }, () => ({ type: 'move', by: 1 }) as const),
    open,
  )
  const back = run([{ type: 'move', by: -1 }], open)

  // Assert
  expect(forward.active).toBe(0)
  expect(back.active).toBe(5)
})

test('Home and End jump to the first and the last item of the arc', () => {
  // Arrange
  const open = run([{ type: 'toggle' }, { type: 'arc', arc: 'half' }])

  // Act
  const last = wheelReducer(open, { type: 'jump', to: 'last' })
  const first = wheelReducer(last, { type: 'jump', to: 'first' })

  // Assert
  expect(last.active).toBe(3)
  expect(first.active).toBe(0)
})

test('choosing an item closes the wheel and remembers the choice', () => {
  // Arrange
  const open = run([{ type: 'toggle' }])

  // Act
  const chosen = wheelReducer(open, { type: 'choose', id: 'fill' })

  // Assert
  expect(chosen.isOpen).toBe(false)
  expect(chosen.chosenId).toBe('fill')
})

test('changing the arc puts the keys back on the first item', () => {
  // Arrange
  const moved = run([{ type: 'toggle' }, { type: 'move', by: 3 }])

  // Act
  const changed = wheelReducer(moved, { type: 'arc', arc: 'quarter' })

  // Assert
  expect(changed.arc).toBe('quarter')
  expect(changed.active).toBe(0)
})

test('each key the wheel uses maps to its action and any other key to none', () => {
  // Arrange
  // Act
  const actions = [
    'ArrowRight',
    'ArrowDown',
    'ArrowLeft',
    'ArrowUp',
    'Home',
    'End',
    'Escape',
    'a',
  ].map((key) => actionForKey(key))

  // Assert
  expect(actions).toEqual([
    { type: 'move', by: 1 },
    { type: 'move', by: 1 },
    { type: 'move', by: -1 },
    { type: 'move', by: -1 },
    { type: 'jump', to: 'first' },
    { type: 'jump', to: 'last' },
    { type: 'close' },
    null,
  ])
})
