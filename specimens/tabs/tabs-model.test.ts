import { expect, test } from 'vitest'

import { offsetToReveal } from './tabs-model.ts'

test('a tab past the far edge brings the list forward until the tab is whole, with 8px to spare', () => {
  // Arrange
  const view = { start: 0, end: 200 }
  const tab = { start: 260, end: 360 }

  // Act
  const offset = offsetToReveal(view, tab, 0)

  // Assert
  expect(offset).toBe(168)
})

test('a tab before the near edge brings the list back until the tab is whole, with 8px to spare', () => {
  // Arrange
  const view = { start: 100, end: 300 }
  const tab = { start: 40, end: 120 }

  // Act
  const offset = offsetToReveal(view, tab, 500)

  // Assert
  expect(offset).toBe(432)
})

test('a tab that is already whole in view leaves the list where it is', () => {
  // Arrange
  const view = { start: 0, end: 200 }
  const tab = { start: 20, end: 120 }

  // Act
  const offset = offsetToReveal(view, tab, 40)

  // Assert
  expect(offset).toBe(40)
})

test('a tab that touches the edge is brought in, so that its focus ring is not clipped', () => {
  // Arrange
  const view = { start: 0, end: 200 }
  const tab = { start: 100, end: 200 }

  // Act
  const offset = offsetToReveal(view, tab, 0)

  // Assert
  expect(offset).toBe(8)
})
