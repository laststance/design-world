import { expect, test } from 'vitest'

import {
  addressOf,
  cellCountOf,
  cellsOf,
  clampToSheet,
  columnLabel,
  columnOfLabel,
  isInSheet,
  parseAddress,
  parseRange,
  rangeBetween,
  rangeHas,
  rangeLabel,
} from './cell-address.ts'

test('columns are named A to Z and then AA, AB, as a spreadsheet names them', () => {
  // Arrange
  const places = [0, 1, 25, 26, 27, 51, 52, 701, 702]

  // Act
  const labels = places.map((place) => columnLabel(place))

  // Assert
  expect(labels).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA'])
})

test('a column label read back gives the place it was made from, in either letter case', () => {
  // Arrange
  const labels = ['A', 'b', 'Z', 'aa', 'AB', 'ZZ', 'AAA']

  // Act
  const places = labels.map((label) => columnOfLabel(label))

  // Assert
  expect(places).toEqual([0, 1, 25, 26, 27, 701, 702])
})

test('a cell is addressed by its column letters and its row number, counting rows from 1', () => {
  // Arrange
  const position = { row: 2, column: 1 }

  // Act
  const address = addressOf(position)

  // Assert
  expect(address).toBe('B3')
})

test('an address typed in the name box is read in either letter case and with spaces round it', () => {
  // Arrange
  const typed = [' c5 ', 'A1', 'f12']

  // Act
  const positions = typed.map((text) => parseAddress(text))

  // Assert
  expect(positions).toEqual([
    { row: 4, column: 2 },
    { row: 0, column: 0 },
    { row: 11, column: 5 },
  ])
})

test('text that names no cell of the sheet is no address: a column or a row past the edge, a number alone, a word', () => {
  // Arrange
  const typed = ['G1', 'A13', 'A0', '12', 'hello', '', 'A-1']

  // Act
  const positions = typed.map((text) => parseAddress(text))

  // Assert
  expect(positions).toEqual([null, null, null, null, null, null, null])
})

test('a range typed as two corners in any order is put in order, and a single address is a range of one cell', () => {
  // Arrange
  const typed = ['d4:b2', 'C5', 'B2:B2']

  // Act
  const ranges = typed.map((text) => parseRange(text))

  // Assert
  expect(ranges).toEqual([
    { start: { row: 1, column: 1 }, end: { row: 3, column: 3 } },
    { start: { row: 4, column: 2 }, end: { row: 4, column: 2 } },
    { start: { row: 1, column: 1 }, end: { row: 1, column: 1 } },
  ])
})

test('a range with a corner off the sheet, or three parts, is refused', () => {
  // Arrange
  const typed = ['B2:Z9', 'B2:C3:D4', ':B2', 'B2:']

  // Act
  const ranges = typed.map((text) => parseRange(text))

  // Assert
  expect(ranges).toEqual([null, null, null, null])
})

test('the name box writes one address for a cell and two for a block', () => {
  // Arrange
  const cell = rangeBetween({ row: 1, column: 1 }, { row: 1, column: 1 })
  const block = rangeBetween({ row: 3, column: 3 }, { row: 1, column: 1 })

  // Act
  const labels = [rangeLabel(cell), rangeLabel(block)]

  // Assert
  expect(labels).toEqual(['B2', 'B2:D4'])
})

test('a block of 3 rows and 3 columns holds 9 cells, listed row by row from the top left', () => {
  // Arrange
  const block = rangeBetween({ row: 1, column: 1 }, { row: 3, column: 3 })

  // Act
  const count = cellCountOf(block)
  const addresses = cellsOf(block).map((cell) => addressOf(cell))

  // Assert
  expect(count).toBe(9)
  expect(addresses).toEqual([
    'B2',
    'C2',
    'D2',
    'B3',
    'C3',
    'D3',
    'B4',
    'C4',
    'D4',
  ])
})

test('a range holds the cells inside its edges and none outside them', () => {
  // Arrange
  const block = rangeBetween({ row: 1, column: 1 }, { row: 3, column: 3 })

  // Act
  const results = [
    rangeHas(block, { row: 1, column: 1 }),
    rangeHas(block, { row: 3, column: 3 }),
    rangeHas(block, { row: 0, column: 2 }),
    rangeHas(block, { row: 2, column: 4 }),
  ]

  // Assert
  expect(results).toEqual([true, true, false, false])
})

test('a place past an edge of the sheet is put back on the edge, and the sheet is 12 rows by 6 columns', () => {
  // Arrange
  const places = [
    { row: -1, column: 9 },
    { row: 12, column: -3 },
    { row: 5, column: 2 },
  ]

  // Act
  const clamped = places.map((place) => clampToSheet(place))
  const inside = [
    isInSheet({ row: 11, column: 5 }),
    isInSheet({ row: 12, column: 0 }),
    isInSheet({ row: 0, column: 6 }),
  ]

  // Assert
  expect(clamped).toEqual([
    { row: 0, column: 5 },
    { row: 11, column: 0 },
    { row: 5, column: 2 },
  ])
  expect(inside).toEqual([true, false, false])
})
