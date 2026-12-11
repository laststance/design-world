import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { z } from 'zod'

import { searchRoutes } from './blume-search.ts'
import { loadCatalog } from './catalog.ts'
import type { Catalog, Entry } from './catalog.ts'
import { parseDevQuestions } from './search-dev-set.ts'
import { deriveSearchKeywords } from './search-keywords.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 461
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Folds a name the way the index reads a Japanese name: the width of the letters, the spaces, the middle dot and the
 * marks do not tell one name from another.
 *
 * @param text - A name, or a text that may hold it.
 * @returns The folded text.
 *
 * @example
 * ```ts
 * foldedName('ドラッグ・アンド・ドロップ') // => 'ドラッグアンドドロップ'
 * ```
 */
function foldedName(text: string): string {
  return text
    .normalize('NFKC')
    .replaceAll(/[\s・･·.-]/gu, '')
    .toLowerCase()
}

/**
 * An entry as a search index holds it: the title, the definition, the Used for text and the keywords that the build
 * writes. Their sentences are all the text this test needs, and the real index is measured by `pnpm search:dev`.
 *
 * @param entry - The entry.
 * @returns The document.
 */
function documentOf(entry: Entry) {
  return {
    route: entry.address,
    title: entry.title,
    description: entry.definition,
    content: `${entry.definition} ${entry.usedFor}`,
    keywords: deriveSearchKeywords(
      entry.otherNames,
      entry.describedAs,
      entry.describedAsJa,
      entry.namesJa.map(({ name }) => name),
    ),
  }
}

/** How many entries that repeat a name inside their own phrases stand against each name, as its competitors. */
const REPEATING_ENTRIES_PER_NAME = 2

/**
 * Picks the entries a name typed alone can be mistaken for: the entry it names; the entries whose own Japanese name
 * holds it (モーダルダイアログ for ダイアログ), which come nearest; and, for each name, the first few entries that only
 * repeat it inside their phrases, which the index ranks below the entry named (round 3's rule).
 *
 * An entry that holds none of these cannot take a place the rule gives to the entry a name stands for, and the index of
 * all 461 entries took over five seconds to build under coverage in CI, so the test indexes these and no more.
 *
 * @param entries - Every entry of the catalog.
 * @param questions - The names typed alone, each with the entry it stands for.
 * @returns The entries to index, in the catalog's order.
 *
 * @example
 * ```ts
 * competitorsOf(entries, [{ question: 'ダイアログ', entry: 'modal' }]).length // => 3
 * ```
 */
function competitorsOf(
  entries: readonly Entry[],
  questions: readonly { question: string; entry: string }[],
): Entry[] {
  // Each entry's names and phrases are folded once, not once for each name typed: the folds of every phrase of every
  // entry for each of the names took a third of the test's time under coverage
  const folded = entries.map((other) => ({
    id: other.id,
    names: other.namesJa.map((japanese) => foldedName(japanese.name)),
    phrases: other.describedAsJa.map((phrase) => foldedName(phrase)),
  }))
  const picked = new Set<string>()
  // Each name brings in its entry and the entries that can come near it
  for (const { question, entry } of questions) {
    const name = foldedName(question)
    picked.add(entry)
    const nearest = folded.filter((other) =>
      other.names.some((japanese) => japanese.includes(name)),
    )
    const repeating = folded
      .filter((other) => other.phrases.some((phrase) => phrase.includes(name)))
      .slice(0, REPEATING_ENTRIES_PER_NAME)
    // The nearest and the repeating entries all compete
    for (const other of [...nearest, ...repeating]) {
      picked.add(other.id)
    }
  }
  return entries.filter((entry) => picked.has(entry.id))
}

test('puts the entry first for each Japanese name of a plain part that a reviewer typed alone, with the entries that come nearest its name as competitors', async () => {
  // Arrange
  const { entries } = catalogOnce()
  const questions = parseDevQuestions(
    JSON.parse(
      readFileSync(
        new URL('./search-names-questions.json', import.meta.url),
        'utf8',
      ),
    ),
  )
  const addressOf = (id: string) =>
    entries.find((entry) => entry.id === id)?.address

  // Act
  const answers = await searchRoutes(
    competitorsOf(entries, questions).map((entry) => documentOf(entry)),
    questions.map(({ question }) => question),
  )

  // Assert: a miss is named by its id and the pages first, never by the words of the question
  const notFirst = questions.flatMap(({ id, entry }, index) =>
    answers[index]?.[0] === addressOf(entry)
      ? []
      : [`${id}: ${answers[index]?.slice(0, 3).join(', ')}`],
  )
  expect(notFirst).toEqual([])
})

test('holds the Japanese names of at least 344 entries, so that the names do not fall away as entries come and go', () => {
  // Arrange
  const { entries } = catalogOnce()

  // Act
  const named = entries.filter((entry) => entry.namesJa.length > 0)

  // Assert
  expect(named.length).toBeGreaterThanOrEqual(344)
})

/**
 * Why an entry has no Japanese name, from a fixed list (#502):
 * - `written in Latin letters`: the Japanese pages write the thing's name in Latin letters (a CSS name, an acronym);
 * - `no page names it`: no page searched names the thing in Japanese in its title, its first heading, its lead or a
 *   section (`pnpm names:check`).
 */
const NO_NAME_REASONS = [
  'written in Latin letters',
  'no page names it',
] as const

/**
 * Tells whether an address is a search API's answer (MediaWiki's `api.php`, a `srsearch` query): a list of hits that
 * no reader opens, which names no page that was read.
 *
 * @param address - An address of the ledger.
 * @returns Whether it is a search API's answer.
 *
 * @example
 * ```ts
 * isSearchApiAddress('https://ja.wikipedia.org/w/api.php?action=query&list=search&srsearch=Empty%20state') // => true
 * ```
 */
function isSearchApiAddress(address: string): boolean {
  const { pathname, searchParams } = new URL(address)
  return pathname.endsWith('/api.php') || searchParams.has('srsearch')
}

/** The pages searched for the Japanese name of each entry that has none (`lib/japanese-names-searched.json`). */
const SEARCHED_PAGES = z.strictObject({
  entries: z.array(
    z.strictObject({
      /** The entry's id. */
      entry: z.string(),
      /** Why no name was taken. */
      reason: z.enum(NO_NAME_REASONS),
      /** The Japanese pages opened in the search, each a full https address of a page, never a search API's answer. */
      searched: z
        .array(
          z
            .url({ protocol: /^https$/u })
            .refine((address) => !isSearchApiAddress(address), {
              error: 'is the answer of a search API, no page that was read',
            }),
        )
        .min(1),
    }),
  ),
})

test('names the pages searched and the reason for each entry with no Japanese name, and lists no entry that has one', () => {
  // Arrange
  const { entries } = catalogOnce()
  const { entries: rows } = SEARCHED_PAGES.parse(
    JSON.parse(
      readFileSync(
        new URL('./japanese-names-searched.json', import.meta.url),
        'utf8',
      ),
    ),
  )

  // Act
  const unnamed = new Set(
    entries
      .filter((entry) => entry.namesJa.length === 0)
      .map((entry) => entry.id),
  )
  const listed = rows.map((row) => row.entry)
  const ledger = {
    unnamedWithoutRow: [...unnamed].filter((id) => !listed.includes(id)),
    rowsOfNoUnnamedEntry: listed.filter((id) => !unnamed.has(id)),
    rowsTwice: listed.filter((id, index) => listed.indexOf(id) !== index),
  }

  // Assert
  expect(ledger).toEqual({
    unnamedWithoutRow: [],
    rowsOfNoUnnamedEntry: [],
    rowsTwice: [],
  })
})

test("refuses a ledger row whose searched pages are a search API's answers, and takes one that names the pages read", () => {
  // Arrange
  const rows = [
    {
      entry: 'empty-state',
      reason: 'no page names it',
      searched: [
        'https://ja.wikipedia.org/w/api.php?action=query&list=search&srsearch=Empty%20state',
      ],
    },
    {
      entry: 'empty-state',
      reason: 'no page names it',
      searched: [
        'https://ja.wikipedia.org/w/index.php?search=Empty+state',
        'https://design.digital.go.jp/dads/components/',
      ],
    },
  ]

  // Act
  const verdicts = rows.map(
    (row) => SEARCHED_PAGES.safeParse({ entries: [row] }).success,
  )

  // Assert
  expect(verdicts).toEqual([false, true])
})
