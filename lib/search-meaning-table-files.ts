import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { MeaningTable } from './search-meaning-make-table.ts'

/**
 * The folder of the committed table: the files `pnpm meaning:make` writes and the build step reads. It is found from
 * the project's folder, which every command runs in, since the build bundles this module into a folder of its own.
 */
export const TABLE_FOLDER = pathToFileURL(
  join(process.cwd(), 'features', 'search-meaning', 'data', '/'),
)

/** The file of the pieces, one on each line with its log probability after a tab (a plain text no formatter rewrites). */
/**
 * The folder of the Japanese table (search round 13): the same three files and the model's notice, cut from
 * `hotchpotch/static-embedding-japanese` by `pnpm meaning:make`, and read by the build into the file a Japanese
 * question fetches (`features/search-meaning/meaning-file.ts`).
 */
export const JAPANESE_TABLE_FOLDER = pathToFileURL(
  join(process.cwd(), 'features', 'search-meaning', 'data-ja', '/'),
)

const PIECES_FILE = 'pieces.tsv'

/** The file of the table: one int8 row of numbers for each piece. */
const TABLE_FILE = 'table.i8'

/** The file of the scale of each row, Float32 little-endian. */
const SCALES_FILE = 'scales.f32'

/**
 * Writes the table to the committed files, byte for byte the same for the same table.
 *
 * Only `pnpm meaning:make` calls it.
 *
 * @param table - The cut table.
 * @param folder - Where the files go.
 *
 * @example
 * ```ts
 * writeTableFiles(cutTable(openModel(folder), texts), TABLE_FOLDER)
 * ```
 */
export function writeTableFiles(
  table: MeaningTable,
  folder: URL = TABLE_FOLDER,
): void {
  writeFileSync(
    new URL(PIECES_FILE, folder),
    table.pieces.map(([piece, score]) => `${piece}\t${score}\n`).join(''),
  )
  writeFileSync(new URL(TABLE_FILE, folder), table.table)
  writeFileSync(
    new URL(SCALES_FILE, folder),
    new Uint8Array(
      table.scales.buffer,
      table.scales.byteOffset,
      table.scales.byteLength,
    ),
  )
}

/**
 * Reads the committed table.
 *
 * The build step that packs the file the dialog fetches calls it, and so do the tests.
 *
 * @param folder - Where the files stand.
 * @returns The table.
 * @throws When a file is missing: run `pnpm meaning:make`.
 *
 * @example
 * ```ts
 * readTableFiles().pieces.length // => 12700
 * ```
 */
export function readTableFiles(folder: URL = TABLE_FOLDER): MeaningTable {
  const pieces = readFileSync(new URL(PIECES_FILE, folder), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line): [string, number] => {
      const [piece = '', score = ''] = line.split('\t')
      return [piece, Number(score)]
    })
  const table = readFileSync(new URL(TABLE_FILE, folder))
  const scales = readFileSync(new URL(SCALES_FILE, folder))
  return {
    // One row of the table for each piece
    dim: table.length / pieces.length,
    pieces,
    scales: new Float32Array(
      scales.buffer.slice(
        scales.byteOffset,
        scales.byteOffset + scales.byteLength,
      ),
    ),
    table: new Int8Array(
      table.buffer.slice(table.byteOffset, table.byteOffset + table.byteLength),
    ),
  }
}

/** The file of the notices of the model the table is cut from, which the site serves beside the table's file. */
const NOTICE_FILE = 'LICENSE-MODEL.txt'

/**
 * Reads the notices of the model the table is cut from: the MIT licence of the model and of the model it is distilled
 * from, and the corpus the model's card names.
 *
 * The route that serves the notices on the site (`features/search-meaning/meaning-licence-endpoint.ts`) calls it, and
 * the licence test reads the same text.
 *
 * @param folder - Where the table's files stand.
 * @returns The text of the notice file.
 * @throws When the file is missing.
 *
 * @example
 * ```ts
 * readModelNotice().includes('Copyright (c) 2024 Thomas van Dongen') // => true
 * ```
 */
export function readModelNotice(folder: URL = TABLE_FOLDER): string {
  return readFileSync(new URL(NOTICE_FILE, folder), 'utf8')
}
