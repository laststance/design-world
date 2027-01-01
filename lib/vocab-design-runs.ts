import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import { shownEntries, type Catalog, type Entry } from './catalog.ts'
import { entriesCalled, namesOf, type InventoryRow } from './inventory.ts'
import {
  HASH_DIGITS,
  linesOfPage,
  NAME_RUNS,
  pageAddressOf,
  RUN_WORDS,
  runHashesOf,
} from './namethatui-runs.ts'

/**
 * The file that holds a hash of each run of words of the vocab.design pages the entries are tied to (each page an entry
 * cites, and the page of each inventory row that names one), one list for each page,
 * made by `pnpm vocab:runs` (`scripts/sources/make-vocab-design-runs.ts`). It holds names, addresses and hashes, never a
 * sentence. The words, the runs and the hashes are those of NameThatUI's file ({@link RUN_WORDS}, {@link HASH_DIGITS}),
 * so that one check reads both.
 */
export const VOCAB_DESIGN_RUNS_FILE = 'lib/vocab-design-runs.json'

/** The address of vocab.design, the dictionary of interface words that `PRODUCT_GOAL.md` names as a source of names. */
const VOCAB_DESIGN_SITE = 'https://vocab.design'

/** The site's host, whichever protocol or `www.` a citation writes it with. */
const VOCAB_DESIGN_HOST = 'vocab.design'

/** The file: the day its pages were fetched, the site, the run's length and each tied page's hashes. */
const VOCAB_DESIGN_RUNS = z.strictObject({
  fetchedOn: z.iso.date(),
  site: z.literal(VOCAB_DESIGN_SITE),
  runWords: z.literal(RUN_WORDS),
  hashDigits: z.literal(HASH_DIGITS),
  names: z.array(NAME_RUNS).min(1),
})

/** The hashes of the runs of the tied vocab.design pages, as the file holds them. */
type VocabDesignRuns = z.infer<typeof VOCAB_DESIGN_RUNS>

/**
 * Lists the pages of vocab.design among some sources, each written as {@link pageAddressOf} writes it.
 *
 * {@link vocabPagesCitedBy} calls it for an entry's sources, and {@link tiedVocabPagesOf} for an inventory row's.
 *
 * @param sources - The sources, each with its address.
 * @returns The addresses on vocab.design, each once, in the order the sources give them; none when no source is on it.
 *
 * @example
 * ```ts
 * vocabPagesAmong([{ url: 'https://vocab.design/chip/#demo' }, { url: 'https://namethatui.com/web/chip' }])
 * // => ['https://vocab.design/chip']
 * ```
 */
function vocabPagesAmong(
  sources: readonly { readonly url: string }[],
): string[] {
  const pages = sources
    .filter(
      ({ url }) =>
        new URL(url).hostname.replace(/^www\./u, '') === VOCAB_DESIGN_HOST,
    )
    .map(({ url }) => pageAddressOf(url))
  return [...new Set(pages)]
}

/**
 * Lists the vocab.design pages an entry cites under Read or See, each written as {@link pageAddressOf} writes it.
 *
 * {@link tiedVocabPagesOf} calls it for every live entry.
 *
 * @param entry - The entry.
 * @returns The addresses, each once, in the order the entry cites them; none when it cites no page of the site.
 *
 * @example
 * ```ts
 * vocabPagesCitedBy(autoplay) // => ['https://vocab.design/autoplay']
 * ```
 */
export function vocabPagesCitedBy(entry: Entry): string[] {
  return vocabPagesAmong([...entry.read, ...entry.see])
}

/**
 * Finds the vocab.design pages each live entry is tied to: a page it cites under Read or See, or the page of an
 * inventory row whose names name the entry by any of its spellings ({@link entriesCalled} of the row's names), as
 * {@link tiedNamesOf} ties an entry to NameThatUI's pages. An entry that stops citing the page of its own term is still
 * held to it (#606).
 *
 * The test of the file calls it to hold each entry to its pages, and {@link vocabPagesOfFile} to list the pages the file
 * must hold.
 *
 * @param catalog - The catalog.
 * @param rows - The inventory's rows.
 * @returns Each tied entry with its pages, sorted, in the order of the catalog's live entries; an entry with no tie is
 * left out.
 *
 * @example
 * ```ts
 * tiedVocabPagesOf(catalog, readInventory().rows).get(autoplay) // => ['https://vocab.design/autoplay']
 * ```
 */
export function tiedVocabPagesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
): Map<Entry, string[]> {
  const pagesById = new Map<string, Set<string>>()
  const tie = (entry: Entry, pages: readonly string[]): void => {
    // Each page joins the entry's set once
    for (const page of pages) {
      pagesById.set(entry.id, (pagesById.get(entry.id) ?? new Set()).add(page))
    }
  }
  // A row with a page of the site ties every entry its names name to that page
  for (const row of rows) {
    const pages = vocabPagesAmong(row.sources)
    // A row that no page of the site holds ties nothing
    if (pages.length > 0) {
      entriesCalled(catalog, namesOf(row)).forEach((entry) => {
        tie(entry, pages)
      })
    }
  }
  shownEntries(catalog).forEach((entry) => {
    tie(entry, vocabPagesCitedBy(entry))
  })
  return new Map(
    shownEntries(catalog)
      .filter((entry) => pagesById.has(entry.id))
      .map((entry) => [entry, [...(pagesById.get(entry.id) ?? [])].toSorted()]),
  )
}

/**
 * Lists every vocab.design page a live entry is tied to ({@link tiedVocabPagesOf}), the pages whose runs the file must
 * hold.
 *
 * `scripts/sources/make-vocab-design-runs.ts` fetches the pages it lists, and the test of the file checks that each has its
 * hashes.
 *
 * @param catalog - The catalog.
 * @param rows - The inventory's rows.
 * @returns The addresses, each once, sorted.
 *
 * @example
 * ```ts
 * vocabPagesOfFile(catalog, readInventory().rows).length // => 383
 * ```
 */
export function vocabPagesOfFile(
  catalog: Catalog,
  rows: readonly InventoryRow[],
): string[] {
  return [
    ...new Set([...tiedVocabPagesOf(catalog, rows).values()].flat()),
  ].toSorted()
}

/** The page's first-level heading, which holds the term's name. */
const PAGE_HEADING = /<h1\b[^>]*>[\s\S]*?<\/h1>/iu

/**
 * Reads the name of the term a vocab.design page defines: the text of the first-level heading of its main part.
 *
 * {@link vocabRunsFileOf} calls it for each page it is handed.
 *
 * @param html - The page's HTML.
 * @param url - The page's address, which the error names.
 * @returns The name, such as "Autoplay".
 * @throws When the main part has no first-level heading: the page's shape changed, or the address is an alias page
 * that only refreshes to its term's page (a fetch does not follow a refresh), which a citation replaces by that page.
 *
 * @example
 * ```ts
 * nameOfVocabPage('<main><h1 class="title">Chip</h1><p>…</p></main>', 'https://vocab.design/chip') // => 'Chip'
 * ```
 */
export function nameOfVocabPage(html: string, url: string): string {
  const mainStart = html.search(/<main\b/iu)
  const heading = PAGE_HEADING.exec(html.slice(Math.max(mainStart, 0)))?.[0]
  const name = linesOfPage(`<main>${heading ?? ''}</main>`).join(' ')
  // A page without its heading is not the page the file was made from
  if (mainStart === -1 || name === '') {
    throw new Error(
      `${url} has no <h1> heading in its main part: its shape changed, or it is an alias page that refreshes to its term's page, whose address the citation should hold.`,
    )
  }
  return name
}

/** One vocab.design page as a script fetched it: its address and its HTML. */
interface FetchedVocabPage {
  readonly url: string
  readonly html: string
}

/**
 * Makes the file's data from the pages fetched on one day: the name of each page's term and the hashes of the runs of
 * its main part ({@link linesOfPage}, {@link runHashesOf}), with no word of the page.
 *
 * `scripts/sources/make-vocab-design-runs.ts` calls it once it has fetched every tied page, and writes what it returns.
 *
 * @param fetchedOn - The day the pages were fetched, `YYYY-MM-DD`.
 * @param pages - The pages, in the order of {@link vocabPagesOfFile}.
 * @returns The file's data, checked against its schema.
 * @throws When a page has no main part or no heading, or the data breaks the file's schema.
 *
 * @example
 * ```ts
 * vocabRunsFileOf('2026-12-10', pages).names[0] // => { name: 'Accordion', url: 'https://vocab.design/accordion', hashes: [...] }
 * ```
 */
export function vocabRunsFileOf(
  fetchedOn: string,
  pages: readonly FetchedVocabPage[],
): VocabDesignRuns {
  return VOCAB_DESIGN_RUNS.parse({
    fetchedOn,
    site: VOCAB_DESIGN_SITE,
    runWords: RUN_WORDS,
    hashDigits: HASH_DIGITS,
    names: pages.map(({ url, html }) => ({
      name: nameOfVocabPage(html, url),
      url,
      hashes: runHashesOf(linesOfPage(html)),
    })),
  })
}

/**
 * Checks the text of the file against its schema and hands the hashes out.
 *
 * {@link readVocabDesignRuns} calls it, and so do the tests that hand it a wrong file.
 *
 * @param text - The file's text: JSON.
 * @returns The file's data.
 * @throws When the text is no JSON, or a key, an address or a hash is wrong: the error names each problem with its
 * place.
 *
 * @example
 * ```ts
 * parseVocabDesignRuns(text).runWords // => 6
 * ```
 */
export function parseVocabDesignRuns(text: string): VocabDesignRuns {
  const parsed = VOCAB_DESIGN_RUNS.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(
      `${VOCAB_DESIGN_RUNS_FILE}:\n${z.prettifyError(parsed.error)}`,
    )
  }
  return parsed.data
}

/**
 * Reads the file of a project. It is the one reader of the file: the test that holds the entries' words to it calls it.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The file's data.
 * @throws When the file is missing or wrong ({@link parseVocabDesignRuns}).
 *
 * @example
 * ```ts
 * readVocabDesignRuns().site // => 'https://vocab.design'
 * ```
 */
export function readVocabDesignRuns(
  projectRoot: string = process.cwd(),
): VocabDesignRuns {
  return parseVocabDesignRuns(
    readFileSync(join(projectRoot, VOCAB_DESIGN_RUNS_FILE), 'utf8'),
  )
}

/**
 * Keeps the pages of the file that an entry is tied to, matched by address, the pages whose runs count against its
 * words. An entry is held to its own pages alone ({@link tiedVocabPagesOf}): the pages of other terms share only common
 * phrases with it.
 *
 * The test of the file calls it for each live entry, and hands what it returns to {@link copiedRunsOf}.
 *
 * @param pages - The entry's pages ({@link tiedVocabPagesOf}).
 * @param runs - The file's data.
 * @returns Those pages of the file, each with its name and hashes; none when the entry is tied to no page of the site.
 *
 * @example
 * ```ts
 * vocabRunsOfPages(['https://vocab.design/autoplay'], readVocabDesignRuns()).names.map(({ name }) => name)
 * // => ['Autoplay']
 * ```
 */
export function vocabRunsOfPages(
  pages: readonly string[],
  runs: VocabDesignRuns,
): Pick<VocabDesignRuns, 'names'> {
  const tied = new Set(pages)
  return { names: runs.names.filter(({ url }) => tied.has(url)) }
}
