import { expect, test } from 'vitest'

import { loadCatalog } from './catalog.ts'
import type { Catalog, Entry } from './catalog.ts'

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
 * reader learns the page's title and no fact to check there. "below" and a closing stop are the same line.
 */
const ONLY_A_HEADING = /^the heading "[^"]*" and the text (?:under|below) it\.?$/iu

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
    ...[
      ...catalog.decisions,
      ...catalog.exhibitions,
      ...catalog.systems,
    ].map((page) => ({ file: page.file, lists: { read: page.read } })),
  ]
  return pages.flatMap(({ file, lists }) =>
    Object.entries(lists).flatMap(([list, sources]) =>
      sources
        .filter((source) => ONLY_A_HEADING.test(source.lookFor.trim()))
        .map(
          (source) =>
            `${file} ${list}: ${source.title}: ${source.lookFor}`,
        ),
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

test('a "Look for" that names only a heading is found in an entry, under See as under Read, in either wording', () => {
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
        ],
        see: [
          {
            ...source,
            lookFor: 'The heading "Button Pattern" and the text below it.',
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
    'content/atlas/components/made-up.mdx see: Button Pattern: The heading "Button Pattern" and the text below it.',
  ])
})
