import { expect, test } from 'vitest'

import { scrollStepAt } from './edge-scroll.ts'

test('scrolls toward the start near the left edge, toward the end near the right edge, and stays still in the middle', () => {
  // Arrange
  const bounds = { left: 0, right: 400 }

  // Act
  const middle = scrollStepAt(200, bounds)
  const justInsideStart = scrollStepAt(55, bounds)
  const nearStart = scrollStepAt(28, bounds)
  const atStart = scrollStepAt(0, bounds)
  const beyondStart = scrollStepAt(-20, bounds)
  const nearEnd = scrollStepAt(372, bounds)
  const atEnd = scrollStepAt(400, bounds)
  const beyondEnd = scrollStepAt(440, bounds)

  // Assert
  expect(middle).toBe(0)
  expect(justInsideStart).toBe(-1)
  expect(nearStart).toBe(-9)
  expect(atStart).toBe(-18)
  expect(beyondStart).toBe(-18)
  expect(nearEnd).toBe(9)
  expect(atEnd).toBe(18)
  expect(beyondEnd).toBe(18)
})
