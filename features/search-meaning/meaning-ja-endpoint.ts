/**
 * The Japanese table's route, `/search-meaning-ja.bin.gz`: the build step that writes the file the search dialog
 * fetches the first time a question holds a Japanese character (search round 13), the Japanese table and the entries'
 * vectors in it. The integration in `blume.config.ts` injects it as a prerendered route, so a build holds the file the
 * catalog and the committed table make, and a reader who asks in English alone never fetches it.
 */
import { loadCatalog } from '../../lib/catalog.ts'

import { japaneseMeaningFileOf } from './meaning-file.ts'

/**
 * Answers the Japanese table's address with its bytes.
 *
 * Astro calls it once at build time and writes the response to a file.
 *
 * @returns The gzipped Japanese meaning file, typed as gzip so that no host compresses it again.
 *
 * @example
 * ```ts
 * GET().headers.get('Content-Type') // => 'application/gzip'
 * ```
 */
export function GET(): Response {
  // A copy in a plain ArrayBuffer, which is what a response body takes
  return new Response(new Uint8Array(japaneseMeaningFileOf(loadCatalog())), {
    headers: { 'Content-Type': 'application/gzip' },
  })
}
