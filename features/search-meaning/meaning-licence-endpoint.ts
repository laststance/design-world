/**
 * The notices route, `/search-meaning-licence.txt`: the build step that writes the notices of the models the meaning
 * layer's two tables are cut from (the MIT licences of Model2Vec and of BGE-M3 with the corpus the model's card names,
 * then the MIT licence of `hotchpotch/static-embedding-japanese` with the datasets its card names) as plain text. The integration in `blume.config.ts` injects it as a prerendered route, and the licence page links it.
 */
import {
  JAPANESE_TABLE_FOLDER,
  readModelNotice,
} from '../../lib/search-meaning-table-files.ts'

/**
 * Answers the notices' address with the text of `features/search-meaning/data/LICENSE-MODEL.txt`, then that of
 * `features/search-meaning/data-ja/LICENSE-MODEL.txt`.
 *
 * Astro calls it once at build time and writes the response to a file. Blume runs every build from the project's
 * folder, where the table's folder is found.
 *
 * @returns The notices, as plain text in UTF-8.
 *
 * @example
 * ```ts
 * GET().headers.get('Content-Type') // => 'text/plain; charset=utf-8'
 * ```
 */
export function GET(): Response {
  return new Response(
    `${readModelNotice()}\n\n${readModelNotice(JAPANESE_TABLE_FOLDER)}`,
    {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    },
  )
}
