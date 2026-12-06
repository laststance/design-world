import {
  buildResult,
  highlight,
  matchSnippet,
  previewHtml,
  RESULT_POOL,
  type IndexedDocument,
} from 'blume/components/layout/search/types.ts'
import {
  buildOramaIndex,
  queryOramaFused,
  queryOramaIndex,
} from 'blume/search/orama-index.ts'

import type { MeaningData } from './search-meaning.ts'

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
 * @param meaning - The meaning layer's files, read ({@link readMeaningFile}): with them the pages the words found are
 * put in one order with the entries that are close in meaning, as the dialog does once it has fetched the layer; without
 * them the words alone rank, as the dialog does until then.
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
  meaning?: MeaningData,
): Promise<string[][]> {
  const database = await buildOramaIndex([...documents], undefined)
  const byRoute = new Map(
    documents.map((document) => [document.route, document]),
  )
  const filters = { locale: undefined, version: undefined }
  const answers: string[][] = []
  // One search after the other, on the one index, as a reader's searches are
  for (const query of queries) {
    // With the meaning layer the dialog answers by the fused order, without it by the words
    const pages =
      meaning === undefined
        ? await queryOramaIndex(database, query, RESULT_POOL, filters)
        : (
            await queryOramaFused(
              database,
              query,
              RESULT_POOL,
              filters,
              meaning,
              byRoute,
            )
          ).documents
    answers.push(pages.map((page) => page.route))
  }
  return answers
}

/** A `<mark>` of the dialog's highlight, with the words it holds. */
const MARK = /<mark>(?<word>.*?)<\/mark>/gu

/**
 * Lists the words of a text that Blume's search dialog marks for a query: the words the index matched, whole, and no
 * little word of a question nor letters inside another word.
 *
 * The dialog marks the title and the excerpt of each result, and the preview pane, with Blume's `highlight`, which the
 * site's patch of Blume makes read a query as the index reads it. This function calls that same `highlight`, so that
 * a test sees what a reader sees marked. `lib/blume-search.test.ts` calls it.
 *
 * @param text - The text a result shows, as `blume-search.json` holds it.
 * @param query - The words typed into the search box.
 * @returns The marked words, in the order they stand in the text, as written there.
 *
 * @example
 * ```ts
 * markedWords('A status dot shows a number.', 'little dot on a number')
 * // => ['dot', 'number']
 * ```
 */
export function markedWords(text: string, query: string): string[] {
  return [...highlight(text, query).matchAll(MARK)].map(
    ({ groups }) => groups?.word ?? '',
  )
}

/**
 * Gives the window of a result's text that Blume's search dialog shows around the first match of a query: under a
 * result's title (a short window) and in the preview pane (a long one).
 *
 * It calls Blume's `matchSnippet`, so that a test sees the text a reader sees. `lib/blume-search.test.ts` calls it.
 *
 * @param text - The text a result shows, as `blume-search.json` holds it.
 * @param query - The words typed into the search box.
 * @param radius - How many characters the window holds, at most.
 * @returns The window, cut between words and fenced with `…` where the text goes on; the head of the text when the
 * query matches nowhere in it.
 *
 * @example
 * ```ts
 * snippetOf('A drawer slides over the page behind it.', 'page', 24)
 * // => '…the page behind it.'
 * ```
 */
export function snippetOf(text: string, query: string, radius: number): string {
  return matchSnippet(text, query, radius)
}

/**
 * Gives the body of the preview pane that Blume's search dialog shows for a window of a result's text: one block for
 * each line, a label (a few words with no stop in them, alone or before a colon) set apart from its text.
 *
 * It calls Blume's `previewHtml`, so that a test sees the markup a reader sees. `lib/blume-search.test.ts` calls it.
 *
 * @param text - A window of the result text, as {@link snippetOf} gives it; its lines are the search index's blocks.
 * @param query - The words typed into the search box, which the preview marks.
 * @returns The HTML of the preview's body: a `div` for each line, a `span` for each label.
 *
 * @example
 * ```ts
 * previewOf('Used for\nA list of orders.', 'orders')
 * // => '<div data-preview-line="heading"><span data-preview-label>Used for</span></div><div data-preview-line>A list of <mark>orders</mark>.</div>'
 * ```
 */
export function previewOf(text: string, query: string): string {
  return previewHtml(text, query)
}

/**
 * Gives what Blume's search dialog shows of one page for a query: the excerpt under the result's title and the text the
 * preview pane is made from.
 *
 * It calls Blume's `buildResult`, which makes both from the page's plain text, so that a test sees what a reader
 * sees. `lib/blume-search.test.ts` calls it.
 *
 * @param document - The page as `blume-search.json` holds it.
 * @param query - The words typed into the search box.
 * @returns The excerpt (with its marks) and the plain text of the page that the preview is cut from, both without the
 * lines of the page that are for a coding agent; empty strings when the page is not a result.
 *
 * @example
 * ```ts
 * shownOf(drawerDocument, 'drawer').content.includes('Address:') // => false
 * ```
 */
export function shownOf(
  document: IndexedDocument,
  query: string,
): { excerpt: string; content: string } {
  const [hit] = buildResult([document], query).hits
  return { excerpt: hit?.excerpt ?? '', content: hit?.content ?? '' }
}
