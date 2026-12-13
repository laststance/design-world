import { expect, test } from 'vitest'

import { foldPlural } from './blume-search.ts'
import { loadCatalog, shownEntries } from './catalog.ts'
import type { Catalog, Entry } from './catalog.ts'
import { destinationOf, namesOf, readInventory } from './inventory.ts'
import type { InventoryRow } from './inventory.ts'
import { wordsOf } from './namethatui-runs.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 465
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * A "Look for" that names a heading of the source and nothing to find under it (`DESIGN.md`, "The entry page"): the
 * reader learns the page's title and no fact to check there. "below" and a closing stop are the same line, and so is the
 * bare heading with nothing after it (#967: Frutiger Aero's Wikipedia line said only the heading "Frutiger Aero").
 */
const ONLY_A_HEADING =
  /^the heading "[^"]*"(?: and the text (?:under|below) it)?\.?$/iu

/**
 * Lists every source of the catalog whose "Look for" names only a heading, with the page that cites it.
 *
 * @param catalog - The catalog, or a made-up one.
 * @returns One line for each such source: the page's file, the list, the source's title and its "Look for".
 */
function headingOnlyLines(catalog: {
  readonly entries: readonly Pick<Entry, 'file' | 'read' | 'see'>[]
  readonly decisions: Catalog['decisions']
  readonly exhibitions: Catalog['exhibitions']
  readonly systems: Catalog['systems']
}): string[] {
  const pages = [
    ...catalog.entries.map((entry) => ({
      file: entry.file,
      lists: { read: entry.read, see: entry.see },
    })),
    ...[...catalog.decisions, ...catalog.exhibitions, ...catalog.systems].map(
      (page) => ({ file: page.file, lists: { read: page.read } }),
    ),
  ]
  return pages.flatMap(({ file, lists }) =>
    Object.entries(lists).flatMap(([list, sources]) =>
      sources
        .filter((source) => ONLY_A_HEADING.test(source.lookFor.trim()))
        .map((source) => `${file} ${list}: ${source.title}: ${source.lookFor}`),
    ),
  )
}

test('every "Look for" under Read and See names what to find on the source, not only a heading of it', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const lines = headingOnlyLines(catalog)

  // Assert
  // A catalog that read no entry would pass on nothing
  expect(catalog.entries.length).toBeGreaterThan(400)
  expect(lines).toEqual([])
})

test('a "Look for" that names only a heading is found in an entry, under See as under Read, in either wording and bare, with or without a stop', () => {
  // Arrange
  const source = {
    title: 'Button Pattern',
    url: 'https://www.w3.org/WAI/ARIA/apg/patterns/button/',
    publisher: 'W3C APG',
    kind: 'Pattern',
  }
  const catalog = {
    entries: [
      {
        file: 'content/atlas/components/made-up.mdx',
        read: [
          {
            ...source,
            lookFor: 'the heading "Button Pattern" and the text under it',
          },
          {
            ...source,
            lookFor:
              'the heading "Button Pattern" and its keyboard section for Space and Enter',
          },
          {
            ...source,
            lookFor: 'the heading "Button Pattern"',
          },
        ],
        see: [
          {
            ...source,
            lookFor: 'The heading "Button Pattern" and the text below it.',
          },
          {
            ...source,
            lookFor: 'The heading "Button Pattern".',
          },
        ],
      },
    ],
    decisions: [],
    exhibitions: [],
    systems: [],
  }

  // Act
  const lines = headingOnlyLines(catalog)

  // Assert
  expect(lines).toEqual([
    'content/atlas/components/made-up.mdx read: Button Pattern: the heading "Button Pattern" and the text under it',
    'content/atlas/components/made-up.mdx read: Button Pattern: the heading "Button Pattern"',
    'content/atlas/components/made-up.mdx see: Button Pattern: The heading "Button Pattern" and the text below it.',
    'content/atlas/components/made-up.mdx see: Button Pattern: The heading "Button Pattern".',
  ])
})

/**
 * The most names of its thing, besides its title, that a line under Read or See quotes (`DESIGN.md`, "The site's
 * words"): a line says what to find on the page, and a third name makes it a copy of the page's line of other names,
 * which the six-word run check cannot see where the page tags each name with its source (#660).
 */
const MOST_QUOTED_NAMES = 2

/**
 * Splits a name or a line into the words the count compares: as the copy check splits them ({@link wordsOf}), with a
 * plural folded to its singular, so that "Labels" is the name "Label".
 *
 * @param text - A name or a line.
 * @returns Its words.
 */
function wordsOfName(text: string): string[] {
  return wordsOf(text).map((word) => foldPlural(word))
}

/**
 * Writes each name of a thing as the words the count compares, once for each spelling: a name that is the title
 * written another way is the title, and of two spellings of one name the first stands for both.
 *
 * @param names - The other names of the thing.
 * @param titleKey - The title's words, joined by spaces.
 * @returns Each name's words joined by spaces, with the name as it is written.
 */
function nameKeysOf(
  names: readonly string[],
  titleKey: string,
): [string, string][] {
  const keyed = names
    .map((name): [string, string] => [wordsOfName(name).join(' '), name])
    .filter(([key]) => key !== '' && key !== titleKey)
  return [...new Map(keyed.toReversed())].toReversed()
}

/**
 * Lists the places where some words stand in a row in a line.
 *
 * @param words - The line's words.
 * @param nameWords - The words to find.
 * @returns The index of each first word, in order.
 */
function startsOf(
  words: readonly string[],
  nameWords: readonly string[],
): number[] {
  return words.flatMap((_, start) =>
    nameWords.every((word, index) => words[start + index] === word)
      ? [start]
      : [],
  )
}

/**
 * Finds the names of an entry's thing that a line quotes, besides its title: each name whose words stand in a row in
 * the line, the longest names first, and a word that one name, or the title, takes counts for no other.
 *
 * @param lookFor - The line.
 * @param title - The entry's title, whose words are taken first and never counted.
 * @param names - The other names of the thing.
 * @returns The names the line quotes, each once.
 */
function namesQuotedIn(
  lookFor: string,
  title: string,
  names: readonly string[],
): string[] {
  const words = wordsOfName(lookFor)
  const titleKey = wordsOfName(title).join(' ')
  const titleCandidate: [string, string | undefined] = [titleKey, undefined]
  const candidates = [titleCandidate, ...nameKeysOf(names, titleKey)].toSorted(
    ([first], [second]) => second.split(' ').length - first.split(' ').length,
  )
  const taken = new Set<number>()
  const quoted = new Set<string>()
  // Each name takes every run of the line's words that spells it and no other name has taken
  for (const [key, name] of candidates) {
    // Each place the name stands is taken by it unless a longer name took a word of it
    for (const start of startsOf(words, key.split(' '))) {
      const places = key.split(' ').map((_, index) => start + index)
      // A run another name took is not this name's
      if (places.some((place) => taken.has(place))) {
        continue
      }
      places.forEach((place) => taken.add(place))
      // The title takes its words without being counted
      if (name !== undefined) {
        quoted.add(name)
      }
    }
  }
  return [...quoted]
}

/**
 * Lists every line under Read or See of a live entry that quotes more than {@link MOST_QUOTED_NAMES} names of its
 * thing: its other names, its kinds, and the names of the inventory rows that lead to it.
 *
 * @param catalog - The catalog.
 * @param rows - The inventory's rows.
 * @returns One line for each: the entry's file, the list, the source's publisher and the names it quotes.
 */
function linesQuotingManyNames(
  catalog: Catalog,
  rows: readonly InventoryRow[],
): string[] {
  const rowNamesById = new Map<string, string[]>()
  // Each row adds its names, and the names its sources write, to the one entry it leads to
  for (const row of rows) {
    const entry = destinationOf(catalog, row)
    // A row that leads nowhere names no entry's thing
    if (entry !== undefined) {
      rowNamesById.set(entry.id, [
        ...(rowNamesById.get(entry.id) ?? []),
        ...namesOf(row),
        ...row.sources.flatMap(({ name }) =>
          name === undefined ? [] : [name],
        ),
      ])
    }
  }
  return shownEntries(catalog).flatMap((entry) => {
    const names = [
      ...entry.otherNames,
      ...(entry.kinds ?? []),
      ...(rowNamesById.get(entry.id) ?? []),
    ]
    return Object.entries({ read: entry.read, see: entry.see }).flatMap(
      ([list, sources]) =>
        sources.flatMap(({ publisher, lookFor }) => {
          const quoted = namesQuotedIn(lookFor, entry.title, names)
          return quoted.length > MOST_QUOTED_NAMES
            ? [`${entry.file} ${list}: ${publisher}: ${quoted.join(', ')}`]
            : []
        }),
    )
  })
}

test("a line under Read that quotes three of its thing's other names is found, while two names, the title and a plural of a name count for no more (#660)", () => {
  // Arrange
  const names = [
    'Fold-out',
    'Paper corner',
    'Tuck bar',
    'Tuck bars',
    'Folding widgets',
  ]

  // Act
  const threeNames = namesQuotedIn(
    'the heading "Folding widget" and the other names fold-out, paper corner and tuck bar',
    'Folding widget',
    names,
  )
  const twoNames = namesQuotedIn(
    'the heading "Folding widgets" with "tuck bars" and "paper corner" among its other names, and how it folds',
    'Folding widget',
    names,
  )

  // Assert
  expect(threeNames).toEqual(['Fold-out', 'Paper corner', 'Tuck bar'])
  expect(twoNames).toEqual(['Paper corner', 'Tuck bar'])
})

test("a Read line that quotes three of an entry's other names and the names of the inventory row that leads to it is found in the catalog, by the entry's file and the names (#660)", () => {
  // Arrange
  const catalog = catalogOnce()
  const quoting: Catalog = {
    ...catalog,
    entries: catalog.entries.map((entry) =>
      entry.id === 'meter'
        ? {
            ...entry,
            read: [
              ...entry.read,
              {
                title: 'Meter',
                url: 'https://vocab.design/meter',
                publisher: 'vocab.design',
                kind: 'Reference',
                lookFor:
                  'the heading "Meter" and the other names capacity indicator, strength meter and usage bar',
              },
            ],
          }
        : entry,
    ),
  }

  // Act
  const lines = linesQuotingManyNames(quoting, readInventory().rows)

  // Assert
  expect(lines).toEqual([
    'content/atlas/components/meter.mdx read: vocab.design: capacity indicator, Strength meter, Usage bar',
  ])
})

test("every line under Read and See quotes a name or two of its thing at most and says what to find, never the page's line of other names (#660)", () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const lines = linesQuotingManyNames(catalog, readInventory().rows)

  // Assert
  expect(lines).toEqual([])
})
