import { expect, test } from 'vitest'

import {
  initialListState,
  keyActionFor,
  listReducer,
  moveId,
  placeWords,
  possibleMessages,
  targetIndexAt,
} from './list-model.ts'
import type { Held } from './list-model.ts'

const KEYBOARD_HELD: Held = {
  id: 'invoice',
  fromIndex: 1,
  targetIndex: 1,
  by: 'keyboard',
}

test('a task moves to another place and the others keep their order', () => {
  // Arrange
  const order = ['a', 'b', 'c', 'd']

  // Act
  const forward = moveId(order, 0, 2)
  const backward = moveId(order, 3, 1)

  // Assert
  expect(forward).toEqual(['b', 'c', 'a', 'd'])
  expect(backward).toEqual(['a', 'd', 'b', 'c'])
})

test('an index outside the list moves nothing', () => {
  // Arrange
  const order = ['a', 'b']

  // Act
  const result = moveId(order, 5, 0)

  // Assert
  expect(result).toEqual(['a', 'b'])
})

test('the places are said as a number of the total, with the two ends named', () => {
  // Arrange
  const total = 4

  // Act
  const places = [0, 1, 2, 3].map((index) => placeWords(index, total))

  // Assert
  expect(places).toEqual([
    '1 of 4, the first place',
    '2 of 4',
    '3 of 4',
    '4 of 4, the last place',
  ])
})

test('the pointer lands among the other tasks by the number of middles above it', () => {
  // Arrange
  const middles = [20, 80, 140]

  // Act
  const places = [5, 50, 100, 500].map((pointerY) =>
    targetIndexAt(middles, pointerY),
  )

  // Assert
  expect(places).toEqual([0, 1, 2, 3])
})

test('a pointer lifts a task without a long sentence, and the first state says nothing moved', () => {
  // Arrange
  const first = initialListState()

  // Act
  const lifted = listReducer(first, {
    type: 'grab',
    id: 'invoice',
    by: 'pointer',
  })

  // Assert
  expect(first.message).toBe('Nothing moved yet.')
  expect(lifted.message).toBe('Send invoice picked up.')
  expect(lifted.held).toEqual({
    id: 'invoice',
    fromIndex: 1,
    targetIndex: 1,
    by: 'pointer',
  })
})

test('the keyboard lifts a task and the sentence says how to move it', () => {
  // Arrange
  const first = initialListState()

  // Act
  const lifted = listReducer(first, {
    type: 'grab',
    id: 'invoice',
    by: 'keyboard',
  })

  // Assert
  expect(lifted.message).toBe(
    'Send invoice picked up at 2 of 4. Press the Up and Down arrows to move it, Space to drop it, Escape to put it back.',
  )
})

test('lifting an id the list does not hold lifts nothing', () => {
  // Arrange
  const first = initialListState()

  // Act
  const result = listReducer(first, {
    type: 'grab',
    id: 'nothing',
    by: 'pointer',
  })

  // Assert
  expect(result).toBe(first)
})

test('aiming holds the place inside the list and the keyboard hears where the task would land', () => {
  // Arrange
  const lifted = listReducer(initialListState(), {
    type: 'grab',
    id: 'invoice',
    by: 'keyboard',
  })

  // Act
  const past = listReducer(lifted, { type: 'aim', targetIndex: 9 })
  const before = listReducer(lifted, { type: 'aim', targetIndex: -3 })

  // Assert
  expect(past.held?.targetIndex).toBe(3)
  expect(past.message).toBe(
    'Send invoice at 4 of 4, the last place. Press Space to drop it.',
  )
  expect(before.held?.targetIndex).toBe(0)
})

test('a drop at a new place moves the task, says where it landed and keeps the order before it', () => {
  // Arrange
  const lifted = listReducer(initialListState(), {
    type: 'grab',
    id: 'invoice',
    by: 'pointer',
  })
  const aimed = listReducer(lifted, { type: 'aim', targetIndex: 3 })

  // Act
  const dropped = listReducer(aimed, { type: 'drop' })

  // Assert
  expect(dropped.order).toEqual(['brief', 'files', 'demo', 'invoice'])
  expect(dropped.message).toBe('Send invoice moved to 4 of 4, the last place.')
  expect(dropped.droppedId).toBe('invoice')
  expect(dropped.before).toEqual(['brief', 'invoice', 'files', 'demo'])
  expect(dropped.held).toBeNull()
})

test('a drop where the task came from changes nothing and says it stays', () => {
  // Arrange
  const lifted = listReducer(initialListState(), {
    type: 'grab',
    id: 'brief',
    by: 'pointer',
  })

  // Act
  const dropped = listReducer(lifted, { type: 'drop' })

  // Assert
  expect(dropped.order).toEqual(['brief', 'invoice', 'files', 'demo'])
  expect(dropped.message).toBe(
    'Draft the brief stays at 1 of 4, the first place.',
  )
  expect(dropped.before).toBeNull()
})

test('putting a task back leaves the order and says where it is', () => {
  // Arrange
  const lifted = listReducer(initialListState(), {
    type: 'grab',
    id: 'files',
    by: 'keyboard',
  })
  const aimed = listReducer(lifted, { type: 'aim', targetIndex: 0 })

  // Act
  const result = listReducer(aimed, { type: 'cancel' })

  // Assert
  expect(result.order).toEqual(['brief', 'invoice', 'files', 'demo'])
  expect(result.message).toBe('Review files put back at 3 of 4.')
  expect(result.held).toBeNull()
})

test('undo puts the order before the last drop back, and with nothing to undo it changes nothing', () => {
  // Arrange
  const first = initialListState()
  const lifted = listReducer(first, { type: 'grab', id: 'demo', by: 'pointer' })
  const dropped = listReducer(
    listReducer(lifted, { type: 'aim', targetIndex: 0 }),
    {
      type: 'drop',
    },
  )

  // Act
  const undone = listReducer(dropped, { type: 'undo' })
  const undoneTwice = listReducer(undone, { type: 'undo' })

  // Assert
  expect(dropped.order).toEqual(['demo', 'brief', 'invoice', 'files'])
  expect(undone.order).toEqual(['brief', 'invoice', 'files', 'demo'])
  expect(undone.message).toBe('Move undone.')
  expect(undoneTwice).toBe(undone)
})

test('aiming, dropping and putting back with nothing in hand change nothing', () => {
  // Arrange
  const first = initialListState()

  // Act
  const results = [
    listReducer(first, { type: 'aim', targetIndex: 2 }),
    listReducer(first, { type: 'drop' }),
    listReducer(first, { type: 'cancel' }),
  ]

  // Assert
  expect(results).toEqual([first, first, first])
})

test('Space and Enter on a grip lift its task, and no other key does', () => {
  // Arrange
  const keys = [' ', 'Enter', 'ArrowDown', 'a']

  // Act
  const actions = keys.map((key) => keyActionFor(key, null, 'invoice', 4))

  // Assert
  expect(actions).toEqual([
    { type: 'grab', id: 'invoice', by: 'keyboard' },
    { type: 'grab', id: 'invoice', by: 'keyboard' },
    null,
    null,
  ])
})

test('with the task in hand the arrows and the ends aim, Space and Enter drop, Escape puts back', () => {
  // Arrange
  const keys = [
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End',
    ' ',
    'Enter',
    'Escape',
    'Tab',
  ]

  // Act
  const actions = keys.map((key) =>
    keyActionFor(key, KEYBOARD_HELD, 'invoice', 4),
  )

  // Assert
  expect(actions).toEqual([
    { type: 'aim', targetIndex: 0 },
    { type: 'aim', targetIndex: 2 },
    { type: 'aim', targetIndex: 0 },
    { type: 'aim', targetIndex: 3 },
    { type: 'drop' },
    { type: 'drop' },
    { type: 'cancel' },
    null,
  ])
})

test('a task in hand by a pointer, or another task in hand, is not the keyboard to move', () => {
  // Arrange
  const byPointer: Held = { ...KEYBOARD_HELD, by: 'pointer' }

  // Act
  const pointerHeld = keyActionFor('ArrowDown', byPointer, 'invoice', 4)
  const otherHeld = keyActionFor(' ', KEYBOARD_HELD, 'files', 4)

  // Assert
  expect(pointerHeld).toBeNull()
  expect(otherHeld).toBeNull()
})

test('the status line can say every sentence the steps write, each once', () => {
  // Arrange
  const sentences = possibleMessages()

  // Act
  const hasEvery = [
    'Nothing moved yet.',
    'Move undone.',
    'Review files picked up.',
    'Book the demo picked up at 4 of 4, the last place. Press the Up and Down arrows to move it, Space to drop it, Escape to put it back.',
    'Send invoice at 3 of 4. Press Space to drop it.',
    'Draft the brief put back at 1 of 4, the first place.',
    'Review files stays at 3 of 4.',
    'Send invoice moved to 1 of 4, the first place.',
  ].every((sentence) => sentences.includes(sentence))

  // Assert
  expect(hasEvery).toBe(true)
  expect(new Set(sentences).size).toBe(sentences.length)
})
