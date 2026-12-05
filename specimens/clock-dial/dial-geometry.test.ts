import { expect, test } from 'vitest'

import {
  angleOfHour,
  angleOfMinute,
  angleOfPoint,
  hourOfAngle,
  minuteOfAngle,
  nearestEquivalentAngle,
  placeOnFace,
} from './dial-geometry.ts'

const CENTRE = { x: 100, y: 100 }

test('a point straight above the middle is at 0 degrees, and the angle grows clockwise', () => {
  // Arrange
  const above = { x: 100, y: 40 }
  const right = { x: 160, y: 100 }
  const below = { x: 100, y: 160 }
  const left = { x: 40, y: 100 }

  // Act
  const angles = [above, right, below, left].map((point) =>
    angleOfPoint(CENTRE, point),
  )

  // Assert
  expect(angles).toEqual([0, 90, 180, 270])
})

test('a point just left of straight up is nearly a full turn, never negative', () => {
  // Arrange
  const justLeftOfTop = { x: 99, y: 40 }

  // Act
  const angle = angleOfPoint(CENTRE, justLeftOfTop)

  // Assert
  expect(angle).toBeGreaterThan(358)
  expect(angle).toBeLessThan(360)
})

test('the hand points at the nearest hour, and straight up is 12', () => {
  // Arrange
  const angles = [0, 14, 16, 95, 180, 345, 359]

  // Act
  const hours = angles.map(hourOfAngle)

  // Assert
  expect(hours).toEqual([12, 12, 1, 3, 6, 12, 12])
})

test('the hand points at the nearest minute, and a hand just short of a full turn is minute 0', () => {
  // Arrange
  const angles = [0, 3, 90, 180, 357, 359.9]

  // Act
  const minutes = angles.map(minuteOfAngle)

  // Assert
  expect(minutes).toEqual([0, 1, 15, 30, 0, 0])
})

test('an hour and a minute have the angle they stand at on the face', () => {
  // Arrange
  const hour = 12
  const minute = 45

  // Act
  const hourAngle = angleOfHour(hour)
  const minuteAngle = angleOfMinute(minute)

  // Assert
  expect(hourAngle).toBe(0)
  expect(minuteAngle).toBe(270)
})

test('the hand goes from 11 to 1 across the top by 60 degrees, and not back round by 300', () => {
  // Arrange
  const hand = angleOfHour(11)

  // Act
  const toOne = nearestEquivalentAngle(hand, angleOfHour(1))

  // Assert
  expect(toOne).toBe(390)
  expect(toOne - hand).toBe(60)
})

test('the hand goes from 1 to 11 across the top the short way, to a negative angle', () => {
  // Arrange
  const hand = 390

  // Act
  const toEleven = nearestEquivalentAngle(hand, angleOfHour(11))

  // Assert
  expect(toEleven).toBe(330)
  expect(nearestEquivalentAngle(30, angleOfHour(11))).toBe(-30)
})

test('a hand that stays where it is keeps its angle, however many turns it has made', () => {
  // Arrange
  const turned = 750

  // Act
  const same = nearestEquivalentAngle(turned, 30)

  // Assert
  expect(same).toBe(750)
})

test('a number stands on the circle at its angle, as a share of the face', () => {
  // Arrange
  const radius = 40

  // Act
  const top = placeOnFace(0, radius)
  const right = placeOnFace(90, radius)
  const bottom = placeOnFace(180, radius)

  // Assert
  expect(top).toEqual({ left: 50, top: 10 })
  expect(right).toEqual({ left: 90, top: 50 })
  expect(bottom).toEqual({ left: 50, top: 90 })
})
