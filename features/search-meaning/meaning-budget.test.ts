import { statSync } from 'node:fs'

import { expect, test } from 'vitest'

import { loadCatalog } from '../../lib/catalog.ts'
import {
  TABLE_FOLDER,
  readTableFiles,
} from '../../lib/search-meaning-table-files.ts'
import { createUnigram, tokenizeMeaning } from '../../lib/search-meaning.ts'

/** The most the committed table's three files may weigh together, before the build gzips them: 3.7 MB. */
const TABLE_BUDGET_BYTES = 3_700_000

test('keeps the committed table within 3.7 MB, so that the file the dialog fetches stays inside the 4.6 MB over the wire of #204', () => {
  // Arrange
  const names = ['pieces.tsv', 'table.i8', 'scales.f32']

  // Act
  const bytes = names.map((name) => statSync(new URL(name, TABLE_FOLDER)).size)

  // Assert
  expect(bytes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(
    TABLE_BUDGET_BYTES,
  )
})

test('holds one row of 256 numbers and one scale for each piece, so that no row is cut or left over', () => {
  // Arrange
  const table = readTableFiles()

  // Act
  const counts = {
    dim: table.dim,
    rowsMatchPieces: table.table.length === table.pieces.length * table.dim,
    scalesMatchPieces: table.scales.length === table.pieces.length,
  }

  // Assert
  expect(counts).toEqual({
    dim: 256,
    rowsMatchPieces: true,
    scalesMatchPieces: true,
  })
})

test('cuts the phrases of every entry, in both languages, with fewer than one character in a thousand that no piece holds', () => {
  // Arrange
  const table = readTableFiles()
  const unigram = createUnigram(
    table.pieces.map(([piece]) => piece),
    table.pieces.map(([, score]) => score),
  )
  const phrases = loadCatalog().entries.flatMap((entry) => [
    ...entry.describedAs,
    ...entry.describedAsJa,
  ])

  // Act
  let characters = 0
  let heldByAPiece = 0
  // Each phrase of each entry is cut and counted
  for (const phrase of phrases) {
    characters += [...phrase.normalize('NFKC').replaceAll(/\s/gu, '')].length
    // Each piece of the cut holds its characters
    for (const piece of tokenizeMeaning(unigram, phrase)) {
      heldByAPiece += [...(unigram.pieces[piece] ?? '').replace('▁', '')].length
    }
  }

  // Assert
  expect((characters - heldByAPiece) / characters).toBeLessThan(0.001)
  expect(phrases.length).toBeGreaterThan(18000)
})
