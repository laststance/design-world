import { expect, test } from 'vitest'

import { cutTable, piecesUsedBy } from './search-meaning-make-table.ts'
import type { CutSource } from './search-meaning-make-table.ts'

/** A made-up model of six pieces in three numbers, whose rows are read from a list. */
const MADE_UP_MODEL: CutSource = {
  dim: 3,
  readRow: (index) =>
    new Float32Array([index, -index, 0.5]).map((value) => value * 0.1),
  vocabulary: [
    ['▁toast', -2.123456],
    ['▁tooltip', -3],
    ['▁drawer', -4],
    ['▁a', -2],
    ['x', -9],
    ['ド', -5],
  ],
}

test('keeps the pieces that the texts are cut into, and the letters and kana that spell a word out', () => {
  // Arrange
  const texts = ['toast', 'tooltip']

  // Act
  const kept = piecesUsedBy(MADE_UP_MODEL.vocabulary, texts)

  // Assert
  expect(kept).toEqual([0, 1, 3, 4, 5])
})

test('keeps the model’s order and gives the same bytes on every run, so that the committed files never change by themselves', () => {
  // Arrange
  const texts = ['tooltip', 'toast']

  // Act
  const first = cutTable(MADE_UP_MODEL, texts)
  const second = cutTable(MADE_UP_MODEL, texts)

  // Assert
  expect(first.pieces.map(([piece]) => piece)).toEqual([
    '▁toast',
    '▁tooltip',
    '▁a',
    'x',
    'ド',
  ])
  expect(Buffer.from(first.table).equals(Buffer.from(second.table))).toBe(true)
  expect(first.scales).toEqual(second.scales)
})

test('writes each kept piece with its log probability rounded to four places and one int8 row of its vector', () => {
  // Arrange
  const texts = ['toast']

  // Act
  const table = cutTable(MADE_UP_MODEL, texts)

  // Assert
  expect(table.pieces[0]).toEqual(['▁toast', -2.1235])
  expect(table.dim).toBe(3)
  expect(table.table.length).toBe(table.pieces.length * 3)
  // The second kept piece is "▁a", the model's fourth: its row (0.3, -0.3, 0.05) is taken to 127 at the scale 0.3 / 127
  expect([...table.table.subarray(3, 6)]).toEqual([127, -127, 21])
})
