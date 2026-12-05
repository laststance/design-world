import { expect, test } from 'vitest'

import {
  isTrackingPointer,
  pointOf,
  restingPoint,
  SPOTLIGHT_CARDS,
} from './spotlight-model.ts'

/** A card 300 px wide and 160 px high whose top left corner is at (100, 50) on the screen. */
const BOX = { left: 100, top: 50, width: 300, height: 160 }

test('a mouse and a pen are followed by the spotlight and a finger is not', () => {
  // Arrange
  const pointerTypes = ['mouse', 'pen', 'touch']

  // Act
  const followed = pointerTypes.map(isTrackingPointer)

  // Assert
  expect(followed).toEqual([true, true, false])
})

test('the place of the pointer is measured from the top left corner of the card', () => {
  // Arrange
  const clientX = 130
  const clientY = 60

  // Act
  const point = pointOf(BOX, clientX, clientY)

  // Assert
  expect(point).toEqual({ x: 30, y: 10 })
})

test('a pointer one pixel outside the card gives a place on its edge, so that the border still lights as the pointer leaves', () => {
  // Arrange
  const justLeftOfTheCard = 99
  const justBelowTheCard = 211

  // Act
  const leftEdge = pointOf(BOX, justLeftOfTheCard, 80)
  const bottomEdge = pointOf(BOX, 150, justBelowTheCard)

  // Assert
  expect(leftEdge).toEqual({ x: 0, y: 30 })
  expect(bottomEdge).toEqual({ x: 50, y: 160 })
})

test('a reader who asked for reduced motion gets the light at the middle of the top edge', () => {
  // Arrange
  const box = BOX

  // Act
  const point = restingPoint(box)

  // Assert
  expect(point).toEqual({ x: 150, y: 0 })
})

test('the specimen has three cards with titles that are made up for this site', () => {
  // Arrange
  const cards = SPOTLIGHT_CARDS

  // Act
  const titles = cards.map((card) => card.title)

  // Assert
  expect(titles).toEqual(['Trail maps', 'Seed swaps', 'Rain log'])
})
