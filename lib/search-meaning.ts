/**
 * The one file of the site that imports the meaning layer of Blume's search (`src/search/meaning.ts`, which the site's
 * patch of Blume adds): a table of word vectors, a Unigram tokenizer, the mean of the vectors of a text, the fusion
 * of the words' order with the entries' closeness in meaning, and the reranker of its first rows.
 *
 * The table maker (`scripts/search/make-search-meaning.ts`), the build step that packs the files the dialog fetches
 * (`features/search-meaning/`), the index tests (`lib/blume-search.ts`) and the unit tests all read the layer through
 * this file, and the search dialog runs the same module in a reader's browser, so that `pnpm search:dev` ranks as a
 * reader's browser does. `blume-internals.test.ts` holds the list of the files that import Blume's own modules.
 */
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

import {
  bagPiecesOf,
  createUnigram,
  embedMeaning,
  fuseMeaning,
  holdsJapanese,
  meaningDataOf,
  meaningScoresOf,
  packMeaning,
  parseMeaning,
  prepareMeaningText,
  quantiseVectors,
  rerankFused,
  tokenizeMeaning,
  type MeaningData,
  type MeaningParts,
} from 'blume/search/meaning.ts'

/**
 * Reads the file the build writes for the search dialog (`dist/search-meaning.bin.gz`): gunzips it and reads the
 * table and the entries' vectors.
 *
 * `pnpm search:dev` and the tests that rank with the meaning layer call it, so that Node reads the very file a reader's
 * browser fetches.
 *
 * @param path - Where the file stands.
 * @returns The meaning files, read.
 * @throws When the file is missing or is no meaning file.
 *
 * @example
 * ```ts
 * readMeaningFile('dist/search-meaning.bin.gz').routes.length // => 461
 * ```
 */
export function readMeaningFile(path: string): MeaningData {
  return parseMeaning(gunzipSync(readFileSync(path)))
}

export {
  bagPiecesOf,
  createUnigram,
  embedMeaning,
  fuseMeaning,
  holdsJapanese,
  meaningDataOf,
  meaningScoresOf,
  packMeaning,
  parseMeaning,
  prepareMeaningText,
  quantiseVectors,
  rerankFused,
  tokenizeMeaning,
}
export type { MeaningData, MeaningParts }
