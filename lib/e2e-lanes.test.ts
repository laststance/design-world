import { expect, test } from 'vitest'

import { E2E_LANES, LANE_TAG_START, laneTagOf } from './e2e-lanes.ts'

test('puts the first part of a rule in the first lane, and the next part in the next one', () => {
  // Arrange
  const partIndexes = [0, 1, 2]

  // Act
  const tags = partIndexes.map(laneTagOf)

  // Assert
  expect(tags).toEqual(['@lane-1', '@lane-2', '@lane-3'])
})

test('starts again at the first lane after the last one, so that every lane holds a share of a long rule', () => {
  // Arrange
  const partIndexes = [5, 6, 11, 12]

  // Act
  const tags = partIndexes.map(laneTagOf)

  // Assert
  expect(tags).toEqual(['@lane-6', '@lane-1', '@lane-6', '@lane-1'])
})

test('has six lanes, each a tag that the lane jobs of the end-to-end matrix select by its start', () => {
  // Arrange
  const lastPartIndex = E2E_LANES - 1

  // Act
  const lastTag = laneTagOf(lastPartIndex)

  // Assert
  expect(E2E_LANES).toBe(6)
  expect(LANE_TAG_START).toBe('@lane-')
  expect(lastTag).toBe('@lane-6')
})
