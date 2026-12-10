import { statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

import { expect, test } from 'vitest'

import { loadCatalog, shownPages } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import {
  entryBagTexts,
  pageBagTexts,
} from '../../lib/search-meaning-entry-texts.ts'
import {
  JAPANESE_TABLE_FOLDER,
  TABLE_FOLDER,
  readTableFiles,
} from '../../lib/search-meaning-table-files.ts'
import {
  bagPiecesOf,
  createUnigram,
  packMeaning,
  tokenizeMeaning,
} from '../../lib/search-meaning.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** The committed table and the tokenizer built from its pieces, read once for the whole file. */
let tableOfTheFile:
  | {
      readonly table: ReturnType<typeof readTableFiles>
      readonly unigram: ReturnType<typeof createUnigram>
    }
  | undefined

/**
 * Reads the committed table and builds the tokenizer of its pieces the first time a test of the file asks for them,
 * and hands the same ones to every test after: three tests read the 3.5 MB of the table, and two built the tokenizer
 * of its 12,641 pieces.
 *
 * @returns The table and the tokenizer.
 *
 * @example
 * ```ts
 * tableOnce().table.dim // => 256
 * ```
 */
function tableOnce(): {
  readonly table: ReturnType<typeof readTableFiles>
  readonly unigram: ReturnType<typeof createUnigram>
} {
  // The first call reads the table and builds its tokenizer
  if (tableOfTheFile === undefined) {
    const table = readTableFiles()
    tableOfTheFile = {
      table,
      unigram: createUnigram(
        table.pieces.map(([piece]) => piece),
        table.pieces.map(([, score]) => score),
      ),
    }
  }
  return tableOfTheFile
}

/** The most the committed table's three files may weigh together, before the build gzips them: 3.7 MB. */
const TABLE_BUDGET_BYTES = 3_700_000

/**
 * The most the pieces of the entries' texts may weigh in the file, gzipped: 0.3 MB. Round 12 measured 193,047 bytes
 * for 461 entries (the file grew from 3,345,214 to 3,538,261 bytes), so the budget leaves room for about half as many
 * entries again, and the table and the pieces together stay inside the 4.6 MB of #204.
 */
const PIECES_BUDGET_BYTES = 300_000

/**
 * The most the committed Japanese table's three files may weigh together, before the build gzips them: 3.7 MB. Round 13
 * cut it to 6,914 pieces of 512 numbers (3,676,624 bytes); the file a Japanese question fetches is 4,215,004 bytes
 * gzipped with the entries' vectors and pieces, inside the 4.4 MB that `tests/site/search-meaning.spec.ts` allows.
 */
const JAPANESE_TABLE_BUDGET_BYTES = 3_700_000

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
  const { table } = tableOnce()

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
  const { unigram } = tableOnce()
  const phrases = catalogOnce().entries.flatMap((entry) => [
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

test("keeps the pieces of the entries' and non-entry pages' texts, which the late interaction of the reranker reads, within 0.3 MB gzipped", () => {
  // Arrange
  const catalog = catalogOnce()
  const { unigram } = tableOnce()
  const bagPieces = [
    ...catalog.entries.flatMap((entry) => entryBagTexts(entry)),
    ...shownPages(catalog).flatMap((page) => pageBagTexts(catalog, page)),
  ].map((text) => bagPiecesOf(unigram, text))
  const empty = {
    bagScales: new Float32Array(0),
    bags: new Int8Array(0),
    dim: 0,
    pieces: [],
    routes: [],
    scales: new Float32Array(0),
    table: new Int8Array(0),
  }

  // Act
  const withPieces = gzipSync(packMeaning({ ...empty, bagPieces }), {
    level: 9,
  })
  const withoutPieces = gzipSync(packMeaning({ ...empty, bagPieces: [] }), {
    level: 9,
  })

  // Assert
  expect(withPieces.byteLength - withoutPieces.byteLength).toBeLessThanOrEqual(
    PIECES_BUDGET_BYTES,
  )
})

test('keeps the committed Japanese table within 3.7 MB, so that the file a Japanese question fetches stays inside 4.4 MB over the wire', () => {
  // Arrange
  const names = ['pieces.tsv', 'table.i8', 'scales.f32']

  // Act
  const bytes = names.map(
    (name) => statSync(new URL(name, JAPANESE_TABLE_FOLDER)).size,
  )

  // Assert
  expect(bytes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(
    JAPANESE_TABLE_BUDGET_BYTES,
  )
})

test('holds one row of 512 numbers and one scale for each piece of the Japanese table, the length its reranker was fitted at', () => {
  // Arrange
  const table = readTableFiles(JAPANESE_TABLE_FOLDER)

  // Act
  const counts = {
    dim: table.dim,
    rowsMatchPieces: table.table.length === table.pieces.length * table.dim,
    scalesMatchPieces: table.scales.length === table.pieces.length,
  }

  // Assert
  expect(counts).toEqual({
    dim: 512,
    rowsMatchPieces: true,
    scalesMatchPieces: true,
  })
})
