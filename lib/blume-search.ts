import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  buildResult,
  highlight,
  matchSnippet,
  PREVIEW_LENGTH,
  PREVIEW_RADIUS,
  previewHtml,
  RESULT_POOL,
  type IndexedDocument,
} from 'blume/components/layout/search/types.ts'
import {
  buildOramaIndex,
  queryOramaFused,
  queryOramaIndex,
  suggestSpelling,
} from 'blume/search/orama-index.ts'
import { z } from 'zod'

import { readMeaningFile, type MeaningData } from './search-meaning.ts'
import type { Ranking } from './search-ranking.ts'

// The site's own folds of a word and of a Japanese name, and its vocabulary of Japanese words, which the proof's name
// check reads (`lib/search-proof-guards.ts`): this is the one file that reaches Blume's words module
export {
  englishWordsOfJapanese,
  foldPlural,
  foldSpelling,
  japaneseNameOf,
  STOP_WORDS,
} from 'blume/search/words.ts'

/**
 * A document of Blume's search index as the search reads it. The keys the search ranks on are checked, and any other
 * key a build writes stays as it is, so that the index the search proof asks is the one the build wrote.
 */
const INDEX_DOCUMENT = z.looseObject({
  route: z.string(),
  title: z.string(),
  description: z.string(),
  content: z.string(),
  breadcrumb: z.array(z.string()).optional(),
  section: z.string().optional(),
  locale: z.string().optional(),
  version: z.string().optional(),
  boost: z.number().optional(),
  keywords: z.array(z.string()).optional(),
})

/**
 * Asks Blume's own search, the engine the site's search box runs in a reader's browser, which pages it finds for each
 * of several queries.
 *
 * The browser fetches `blume-search.json`, builds an Orama index from it with Blume's `buildOramaIndex` and answers
 * each query with `queryOramaIndex` over a pool of {@link RESULT_POOL} matches, of which the dialog shows the first
 * twelve. This function makes the same two calls on the same file, so that the ranking the search proof records is the
 * ranking the box gives, with no ranking of the site's own. The site sets no `i18n`, so the index is built for no
 * locale, as the generated client builds it. It is the one file of the site that imports Blume's search
 * (`blume-internals.test.ts` holds the list), and `scripts/search-proof.ts` calls it.
 *
 * @param documents - The documents of the built site's `blume-search.json`, as the file holds them.
 * @param queries - The words typed into the search box, one string for each search.
 * @param meaning - The meaning layer's files, read ({@link readMeaningFile}): with them the pages the words found are
 * put in an order that counts their closeness in meaning too (and no page that no word found is added), as the dialog
 * does once it has fetched the layer; without them the words alone rank, as the dialog does until then.
 * @param japanese - The Japanese table's file, read ({@link readMeaningFile}): with it a question that holds a Japanese
 * character is put in the order of its own reranker, as the dialog does once such a question has fetched the table;
 * without it such a question keeps the fused order.
 * @returns For each query, the routes of the pages the search ranks, best first, at most {@link RESULT_POOL}; an empty
 * list for a query that matches nothing.
 *
 * @example
 * ```ts
 * const [routes] = await searchRoutes(documents, ['the little red number on an app icon'])
 * routes?.[0] // => '/atlas/components/badge'
 * ```
 */
export async function searchRoutes(
  documents: readonly IndexedDocument[],
  queries: readonly string[],
  meaning?: MeaningData,
  japanese?: MeaningData,
): Promise<string[][]> {
  const ask = await searchOf(documents, meaning, japanese)
  const answers: string[][] = []
  // One search after the other, on the one index, as a reader's searches are
  for (const query of queries) {
    answers.push(await ask(query))
  }
  return answers
}

/**
 * Builds Blume's search once over a build's index and gives back a function that answers one query at a time, so that
 * a caller that asks many times, over a long time, builds the Orama index once: {@link searchRoutes} asks it for its
 * list of queries, and the site's MCP server (`features/agents/mcp-server.ts`) for each `search` call.
 *
 * @param documents - The documents of the built site's `blume-search.json`.
 * @param meaning - The meaning layer's file, read; without it the words alone rank ({@link searchRoutes} says how).
 * @param japanese - The Japanese table's file, read; without it a Japanese question keeps the fused order.
 * @returns A function that answers a query with the routes the search ranks, best first, at most {@link RESULT_POOL}.
 *
 * @example
 * ```ts
 * const ask = await searchOf(documents, meaning, japanese)
 * (await ask('the little red number on an app icon'))[0] // => '/atlas/components/badge'
 * ```
 */
export async function searchOf(
  documents: readonly IndexedDocument[],
  meaning?: MeaningData,
  japanese?: MeaningData,
): Promise<(query: string) => Promise<string[]>> {
  const database = await buildOramaIndex([...documents], undefined)
  const filters = { locale: undefined, version: undefined }
  return async (query) => {
    // With the meaning layer the dialog answers by the fused order, without it by the words
    const pages =
      meaning === undefined
        ? await queryOramaIndex(database, query, RESULT_POOL, filters)
        : await queryOramaFused(
            database,
            query,
            RESULT_POOL,
            filters,
            meaning,
            japanese,
          )
    return pages.map((page) => page.route)
  }
}

/**
 * Asks Blume's search what it offers in place of results for each of several queries: the query spelt as the names of
 * the pages spell it, which the dialog shows as "Did you mean" when a query finds nothing ("accordion" for
 * "accordian").
 *
 * It makes the calls the dialog's client makes for a query: the search by words, then `buildResult` with the index's
 * `suggestSpelling`, which `buildResult` asks only when no page matched. `lib/blume-search.test.ts` calls it.
 *
 * @param documents - The documents of the built site's `blume-search.json`, as the file holds them.
 * @param queries - The words typed into the search box, one string for each search.
 * @returns For each query, the suggestion; `undefined` for a query that found a page, or whose words no name is near.
 *
 * @example
 * ```ts
 * await suggestionsOf(documents, ['accordian', 'accordion']) // => ['accordion', undefined]
 * ```
 */
export async function suggestionsOf(
  documents: readonly IndexedDocument[],
  queries: readonly string[],
): Promise<(string | undefined)[]> {
  const database = await buildOramaIndex([...documents], undefined)
  const filters = { locale: undefined, version: undefined }
  const suggestions: (string | undefined)[] = []
  // One search after the other, on the one index, as a reader's searches are
  for (const query of queries) {
    const pages = await queryOramaIndex(database, query, RESULT_POOL, filters)
    suggestions.push(
      buildResult(pages, query, undefined, () =>
        suggestSpelling(database, query),
      ).suggestion,
    )
  }
  return suggestions
}

/**
 * Reads the search index a build wrote, the file a reader's browser fetches as `/blume-search.json`: one document for
 * each page that is searched, with its route, its title, its description, its text and its keywords.
 *
 * {@link readBuiltSearch} calls it, and hands the documents to its callers, who pass them to {@link searchRoutes}.
 *
 * @param path - The index file's path, such as `dist/blume-search.json`.
 * @returns The documents, in the order the build wrote them.
 * @throws When the file is missing (the site was not built), is no JSON or holds a document without a route, a title,
 * a description or a text.
 *
 * @example
 * ```ts
 * readSearchIndex('dist/blume-search.json').length // => 99
 * ```
 */
function readSearchIndex(path: string): IndexedDocument[] {
  return searchIndexOf(readFileSync(path, 'utf8'))
}

/**
 * Reads the text of a build's search index, wherever it came from: {@link readSearchIndex} hands it the file on disk,
 * and the site's MCP server the file the deployment answers at `/blume-search.json`.
 *
 * @param text - The index's JSON.
 * @returns The documents, in the order the build wrote them.
 * @throws When the text is no JSON or holds a document without a route, a title, a description or a text.
 *
 * @example
 * ```ts
 * searchIndexOf('[{"route":"/a","title":"A","description":"","content":""}]')[0]?.route // => '/a'
 * ```
 */
export function searchIndexOf(text: string): IndexedDocument[] {
  return z.array(INDEX_DOCUMENT).parse(JSON.parse(text))
}

/** Where a build writes the index that the search box builds its Orama index from. */
const BUILT_SEARCH_INDEX = 'dist/blume-search.json'

/** Where a build writes the meaning layer's file, which the dialog fetches beside the index once it has opened. */
const BUILT_MEANING_FILE = 'dist/search-meaning.bin.gz'

/**
 * Where a build writes the Japanese table's file, which the dialog fetches the first time a question holds a Japanese
 * character (search round 13).
 */
const BUILT_JAPANESE_MEANING_FILE = 'dist/search-meaning-ja.bin.gz'

/** What a build wrote for the search, as the dialog reads it once the layer has arrived. */
interface BuiltSearch {
  /** The documents of the index. */
  readonly documents: IndexedDocument[]
  /** The meaning layer's files; none when the words alone rank. */
  readonly meaning: MeaningData | undefined
  /** The Japanese table's file, which the reranker of a Japanese question reads; none when the words alone rank. */
  readonly japanese: MeaningData | undefined
  /** How {@link searchRoutes} ranks with these: by the words alone or by the words and the meaning. */
  readonly ranking: Ranking
}

/**
 * Reads what a build wrote for the search: the index and, unless the words alone are asked for, the meaning layer's
 * file and the Japanese table's file. It is the one place that finds them, so that `pnpm search:dev` and `pnpm search:proof` rank with the same
 * calls on the same files, the dialog's, and never with a copy of them: each hands the result to {@link searchRoutes}.
 *
 * @param projectRoot - The project's folder, where `dist/` stands.
 * @param ranking - `words and meaning` (the dialog's order once it has fetched the layer, the default) or `words`
 * (its order until then).
 * @returns The documents, the layer's files and the Japanese table's (none for `words`) and the ranking they give.
 * @throws When the build did not write the index, or the layer's files when they are asked for: run `pnpm build` first.
 *
 * @example
 * ```ts
 * const built = readBuiltSearch(process.cwd())
 * const routesOf = await searchRoutes(built.documents, ['the little red number on an app icon'], built.meaning, built.japanese)
 * ```
 */
export function readBuiltSearch(
  projectRoot: string,
  ranking: Ranking = 'words and meaning',
): BuiltSearch {
  const indexPath = join(projectRoot, BUILT_SEARCH_INDEX)
  // Without a build there is no index to ask
  if (!existsSync(indexPath)) {
    throw new Error(`${BUILT_SEARCH_INDEX} is missing: run pnpm build first.`)
  }
  const documents = readSearchIndex(indexPath)
  // The words alone need no file beside the index
  if (ranking === 'words') {
    return { documents, japanese: undefined, meaning: undefined, ranking }
  }
  const meaningPath = join(projectRoot, BUILT_MEANING_FILE)
  const japanesePath = join(projectRoot, BUILT_JAPANESE_MEANING_FILE)
  // Each file the dialog reads once it has them: without one, a question is not ranked as a reader's browser ranks it
  for (const { path, name } of [
    { name: BUILT_MEANING_FILE, path: meaningPath },
    { name: BUILT_JAPANESE_MEANING_FILE, path: japanesePath },
  ]) {
    // A build that left out one of the files is no build of this site
    if (!existsSync(path)) {
      throw new Error(`${name} is missing: run pnpm build first.`)
    }
  }
  return {
    documents,
    japanese: readMeaningFile(japanesePath),
    meaning: readMeaningFile(meaningPath),
    ranking,
  }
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
 * @param opensOnLine - Whether the window opens on the first word of a line (the preview pane, one line for each part of
 * an entry) and never inside one; a row's excerpt, one part of an entry, does not.
 * @returns The window, cut between words and fenced with `…` where the text goes on; the head of the text when the
 * query matches nowhere in it.
 *
 * @example
 * ```ts
 * snippetOf('A drawer slides over the page behind it.', 'page', 24)
 * // => '…the page behind it.'
 * ```
 */
export function snippetOf(
  text: string,
  query: string,
  radius: number,
  opensOnLine = false,
): string {
  return matchSnippet(text, query, radius, opensOnLine)
}

/**
 * Gives the window of a result's text that Blume's search dialog shows in its preview pane: it opens as {@link snippetOf}
 * opens a window of 600 characters (on the first word of the match's line), and holds more than the pane shows at its
 * largest, so that the pane's fading foot, not the window, is where a part is cut (#808).
 *
 * It calls Blume's `matchSnippet` with the dialog's own numbers, so that a test sees the text a reader sees.
 * `lib/blume-search.test.ts` calls it.
 *
 * @param text - The text a result shows, as `blume-search.json` holds it.
 * @param query - The words typed into the search box.
 * @returns The window, cut between words and fenced with `…` where the text goes on.
 *
 * @example
 * ```ts
 * previewWindowOf(accordionText, 'accordion').includes('Used for\nHelp centres, product pages with specifications') // => true
 * ```
 */
export function previewWindowOf(text: string, query: string): string {
  return matchSnippet(text, query, PREVIEW_RADIUS, true, PREVIEW_LENGTH)
}

/**
 * Gives what Blume's search dialog counts and lists for a query among pages that matched it: the filter chips' counts
 * of each section, and the pages of the list, in order, the chosen section's alone when one is chosen.
 *
 * It calls Blume's `buildResult`, as the dialog's client does, so that a test sees whether every page a chip counts is a
 * row a reader can reach (#807). `lib/blume-search.test.ts` calls it.
 *
 * @param documents - The pages that matched, best first, as the search's pool holds them.
 * @param query - The words typed into the search box.
 * @param section - The section of the chosen chip; none for "All".
 * @returns The chips' counts by section and the routes of the list's rows.
 *
 * @example
 * ```ts
 * listedOf(pool, 'button').listed.length // => 48, while "All" counts 48
 * ```
 */
export function listedOf(
  documents: readonly IndexedDocument[],
  query: string,
  section?: string,
): { counted: Record<string, number>; listed: string[] } {
  const result = buildResult([...documents], query, section)
  return {
    counted: Object.fromEntries(
      result.sections.map(({ label, count }) => [label, count]),
    ),
    listed: result.hits.map((hit) => hit.url),
  }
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
