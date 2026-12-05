import {
  RESULT_POOL,
  type IndexedDocument,
} from 'blume/components/layout/search/types.ts'
import { buildOramaIndex, queryOramaIndex } from 'blume/search/orama-index.ts'

/**
 * Asks Blume's own search, the engine the site's search box runs in a reader's browser, which pages it finds for each
 * of several queries.
 *
 * The browser fetches `blume-search.json`, builds an Orama index from it with Blume's `buildOramaIndex` and answers
 * each query with `queryOramaIndex` over a pool of {@link RESULT_POOL} matches, of which the dialog shows the first
 * twelve. This function makes the same two calls, so that a test ranks with the engine the box runs and with no
 * ranking of the site's own. The site sets no `i18n`, so the index is built for no locale, as the generated client
 * builds it. It is the one file of the site that imports Blume's search (`blume-internals.test.ts` holds the list), and
 * `lib/blume-search.test.ts` calls it.
 *
 * @param documents - The documents of a search index, as `blume-search.json` holds them.
 * @param queries - The words typed into the search box, one string for each search.
 * @returns For each query, the routes of the pages the search ranks, best first, at most {@link RESULT_POOL}; an empty
 * list for a query that matches nothing.
 *
 * @example
 * ```ts
 * const [routes] = await searchRoutes(documents, ['kettle'])
 * routes?.[0] // => '/atlas/components/kettle'
 * ```
 */
export async function searchRoutes(
  documents: readonly IndexedDocument[],
  queries: readonly string[],
): Promise<string[][]> {
  const database = await buildOramaIndex([...documents], undefined)
  const answers: string[][] = []
  // One search after the other, on the one index, as a reader's searches are
  for (const query of queries) {
    const pages = await queryOramaIndex(database, query, RESULT_POOL, {
      locale: undefined,
      version: undefined,
    })
    answers.push(pages.map((page) => page.route))
  }
  return answers
}
