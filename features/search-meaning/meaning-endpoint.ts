/**
 * The meaning route, `/search-meaning.bin.gz`: the build step that writes the file the search dialog fetches beside
 * its index when it first opens, the table of word vectors and the vectors of the entries. The integration in
 * `blume.config.ts` injects it as a prerendered route, so a build holds the file the catalog and the committed table
 * make, and nothing of it loads before the dialog opens.
 */
import { loadCatalog } from '../../lib/catalog.ts'

import { meaningFileOf } from './meaning-file.ts'

/**
 * Answers the meaning file's address with its bytes.
 *
 * Astro calls it once at build time and writes the response to a file. Blume runs every build from the project's
 * folder.
 *
 * @returns The gzipped file.
 *
 * @example
 * ```ts
 * GET().headers.get('Content-Type') // => 'application/gzip'
 * ```
 */
export function GET(): Response {
  // A copy in a plain ArrayBuffer, which is what a response body takes
  return new Response(new Uint8Array(meaningFileOf(loadCatalog())), {
    headers: { 'Content-Type': 'application/gzip' },
  })
}
