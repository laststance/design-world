import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import {
  shownEntries,
  type Catalog,
  type Entry,
  type Variant,
} from './catalog.ts'
import { entriesCalled, namesOf, type InventoryRow } from './inventory.ts'
import { BRITISH_OF } from './writing-rules.ts'

/**
 * The file that holds a hash of each run of words of NameThatUI's pages, one list for each name, made by
 * `pnpm namethatui:runs` (`scripts/sources/make-namethatui-runs.ts`). It holds names, addresses and hashes, never a sentence.
 */
export const NAMETHATUI_RUNS_FILE = 'lib/namethatui-runs.json'

/** NameThatUI's index of its names (`PRODUCT_GOAL.md`, "載せるもの 1"), which links the page of each one. */
export const NAMETHATUI_INDEX = 'https://namethatui.com/llms.txt'

/**
 * How many words in a row make a copied run: six, the length the audit of version 1 measured copies by (#518). The file
 * of vocab.design's runs ({@link VOCAB_DESIGN_RUNS_FILE}) counts the same length.
 */
export const RUN_WORDS = 6

/**
 * How many hexadecimal digits of a run's SHA-256 the file keeps: 16, 64 bits. About 50,000 runs against some 150,000 of
 * the site's own give a chance of a false match near 1 in 2 billion, and the file is a quarter of the size the whole
 * hashes would make it.
 */
export const HASH_DIGITS = 16

/** The sections of the index that list names; its guides and its optional files are no names. */
const NAME_SECTIONS: ReadonlySet<string> = new Set([
  'macOS elements',
  'Web elements',
  'Visual styles (Name That Vibe)',
])

/** A line of the index that names one thing: `- [Name](https://namethatui.com/…): what it is`. */
const NAME_LINE =
  /^- \[(?<name>[^\]]+)\]\((?<url>https:\/\/namethatui\.com\/[^)\s]+)\)(?::\s*(?<summary>.*))?$/u

/** A heading of a section of the index. */
const SECTION_HEADING = /^## (?<section>.+)$/u

/** One name of NameThatUI's index and the address of its page. */
interface NameThatUiName {
  /** The name as the index writes it, such as `Level Indicator`. */
  readonly name: string
  /** The address of its page. */
  readonly url: string
  /** The index's own line of what the thing is, after the name; empty when the line has none. */
  readonly summary: string
}

/**
 * Lists the names NameThatUI's index holds, in its order, from the sections that list names.
 *
 * `scripts/sources/make-namethatui-runs.ts` calls it on the index it fetched, then fetches the page of each name.
 *
 * @param text - The index's text (`llms.txt`).
 * @returns Each name with the address of its page.
 *
 * @example
 * ```ts
 * namesOfIndex('## Web elements\n\n- [Tabs](https://namethatui.com/web/tabs): …')
 * // => [{ name: 'Tabs', url: 'https://namethatui.com/web/tabs', summary: '…' }]
 * ```
 */
export function namesOfIndex(text: string): NameThatUiName[] {
  const names: NameThatUiName[] = []
  let section = ''
  // Each line is a heading, a name or neither
  for (const line of text.split(/\r?\n/u)) {
    const heading = SECTION_HEADING.exec(line)
    // A heading starts the section the next names belong to
    if (heading?.groups !== undefined) {
      section = heading.groups.section ?? ''
      continue
    }
    const named = NAME_LINE.exec(line)
    // Only a line of a section of names names a thing
    if (named?.groups !== undefined && NAME_SECTIONS.has(section)) {
      names.push({
        name: named.groups.name ?? '',
        url: named.groups.url ?? '',
        summary: named.groups.summary ?? '',
      })
    }
  }
  return names
}

/** The elements whose text a reader never sees. */
const UNSEEN_ELEMENTS =
  /<(script|style|svg|template|noscript)\b[\s\S]*?<\/\1>/giu

/** The tags that start or end a block of their own, so that the text on each side is a separate line. */
const BLOCK_TAG =
  /<\/?(?:address|article|aside|blockquote|br|button|dd|details|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)\b[^>]*>/giu

/** Any other tag, which stands inside a line and adds no space of its own: `drop<b>down</b>` reads `dropdown`. */
const ANY_TAG = /<[^>]*>/gu

/** A comment, such as the empty ones React writes between two parts of one sentence. */
const COMMENT = /<!--[\s\S]*?-->/gu

/** The named characters a page writes in its text. */
const NAMED_CHARACTERS: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  hellip: '\u2026',
  ldquo: '\u201c',
  lsquo: '\u2018',
  lt: '<',
  mdash: '\u2014',
  middot: '\u00b7',
  minus: '\u2212',
  nbsp: ' ',
  ndash: '\u2013',
  quot: '"',
  rdquo: '\u201d',
  rsquo: '\u2019',
  times: '\u00d7',
}

/** A character written as a reference: `&amp;`, `&#39;` or `&#x27;`. */
const CHARACTER_REFERENCE = /&(?:#x[0-9a-f]+|#[0-9]+|[a-z]+);/giu

/** The parts of one reference: its hexadecimal number, its decimal number or its name. */
const REFERENCE_PARTS =
  /^&(?:#x(?<hex>[0-9a-f]+)|#(?<decimal>[0-9]+)|(?<name>[a-z]+));$/iu

/**
 * Writes the character a reference stands for, or leaves the reference as it is when it names none the page uses.
 *
 * @param reference - The reference as the page writes it, such as `&#x27;`.
 * @returns The character.
 */
function characterOf(reference: string): string {
  const { hex, decimal, name } = REFERENCE_PARTS.exec(reference)?.groups ?? {}
  // A hexadecimal number names its character by its code point
  if (hex !== undefined) {
    return String.fromCodePoint(Number.parseInt(hex, 16))
  }
  // So does a decimal one
  if (decimal !== undefined) {
    return String.fromCodePoint(Number.parseInt(decimal, 10))
  }
  return NAMED_CHARACTERS[(name ?? '').toLowerCase()] ?? reference
}

/**
 * Takes the text a reader sees in the main part of a page, one block to a line: a paragraph, a heading, an item of a
 * list. A line break in the HTML of a paragraph is a space, as a browser draws it, and two parts of a sentence that the
 * page writes as two elements inside a line stay one line.
 *
 * `scripts/sources/make-namethatui-runs.ts` and `scripts/sources/make-vocab-design-runs.ts` call it on each page they fetched, and hash
 * the runs of each line.
 *
 * @param html - The page's HTML.
 * @returns The lines of its main part, each with its spaces made single.
 * @throws When the page has no `<main>`: its shape changed, and the runs would hold the page's frame alone.
 *
 * @example
 * ```ts
 * linesOfPage('<main><h1>Tabs</h1><p>A row of <b>labels</b>.</p></main>') // => ['Tabs', 'A row of labels.']
 * ```
 */
export function linesOfPage(html: string): string[] {
  const start = html.search(/<main\b/iu)
  const end = html.search(/<\/main>/iu)
  // A page without a main part is not the page the file was made from
  if (start === -1 || end < start) {
    throw new Error('The page has no <main> element: its shape changed.')
  }
  return html
    .slice(start, end)
    .replaceAll(COMMENT, '')
    .replaceAll(UNSEEN_ELEMENTS, ' ')
    .replaceAll(/\s+/gu, ' ')
    .replaceAll(BLOCK_TAG, '\n')
    .replaceAll(ANY_TAG, '')
    .replaceAll(CHARACTER_REFERENCE, characterOf)
    .split('\n')
    .map((line) => line.replaceAll(/\s+/gu, ' ').trim())
    .filter((line) => line !== '')
}

/** The marks inside a word that join its parts: `app's` is one word, `apps`. */
const MARKS_INSIDE_WORDS = /['\u2018\u2019`]/gu

/** What stands between two words: anything that is no letter and no digit. */
const BETWEEN_WORDS = /[^\p{L}\p{N}]+/u

/**
 * Splits a text into the words a run is made of: in lower case, without the marks inside a word, and with each
 * American spelling written the British way ({@link BRITISH_OF}), so that a run copied and then respelled (`color`,
 * `colour`) is still the same run.
 *
 * {@link runHashesOf} and {@link copiedRunsOf} call it, on NameThatUI's lines and on the site's own words alike.
 *
 * @param text - A text.
 * @returns Its words, in order.
 *
 * @example
 * ```ts
 * wordsOf("The app's Color-picker") // => ['the', 'apps', 'colour', 'picker']
 * ```
 */
export function wordsOf(text: string): string[] {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(MARKS_INSIDE_WORDS, '')
    .split(BETWEEN_WORDS)
    .filter((word) => word !== '')
    .map((word) => BRITISH_OF.get(word) ?? word)
}

/**
 * Hashes one run of words: the first {@link HASH_DIGITS} hexadecimal digits of the SHA-256 of the words joined by
 * single spaces.
 *
 * @param words - The run's words.
 * @returns The hash.
 */
function hashOfRun(words: readonly string[]): string {
  return createHash('sha256')
    .update(words.join(' '))
    .digest('hex')
    .slice(0, HASH_DIGITS)
}

/**
 * Hashes every run of {@link RUN_WORDS} words of some lines. A run never crosses from one line into the next, as a
 * sentence of a page does not run on into the next heading.
 *
 * {@link runsFileOf} calls it for each NameThatUI page, {@link vocabRunsFileOf} for each vocab.design page, and the tests
 * for a made-up page.
 *
 * @param lines - The lines, such as {@link linesOfPage} gives.
 * @returns The hashes, each once, in order.
 *
 * @example
 * ```ts
 * runHashesOf(['one two three four five six seven']) // => two hashes of 16 digits
 * ```
 */
export function runHashesOf(lines: readonly string[]): string[] {
  const hashes = new Set<string>()
  // Each line is cut into runs of its own
  for (const line of lines) {
    const words = wordsOf(line)
    // Every start that leaves a whole run makes one
    for (let start = 0; start + RUN_WORDS <= words.length; start += 1) {
      hashes.add(hashOfRun(words.slice(start, start + RUN_WORDS)))
    }
  }
  return [...hashes].toSorted()
}

/**
 * One name of the file: the name, its page and the hashes of the runs of its page. The file of vocab.design's runs holds
 * its pages in the same shape, so that {@link copiedRunsOf} reads both.
 */
export const NAME_RUNS = z.strictObject({
  name: z.string().trim().min(1),
  url: z.url({ protocol: /^https$/u }),
  hashes: z
    .array(
      z.string().regex(new RegExp(`^[0-9a-f]{${HASH_DIGITS}}$`, 'u'), {
        error: `A hash is ${HASH_DIGITS} digits of 0-9 and a-f.`,
      }),
    )
    .min(1),
})

/** The file: the day its pages were fetched, the index they came from, the run's length and each name's hashes. */
const NAMETHATUI_RUNS = z.strictObject({
  fetchedOn: z.iso.date(),
  index: z.literal(NAMETHATUI_INDEX),
  runWords: z.literal(RUN_WORDS),
  hashDigits: z.literal(HASH_DIGITS),
  names: z.array(NAME_RUNS).min(1),
})

/** The hashes of the runs of NameThatUI's pages, as the file holds them. */
type NameThatUiRuns = z.infer<typeof NAMETHATUI_RUNS>

/** What {@link copiedRunsOf} reads of a file of runs: its pages, each with its name and its hashes. */
type RunsOfPages = Pick<NameThatUiRuns, 'names'>

/**
 * Checks the text of the file against its schema and hands the hashes out.
 *
 * {@link readNameThatUiRuns} calls it, and so do the tests that hand it a wrong file.
 *
 * @param text - The file's text: JSON.
 * @returns The file's data.
 * @throws When the text is no JSON, or a key, an address or a hash is wrong: the error names each problem with its
 * place.
 *
 * @example
 * ```ts
 * parseNameThatUiRuns(text).names.length // => 115
 * ```
 */
export function parseNameThatUiRuns(text: string): NameThatUiRuns {
  const parsed = NAMETHATUI_RUNS.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(
      `${NAMETHATUI_RUNS_FILE}:\n${z.prettifyError(parsed.error)}`,
    )
  }
  return parsed.data
}

/**
 * Reads the file of a project. It is the one reader of the file: the test that holds the site's words to it calls it.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The file's data.
 * @throws When the file is missing or wrong ({@link parseNameThatUiRuns}).
 *
 * @example
 * ```ts
 * readNameThatUiRuns().runWords // => 6
 * ```
 */
export function readNameThatUiRuns(
  projectRoot: string = process.cwd(),
): NameThatUiRuns {
  return parseNameThatUiRuns(
    readFileSync(join(projectRoot, NAMETHATUI_RUNS_FILE), 'utf8'),
  )
}

/** One page of NameThatUI as a script fetched it: its name, its address and its HTML. */
interface FetchedPage extends NameThatUiName {
  readonly html: string
}

/**
 * Makes the file's data from the pages fetched on one day: the hashes of the runs of each page ({@link linesOfPage},
 * {@link runHashesOf}) and of the index's line for its name, with no word of either.
 *
 * `scripts/sources/make-namethatui-runs.ts` calls it once it has fetched every page, and writes what it returns.
 *
 * @param fetchedOn - The day the pages were fetched, `YYYY-MM-DD`.
 * @param pages - The pages, in the index's order.
 * @returns The file's data, checked against its schema.
 * @throws When a page has no main part ({@link linesOfPage}), or the data breaks the file's schema.
 *
 * @example
 * ```ts
 * runsFileOf('2026-12-09', pages).names[0]?.hashes.length // => 412
 * ```
 */
export function runsFileOf(
  fetchedOn: string,
  pages: readonly FetchedPage[],
): NameThatUiRuns {
  return NAMETHATUI_RUNS.parse({
    fetchedOn,
    index: NAMETHATUI_INDEX,
    runWords: RUN_WORDS,
    hashDigits: HASH_DIGITS,
    names: pages.map(({ name, url, summary, html }) => ({
      name,
      url,
      hashes: runHashesOf([summary, ...linesOfPage(html)]),
    })),
  })
}

/** One text an entry writes in its own words, and where it stands. */
interface OwnText {
  /** Where the text stands: a key of the entry's frontmatter, with its place in a list, or a key of a variant's file. */
  readonly field: string
  readonly text: string
}

/**
 * Lists the texts an entry writes in its own words: its definition, its Used for, its checks, its plain phrases, the
 * differences from its near entries, what to look for in each source, and the title and the reason of each variant.
 * Its names, its sources' titles and its Japanese phrases are no sentences of its own in English.
 *
 * The test of the file calls it for each live entry and its live variants.
 *
 * @param entry - The entry.
 * @param variants - Its variants.
 * @returns The texts, each with where it stands.
 *
 * @example
 * ```ts
 * ownTextsOf(entry, variants)[0] // => { field: 'description', text: 'A level indicator shows …' }
 * ```
 */
export function ownTextsOf(
  entry: Entry,
  variants: readonly Variant[],
): OwnText[] {
  return [
    { field: 'description', text: entry.definition },
    { field: 'usedFor', text: entry.usedFor },
    ...entry.checks.map((text, index) => ({ field: `checks[${index}]`, text })),
    ...entry.describedAs.map((text, index) => ({
      field: `describedAs[${index}]`,
      text,
    })),
    ...entry.notTheSameAs.map(({ difference }, index) => ({
      field: `notTheSameAs[${index}].difference`,
      text: difference,
    })),
    ...entry.read.map(({ lookFor }, index) => ({
      field: `read[${index}].lookFor`,
      text: lookFor,
    })),
    ...entry.see.map(({ lookFor }, index) => ({
      field: `see[${index}].lookFor`,
      text: lookFor,
    })),
    ...variants.flatMap((variant) => [
      { field: `${variant.id}.title`, text: variant.title },
      { field: `${variant.id}.keptBecause`, text: variant.keptBecause },
    ]),
  ]
}

/**
 * A bare tag of an element that stands inside a line of text, with no attribute: a reader sees no break at it, so
 * `the <b>next</b> digit` reads `the next digit`. A tag with attributes (`<span class="note">`) parts its text from the
 * text before it, as two labels that a specimen shows one at a time are no sentence.
 */
const BARE_INLINE_TAG =
  /<\/?(?:a|abbr|b|bdi|bdo|cite|code|data|dfn|em|i|kbd|mark|q|s|samp|small|span|strong|sub|sup|time|u|var)\s*>/giu

/** A style sheet of a static specimen: its rules are code, and only its comments are read. */
const STYLE_SHEET = /<style\b[^>]*>(?<rules>[\s\S]*?)<\/style>/giu

/** A comment of a style sheet or of a script. */
const BLOCK_COMMENT = /\/\*[\s\S]*?\*\//gu

/** The space JSX writes where a line of text wraps before an element: `{' '}`. */
const JSX_SPACE = /\{\s*(['"])\s*\1\s*\}/gu

/**
 * The marks of code that never stand inside a sentence: brackets of every kind (a tag's `<` and `>` among them), `=`,
 * `;`, `:`, `_`, `|`, `\`, `$` and the backtick. A run never crosses one, so the words of a class list or a line of logic
 * (`circle_at_var(--x)`) make no run, while the words of a string, of an element's text, of an attribute's value and of
 * a comment stay whole.
 */
const CODE_MARKS = /[{}[\]()<>=;:_|\\$`]/u

/**
 * Takes the texts that a file of a specimen writes: what its markup shows, its attributes' words, its strings and its
 * comments, each piece ended where a mark of code ends it ({@link CODE_MARKS}). A bare inline tag is a space inside the
 * sentence it stands in ({@link BARE_INLINE_TAG}), and a style sheet gives its comments alone ({@link STYLE_SHEET}). It
 * needs no parser: once the marks part its words, the code it reads too holds no run of a page's sentence (#529).
 *
 * The test of the file calls it for each file of the specimens of each entry tied to a NameThatUI page, and hands what it
 * returns to {@link copiedRunsOf}.
 *
 * @param file - The file's path, which each text names as where it stands.
 * @param text - The file's text: a static specimen's HTML or a React specimen's TypeScript.
 * @returns The pieces of text in the order the file holds them, each with the file as where it stands.
 *
 * @example
 * ```ts
 * specimenTextsOf('specimens/tabs/states.html', '<p class="note">A row of <b>labels</b>.</p>').map(({ text }) => text)
 * // => ['p class', '"note"', 'A row of  labels .', '/p']
 * ```
 */
export function specimenTextsOf(file: string, text: string): OwnText[] {
  // A style sheet keeps its comments alone, each fenced by marks so that no run joins it to the text around
  return text
    .replaceAll(
      STYLE_SHEET,
      (_sheet, rules: string) =>
        `;${(rules.match(BLOCK_COMMENT) ?? []).join(';')};`,
    )
    .replaceAll(BARE_INLINE_TAG, ' ')
    .replaceAll(JSX_SPACE, ' ')
    .replaceAll(CHARACTER_REFERENCE, characterOf)
    .split(CODE_MARKS)
    .filter((piece) => piece.trim() !== '')
    .map((piece) => ({ field: file, text: piece }))
}

/**
 * Finds the NameThatUI names each live entry is tied to: a name whose row in the inventory names the entry by any of
 * its spellings ({@link entriesCalled} of the row's names, every entry the row's names name and not only the one it
 * leads to), or whose page the entry cites under Read or See. An entry is held to the pages of these
 * names alone; against all 115 pages the only other runs it shares are common phrases ("at the top of the page").
 *
 * The test of the file calls it once, then checks each entry it returns with {@link copiedRunsOf}.
 *
 * @param catalog - The catalog.
 * @param rows - The inventory's rows.
 * @param runs - The file's data, whose names and addresses are matched.
 * @returns Each tied entry with its names, in the order of the catalog's live entries; an entry with no tie is left out.
 *
 * @example
 * ```ts
 * tiedNamesOf(catalog, readInventory().rows, readNameThatUiRuns()).get(levelIndicator) // => ['Level Indicator']
 * ```
 */
export function tiedNamesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  runs: NameThatUiRuns,
): Map<Entry, string[]> {
  const namesById = new Map<string, Set<string>>()
  // Each name of the file looks for the rows and the sources that point at its page
  for (const { name, url } of runs.names) {
    const page = pageAddressOf(url)
    const rowsOfPage = rows.filter((row) =>
      row.sources.some((mention) => pageAddressOf(mention.url) === page),
    )
    const viaRows = rowsOfPage.flatMap((row) =>
      entriesCalled(catalog, namesOf(row)),
    )
    const viaSources = shownEntries(catalog).filter((entry) =>
      [...entry.read, ...entry.see].some(
        (source) => pageAddressOf(source.url) === page,
      ),
    )
    // An entry reached both ways is tied once
    for (const entry of [...viaRows, ...viaSources]) {
      namesById.set(entry.id, (namesById.get(entry.id) ?? new Set()).add(name))
    }
  }
  return new Map(
    shownEntries(catalog)
      .filter((entry) => namesById.has(entry.id))
      .map((entry) => [entry, [...(namesById.get(entry.id) ?? [])]]),
  )
}

/**
 * Writes the address of a page without a part of it (`#examples`) and without a slash at its end, so that the ways of
 * writing one page compare equal.
 *
 * {@link tiedNamesOf} and the vocab.design check ({@link tiedVocabPagesOf}) call it.
 *
 * @param url - An address.
 * @returns The address of the page.
 *
 * @example
 * ```ts
 * pageAddressOf('https://vocab.design/chip/#demo') // => 'https://vocab.design/chip'
 * ```
 */
export function pageAddressOf(url: string): string {
  return url.replace(/#.*$/u, '').replace(/\/$/u, '')
}

/**
 * How many words in a row make a copied run that no tie excuses: eight. An entry is held to the pages of the names it is
 * tied to at {@link RUN_WORDS} words ({@link tiedNamesOf}); against the other pages a run of six or seven words is a
 * common phrase ("in the middle of the screen"), while the one longer run the audit found, ten words of NameThatUI's Dock
 * page in Dock badge's first phrase, was a copy (#547).
 */
const LONG_RUN_WORDS = 8

/**
 * Finds the stretches of {@link LONG_RUN_WORDS} words or more that some texts share with any page of a file of runs,
 * whatever names the texts' entry is tied to.
 *
 * The test of NameThatUI's file calls it for each live entry ({@link ownTextsOf}).
 *
 * @param texts - The texts, each with where it stands.
 * @param runs - A file's data ({@link readNameThatUiRuns}).
 * @returns A finding for each long stretch, by text and in order; none when the texts are the site's own.
 *
 * @example
 * ```ts
 * longCopiedRunsOf([{ field: 'describedAs[0]', text }], runs)
 * // => [{ field: 'describedAs[0]', words: 'an app icon at the bottom of the mac screen', names: ['Dock'] }]
 * ```
 */
export function longCopiedRunsOf(
  texts: readonly OwnText[],
  runs: RunsOfPages,
): CopiedRun[] {
  return copiedRunsOf(texts, runs).filter(
    ({ words }) => words.split(' ').length >= LONG_RUN_WORDS,
  )
}

/** How a page fetched again differs from the committed file of runs. */
type RunsChange =
  /** The page is one the file must hold, and the file does not hold it. */
  | 'new'
  /** The page's name or its runs are not those the file holds: its text changed. */
  | 'changed'
  /** The file holds the page, and it is no longer one the file must hold. */
  | 'gone'

/** One page whose runs a fresh fetch found otherwise than the committed file holds them. */
interface RunsDifference {
  readonly url: string
  readonly change: RunsChange
}

/**
 * Compares the pages of a file of runs fetched again with the committed file, page by page, so that a scheduled run
 * sees a page that changed since `pnpm namethatui:runs` or `pnpm vocab:runs` last ran (#606). The day of the fetch is
 * no difference.
 *
 * `scripts/sources/make-namethatui-runs.ts` and `scripts/sources/make-vocab-design-runs.ts` call it under `--check`.
 *
 * @param committed - The committed file's pages.
 * @param fresh - The pages read again, each with its name and the hashes of its runs.
 * @param unread - The addresses that a bot wall kept from the fetch: they are neither compared nor gone.
 * @returns One difference for each page, by address; none when the committed file holds what the pages hold now.
 *
 * @example
 * ```ts
 * runsDifferencesOf(readVocabDesignRuns(), fresh, new Set()) // => [{ url: 'https://vocab.design/chip', change: 'changed' }]
 * ```
 */
export function runsDifferencesOf(
  committed: RunsOfPages,
  fresh: RunsOfPages,
  unread: ReadonlySet<string>,
): RunsDifference[] {
  const committedByUrl = new Map(
    committed.names.map((page) => [page.url, page]),
  )
  const freshUrls = new Set(fresh.names.map(({ url }) => url))
  const differences: RunsDifference[] = []
  // Each page read again is held to the page of the same address in the file
  for (const page of fresh.names) {
    const held = committedByUrl.get(page.url)
    // A page the file lacks is new; one whose name or runs moved changed
    if (held === undefined) {
      differences.push({ url: page.url, change: 'new' })
    } else if (
      held.name !== page.name ||
      held.hashes.toSorted().join() !== page.hashes.toSorted().join()
    ) {
      differences.push({ url: page.url, change: 'changed' })
    }
  }
  // A page of the file that was neither read again nor kept away by a wall is no longer asked for
  for (const { url } of committed.names) {
    // A page read again or not read was handled above or stands unjudged
    if (!freshUrls.has(url) && !unread.has(url)) {
      differences.push({ url, change: 'gone' })
    }
  }
  return differences.toSorted((first, second) =>
    first.url.localeCompare(second.url),
  )
}

/**
 * Writes what a check of a file of runs found: a line of counts, then one line for each page that differs and one for
 * each page a bot wall kept from the runner, by address and never a word of a page.
 *
 * The two scripts that make the files print it under `--check`.
 *
 * @param file - The file checked, such as {@link NAMETHATUI_RUNS_FILE}.
 * @param readCount - How many pages were read again.
 * @param differences - What {@link runsDifferencesOf} found.
 * @param unread - The addresses a bot wall kept from the fetch.
 * @returns The report, one line each.
 *
 * @example
 * ```ts
 * formatRunsCheck('lib/vocab-design-runs.json', 383, [], new Set())
 * // => 'lib/vocab-design-runs.json: 383 pages read, 0 not read behind a bot wall, 0 differ from the file.'
 * ```
 */
export function formatRunsCheck(
  file: string,
  readCount: number,
  differences: readonly RunsDifference[],
  unread: ReadonlySet<string>,
): string {
  return [
    `${file}: ${readCount} pages read, ${unread.size} not read behind a bot wall, ${differences.length} differ from the file.`,
    ...differences.map(({ url, change }) => `- ${change}: ${url}`),
    ...[...unread].toSorted().map((url) => `- not read (bot wall): ${url}`),
    // A check that found a difference says how to bring the file up to date
    ...(differences.length > 0
      ? [
          `Run the script without --check on a machine that reads the pages, rewrite every run the copy test then finds, and commit ${file}.`,
        ]
      : []),
  ].join('\n')
}

/** A run of words that a text of the site shares with a page of NameThatUI or of vocab.design. */
interface CopiedRun {
  /** Where the text stands ({@link OwnText}). */
  readonly field: string
  /** The words of the site's text that the page holds too, joined by spaces: runs that overlap make one. */
  readonly words: string
  /** The names whose pages hold a run of it. */
  readonly names: readonly string[]
}

/**
 * Finds the runs of {@link RUN_WORDS} words or more that some texts share with the pages of a file of runs. Runs that
 * overlap or touch are joined, so that a sentence copied whole is one finding with all its words.
 *
 * The tests of NameThatUI's file and of vocab.design's file call it for each live entry ({@link ownTextsOf}).
 *
 * @param texts - The texts, each with where it stands.
 * @param runs - A file's data ({@link readNameThatUiRuns}, {@link readVocabDesignRuns}).
 * @param names - The names whose pages count ({@link tiedNamesOf}); every name of the file when left out.
 * @returns A finding for each stretch of shared words, by text and in order; none when the texts are the site's own.
 *
 * @example
 * ```ts
 * copiedRunsOf([{ field: 'description', text }], runs)
 * // => [{ field: 'description', words: 'a level indicator shows a value …', names: ['Level Indicator'] }]
 * ```
 */
export function copiedRunsOf(
  texts: readonly OwnText[],
  runs: RunsOfPages,
  names?: ReadonlySet<string>,
): CopiedRun[] {
  const namesByHash = namesByHashOf(runs)
  const holdersOf = (run: readonly string[]): string[] =>
    (namesByHash.get(hashOfRun(run)) ?? []).filter(
      (name) => names?.has(name) ?? true,
    )
  return texts.flatMap(({ field, text }) => {
    const words = wordsOf(text)
    return stretchesOf(words, holdersOf).map((stretch) =>
      findingOf(field, words, stretch),
    )
  })
}

/** A stretch of a text's words that pages hold: where it starts and ends among them, and the names of those pages. */
interface Stretch {
  readonly start: number
  end: number
  readonly names: Set<string>
}

/**
 * Finds the stretches of shared words in one text: each run that a counted page holds, with the runs that overlap or
 * touch it joined into one. A run never crosses from one text into the next, because each text is read on its own.
 *
 * @param words - The text's words ({@link wordsOf}).
 * @param holdersOf - The names of the counted pages that hold a run; none for a run of the site's own.
 * @returns The stretches, in order.
 */
function stretchesOf(
  words: readonly string[],
  holdersOf: (run: readonly string[]) => string[],
): Stretch[] {
  const stretches: Stretch[] = []
  // Every start that leaves a whole run is looked up
  for (let start = 0; start + RUN_WORDS <= words.length; start += 1) {
    const holders = holdersOf(words.slice(start, start + RUN_WORDS))
    const last = stretches.at(-1)
    // A run that no counted page holds adds nothing
    if (holders.length === 0) {
      continue
    }
    // A run that overlaps or touches the last stretch makes it longer; any other starts a stretch of its own
    if (last !== undefined && start <= last.end) {
      last.end = start + RUN_WORDS
      holders.forEach((name) => last.names.add(name))
    } else {
      stretches.push({ start, end: start + RUN_WORDS, names: new Set(holders) })
    }
  }
  return stretches
}

/**
 * Writes one stretch of shared words as a finding.
 *
 * @param field - Where the text stands.
 * @param words - The text's words.
 * @param stretch - Where the stretch starts and ends among them, and the names whose pages hold it.
 * @returns The finding.
 */
function findingOf(
  field: string,
  words: readonly string[],
  stretch: Stretch,
): CopiedRun {
  return {
    field,
    words: words.slice(stretch.start, stretch.end).join(' '),
    names: [...stretch.names].toSorted(),
  }
}

/** The map of each file's hashes to the names that hold them, made once for each file read. */
const namesByHashOfFile = new WeakMap<RunsOfPages, Map<string, string[]>>()

/**
 * Maps each hash of the file to the names whose pages hold its run, once for each file read.
 *
 * @param runs - The file's data.
 * @returns The names of each hash.
 */
function namesByHashOf(runs: RunsOfPages): Map<string, string[]> {
  const known = namesByHashOfFile.get(runs)
  // A file looked up before keeps its map
  if (known !== undefined) {
    return known
  }
  const namesByHash = new Map<string, string[]>()
  // Each name adds itself under each of its hashes
  for (const { name, hashes } of runs.names) {
    // A run that two pages hold names both
    for (const hash of hashes) {
      namesByHash.set(hash, [...(namesByHash.get(hash) ?? []), name])
    }
  }
  namesByHashOfFile.set(runs, namesByHash)
  return namesByHash
}
