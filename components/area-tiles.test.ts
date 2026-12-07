import { expect, test } from 'vitest'

import { areaTileStyle, rowSizesOf, spansOf } from './area-tiles.ts'

test('stands thirteen areas four across as 4, 3, 3 and 3, so that Devices is not alone on a last row of one', () => {
  // Arrange
  const areaCount = 13

  // Act
  const rows = rowSizesOf(areaCount, 4)

  // Assert
  expect(rows).toEqual([4, 3, 3, 3])
})

test('stands thirteen areas three across as 3, 3, 3, 2 and 2, and fourteen four across as 4, 4, 3 and 3', () => {
  // Arrange
  const withThirteen = 13
  const withFourteen = 14

  // Act
  const threeAcross = rowSizesOf(withThirteen, 3)
  const fourAcrossOfFourteen = rowSizesOf(withFourteen, 4)

  // Assert
  expect(threeAcross).toEqual([3, 3, 3, 2, 2])
  expect(fourAcrossOfFourteen).toEqual([4, 4, 3, 3])
})

test('gives the odd tile of a two-across list the whole row, since two across cannot divide an odd count', () => {
  // Arrange
  const areaCount = 13

  // Act
  const rows = rowSizesOf(areaCount, 2)

  // Assert
  expect(rows).toEqual([2, 2, 2, 2, 2, 2, 1])
})

test('fills every row of twelve columns: a row of four has tiles of 3, a row of three 4, a row of two 6', () => {
  // Arrange
  const areaCount = 13

  // Act
  const spans = spansOf(areaCount, 4)

  // Assert
  expect(spans).toEqual([3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4])
})

test('lets a short list fill its one row, so that two areas are two halves and not two quarters', () => {
  // Arrange
  const areaCount = 2

  // Act
  const spans = spansOf(areaCount, 4)

  // Assert
  expect(spans).toEqual([6, 6])
})

test('writes the span of a tile at the three widths the panel steps at', () => {
  // Arrange
  const firstOfThirteen = 0
  const lastOfThirteen = 12

  // Act
  const first = areaTileStyle(firstOfThirteen, 13)
  const last = areaTileStyle(lastOfThirteen, 13)

  // Assert
  expect(first).toBe('--span-2: 6; --span-3: 4; --span-4: 3')
  expect(last).toBe('--span-2: 12; --span-3: 6; --span-4: 4')
})
