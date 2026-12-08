import { expect, test } from 'vitest'

import { listSlotsOf, slotIndexOf } from './held-rooms.ts'

/** The rows of a section, as the list holds them after its first row was removed. */
const REMAINING = [{ id: 'b' }, { id: 'c' }, { id: 'd' }]

test('a room stands where its row stood, so that the rows after it keep their places', () => {
  // Arrange
  const rooms = [{ id: 'a', listId: 'reading', index: 0, heightPx: 56 }]

  // Act
  const slots = listSlotsOf(REMAINING, rooms)

  // Assert
  expect(slots.map((slot) => slot.type)).toEqual([
    'room',
    'item',
    'item',
    'item',
  ])
})

test('a room in a horizontal row keeps both its width and its height', () => {
  // Arrange
  const rooms = [
    {
      id: 'garlic',
      listId: 'ingredients',
      index: 0,
      heightPx: 40,
      widthPx: 92,
    },
  ]

  // Act
  const slots = listSlotsOf([{ id: 'lemon' }], rooms)

  // Assert
  expect(slots[0]).toEqual({
    type: 'room',
    id: 'garlic',
    heightPx: 40,
    widthPx: 92,
  })
})

test('two rooms go back to the places of their rows, the upper first, so that the lower place stays true', () => {
  // Arrange
  const rooms = [
    { id: 'c', listId: 'reading', index: 2, heightPx: 56 },
    { id: 'a', listId: 'reading', index: 0, heightPx: 56 },
  ]

  // Act
  const slots = listSlotsOf([{ id: 'b' }, { id: 'd' }], rooms)

  // Assert
  expect(
    slots.map((slot) =>
      slot.type === 'room' ? `room ${slot.id}` : slot.item.id,
    ),
  ).toEqual(['room a', 'b', 'room c', 'd'])
})

test('a room whose row is back in the list is no room any more', () => {
  // Arrange
  const rooms = [{ id: 'b', listId: 'reading', index: 0, heightPx: 56 }]

  // Act
  const slots = listSlotsOf(REMAINING, rooms)

  // Assert
  expect(slots.map((slot) => slot.type)).toEqual(['item', 'item', 'item'])
})

test('a room that lies beyond the last row stands at the end of the list', () => {
  // Arrange
  const rooms = [{ id: 'z', listId: 'reading', index: 9, heightPx: 56 }]

  // Act
  const slots = listSlotsOf(REMAINING, rooms)

  // Assert
  expect(slots.map((slot) => slot.type)).toEqual([
    'item',
    'item',
    'item',
    'room',
  ])
})

test('finds the place of a row with the rooms counted, and -1 for a row the list lacks', () => {
  // Arrange
  const slots = listSlotsOf(REMAINING, [
    { id: 'a', listId: 'reading', index: 0, heightPx: 56 },
  ])

  // Act
  const places = [slotIndexOf(slots, 'c'), slotIndexOf(slots, 'a')]

  // Assert
  expect(places).toEqual([2, -1])
})
