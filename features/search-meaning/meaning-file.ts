import { gzipSync } from 'node:zlib'

import type { Catalog } from '../../lib/catalog.ts'
import { entryBagTexts } from '../../lib/search-meaning-entry-texts.ts'
import type { MeaningTable } from '../../lib/search-meaning-make-table.ts'
import { readTableFiles } from '../../lib/search-meaning-table-files.ts'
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
 * Embeds each entry's three texts with the table and takes the vectors to int8, and cuts each text into its distinct
 * pieces, so that the file the dialog fetches holds the table, what each entry means and the pieces its late
 * interaction reads.
 *
 * The build step calls it with the committed table, so a change to an entry needs no run of the table maker.
 *
 * @param catalog - The catalog.
 * @param table - The table `pnpm meaning:make` wrote.
 * @returns The parts of the file, before they are packed.
 *
 * @example
 * ```ts
 * meaningPartsOf(loadCatalog(), readTableFiles()).routes[0] // => '/atlas/accessibility/accessible-authentication'
 * ```
 */
function meaningPartsOf(catalog: Catalog, table: MeaningTable): MeaningParts {
  const empty = {
    bagPieces: [],
    bagScales: new Float32Array(0),
    bags: new Int8Array(0),
    routes: [],
  }
  const data = meaningDataOf({ ...table, ...empty })
  const texts = catalog.entries.flatMap((entry) => entryBagTexts(entry))
  const { rows, scales } = quantiseVectors(
    texts.map((text) => embedMeaning(data, text)),
  )
  return {
    ...table,
    bagPieces: texts.map((text) => bagPiecesOf(data.unigram, text)),
    bagScales: scales,
    bags: rows,
    routes: catalog.entries.map((entry) => entry.address),
  }
}

/**
 * Makes the file the search dialog fetches: the table and the entries' vectors, packed and gzipped.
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
  return gzipSync(packMeaning(meaningPartsOf(catalog, table)), {
    level: GZIP_LEVEL,
  })
}
