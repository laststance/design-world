import { expect, test } from 'vitest'

import {
  STACK_CARDS,
  statusesOf,
  stickyTopOf,
  topCardNumber,
} from './stack-model.ts'

test('each card sticks 40 px lower than the one before it, starting 12 px below the top of the box', () => {
  // Arrange
  const indexes = [0, 1, 2, 3]

  // Act
  const places = indexes.map(stickyTopOf)

  // Assert
  expect(places).toEqual([12, 52, 92, 132])
})

test('at the start of the scroll the first card is stuck and the others are arriving', () => {
  // Arrange
  const offsets = [12, 224, 436, 648]

  // Act
  const statuses = statusesOf(offsets)

  // Assert
  expect(statuses).toEqual(['stuck', 'arriving', 'arriving', 'arriving'])
})

test('a card that has reached its place covers the one below it, and only the last card to arrive is stuck', () => {
  // Arrange
  const offsets = [12, 52, 140, 300]

  // Act
  const statuses = statusesOf(offsets)

  // Assert
  expect(statuses).toEqual(['covered', 'stuck', 'arriving', 'arriving'])
})

test('at the end of the scroll every card but the last is covered', () => {
  // Arrange
  const offsets = [12, 52, 92, 132]

  // Act
  const statuses = statusesOf(offsets)

  // Assert
  expect(statuses).toEqual(['covered', 'covered', 'covered', 'stuck'])
})

test('a card one pixel short of its place still counts as stuck, because the browser rounds a box to the pixel', () => {
  // Arrange
  const offsets = [12, 52.9, 140, 300]

  // Act
  const statuses = statusesOf(offsets)

  // Assert
  expect(statuses).toEqual(['covered', 'stuck', 'arriving', 'arriving'])
})

test('the card on top is numbered from 1, and is 1 when no card is stuck yet', () => {
  // Arrange
  const stackedThree = statusesOf([12, 52, 92, 300])
  const none = ['arriving', 'arriving', 'arriving', 'arriving'] as const

  // Act
  const numberAtThree = topCardNumber(stackedThree)
  const numberAtNone = topCardNumber(none)

  // Assert
  expect(numberAtThree).toBe(3)
  expect(numberAtNone).toBe(1)
})

test('the pile has four cards with opaque backgrounds of their own, so that no card shows the one below it', () => {
  // Arrange
  const cards = STACK_CARDS

  // Act
  const backgrounds = new Set(cards.map((card) => card.backgroundClass))

  // Assert
  expect(cards.map((card) => card.title)).toEqual([
    'Gather',
    'Sort',
    'Swap',
    'Sow',
  ])
  expect(backgrounds.size).toBe(4)
  expect(
    [...backgrounds].every((background) => !background.includes('/')),
  ).toBe(true)
})
