import { gzipSync } from 'node:zlib'

import { shownPages } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import {
  entryBagTexts,
  pageBagTexts,
} from '../../lib/search-meaning-entry-texts.ts'
import type { MeaningTable } from '../../lib/search-meaning-make-table.ts'
import {
  JAPANESE_TABLE_FOLDER,
  readTableFiles,
} from '../../lib/search-meaning-table-files.ts'
import {
  bagPiecesOf,
  embedMeaning,
  meaningDataOf,
  packMeaning,
  quantiseVectors,
} from '../../lib/search-meaning.ts'
import type { MeaningParts } from '../../lib/search-meaning.ts'

/** The name of the file the search dialog fetches beside the index (`blume-search.json`); the Blume patch names it too. */
export const MEANING_FILE_NAME = 'search-meaning.bin.gz'

/** How hard the file is gzipped: the smallest file, since the build does it once. */
const GZIP_LEVEL = 9

/**
 * Embeds each route's three texts with the table and takes the vectors to int8, and cuts each text into its distinct
 * pieces, so that the file the dialog fetches holds the table, what each page means and the pieces its late
 * interaction reads.
 *
 * The build step calls it with the committed table, so a change to a page needs no run of the table maker.
 *
 * @param catalog - The catalog.
 * @param table - The table `pnpm meaning:make` wrote.
 * @param prepare - What is done to each text before it is cut: nothing for the first table, lower case for the
 * Japanese one, whose model lowercases what it reads (the reranker reads a question the same way).
 * @param includePages - Whether to embed published non-entry pages after the entries (enabled for the first file so
 * non-entry pages receive meaning scores in #353; disabled for the Japanese file, whose reranker pins non-entry pages
 * in place).
 * @returns The parts of the file, before they are packed.
 *
 * @example
 * ```ts
 * meaningPartsOf(loadCatalog(), readTableFiles(), (text) => text, true).routes[0]
 * // => '/atlas/accessibility/accessible-authentication'
 * ```
 */
function meaningPartsOf(
  catalog: Catalog,
  table: MeaningTable,
  prepare: (text: string) => string,
  includePages: boolean,
): MeaningParts {
  const empty = {
    bagPieces: [],
    bagScales: new Float32Array(0),
    bags: new Int8Array(0),
    routes: [],
  }
  const data = meaningDataOf({ ...table, ...empty })
  const pages = includePages ? shownPages(catalog) : []
  const texts = [
    ...catalog.entries.flatMap((entry) => entryBagTexts(entry).map(prepare)),
    ...pages.flatMap((page) => pageBagTexts(catalog, page).map(prepare)),
  ]
  const { rows, scales } = quantiseVectors(
    texts.map((text) => embedMeaning(data, text)),
  )
  return {
    ...table,
    bagPieces: texts.map((text) => bagPiecesOf(data.unigram, text)),
    bagScales: scales,
    bags: rows,
    routes: [
      ...catalog.entries.map((entry) => entry.address),
      ...pages.map((page) => page.address),
    ],
  }
}

/**
 * Makes the file the search dialog fetches: the table and the vectors of every entry and published non-entry page,
 * packed and gzipped.
 *
 * The site serves it as `/search-meaning.bin.gz` (`meaning-endpoint.ts`), and `pnpm search:dev` reads the same file
 * from `dist/`, so that the layer is measured as a reader's browser runs it. A static host does not compress a binary
 * file, so the build does it.
 *
 * @param catalog - The catalog.
 * @param table - The table; the committed one when none is given.
 * @returns The gzipped bytes.
 *
 * @example
 * ```ts
 * meaningFileOf(loadCatalog()).byteLength // => 3300000
 * ```
 */
export function meaningFileOf(
  catalog: Catalog,
  table: MeaningTable = readTableFiles(),
): Buffer {
  return gzipSync(
    packMeaning(meaningPartsOf(catalog, table, (text) => text, true)),
    { level: GZIP_LEVEL },
  )
}

/** The name of the Japanese table's file, which a question that holds a Japanese character fetches (search round 13). */
export const JAPANESE_MEANING_FILE_NAME = 'search-meaning-ja.bin.gz'

/**
 * Makes the file the search dialog fetches the first time a question holds a Japanese character: the Japanese table,
 * the entries' vectors in it and the pieces of their texts, from the texts in lower case, packed and gzipped in the
 * form of the first file.
 *
 * The site serves it as `/search-meaning-ja.bin.gz` (`meaning-ja-endpoint.ts`), and `pnpm search:dev` and
 * `pnpm search:proof` read it from `dist/`, so that a Japanese question is ranked as a reader's browser ranks it.
 *
 * @param catalog - The catalog.
 * @param table - The Japanese table; the committed one when none is given.
 * @returns The gzipped bytes.
 *
 * @example
 * ```ts
 * japaneseMeaningFileOf(loadCatalog()).byteLength // => 3600000
 * ```
 */
export function japaneseMeaningFileOf(
  catalog: Catalog,
  table: MeaningTable = readTableFiles(JAPANESE_TABLE_FOLDER),
): Buffer {
  return gzipSync(
    packMeaning(
      meaningPartsOf(catalog, table, (text) => text.toLowerCase(), false),
    ),
    { level: GZIP_LEVEL },
  )
}
