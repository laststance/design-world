import { expect, test } from 'vitest'

import { loadCatalog, shownVariantsOf } from './catalog.ts'
import type { Catalog } from './catalog.ts'
import { readInventory } from './inventory.ts'
import {
  copiedRunsOf,
  linesOfPage,
  namesOfIndex,
  ownTextsOf,
  parseNameThatUiRuns,
  readNameThatUiRuns,
  runsFileOf,
  tiedNamesOf,
  wordsOf,
} from './namethatui-runs.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 * @throws When the content has a problem, as {@link loadCatalog} does.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** A page made up for the tests, in the shape of a NameThatUI page: a frame around a main part. */
const MADE_UP_PAGE =
  '<html><body><nav>Index of every widget</nav><main><h1>Folding <b>widget</b></h1><!-- --><p>The folding widget tucks seven paper corners neatly away.<script>count()</script></p></main><footer>Made by someone</footer></body></html>'

test('the index reader keeps the names of the three sections of names and leaves out the guides', () => {
  // Arrange
  const index = [
    '# Made-up index',
    '## Web elements',
    '- [Folding Widget](https://namethatui.com/web/folding-widget): A widget that folds',
    '## Visual styles (Name That Vibe)',
    '- [Paper Look](https://namethatui.com/styles/paper-look): Flat paper',
    '## Guides',
    '- [How we write](https://namethatui.com/method): how the pages are made',
  ].join('\n')

  // Act
  const names = namesOfIndex(index)

  // Assert
  expect(names).toEqual([
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
    },
    {
      name: 'Paper Look',
      url: 'https://namethatui.com/styles/paper-look',
      summary: 'Flat paper',
    },
  ])
})

test("a page's text is its main part, one block to a line, with its characters decoded and its scripts and frame left out", () => {
  // Arrange
  const page =
    '<html><nav>Menu</nav><main><h1>Wide <b>thing</b></h1><p>It&#x27;s one&nbsp;line &amp; more.<script>run()</script></p></main><footer>End</footer></html>'

  // Act
  const lines = linesOfPage(page)

  // Assert
  expect(lines).toEqual(['Wide thing', "It's one line & more."])
})

test('a line break inside a paragraph and a word split across two inline elements read as a browser draws them, so no run is cut', () => {
  // Arrange
  const page =
    '<main><p>Pick one value\nfrom the drop<b>down</b> list&rsquo;s rows.</p></main>'

  // Act
  const lines = linesOfPage(page)

  // Assert
  expect(lines).toEqual(['Pick one value from the dropdown list\u2019s rows.'])
})

test('an index written with Windows line ends still gives its names', () => {
  // Arrange
  const index =
    '## Web elements\r\n- [Folding Widget](https://namethatui.com/web/folding-widget): A widget that folds\r\n'

  // Act
  const names = namesOfIndex(index)

  // Assert
  expect(names).toEqual([
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
    },
  ])
})

test('a page with no main part is refused, because its runs would hold only the frame of the site', () => {
  // Arrange
  const page = '<html><body><p>Only a frame</p></body></html>'

  // Act
  const read = (): string[] => linesOfPage(page)

  // Assert
  expect(read).toThrow('The page has no <main> element: its shape changed.')
})

test('words are compared in lower case, without the marks inside them and in British spelling, so a respelled copy is still found', () => {
  // Arrange
  const text = "The App's Color-picker"

  // Act
  const words = wordsOf(text)

  // Assert
  expect(words).toEqual(['the', 'apps', 'colour', 'picker'])
})

test('a text that shares six words in a row with a page is found, with every word of the shared stretch', () => {
  // Arrange
  const runs = runsFileOf('2026-12-10', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const texts = [
    {
      field: 'description',
      text: 'Ours says the folding widget tucks seven paper corners in a drawer.',
    },
  ]

  // Act
  const copies = copiedRunsOf(texts, runs)

  // Assert
  expect(copies).toEqual([
    {
      field: 'description',
      words: 'the folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
  ])
})

test('a text that shares only five words in a row with a page is its own', () => {
  // Arrange
  const runs = runsFileOf('2026-12-10', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const texts = [
    {
      field: 'description',
      text: 'The folding widget tucks seven sheets away.',
    },
  ]

  // Act
  const copies = copiedRunsOf(texts, runs)

  // Assert
  expect(copies).toEqual([])
})

test('a run shared with the page of a name the entry is not tied to does not count against it', () => {
  // Arrange
  const runs = runsFileOf('2026-12-10', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const texts = [
    {
      field: 'checks[0]',
      text: 'The folding widget tucks seven paper corners neatly away.',
    },
  ]

  // Act
  const copies = copiedRunsOf(texts, runs, new Set(['Paper Look']))

  // Assert
  expect(copies).toEqual([])
})

test('the file of runs refuses a sentence in place of a hash, so no text of a page can be kept in it', () => {
  // Arrange
  const text = JSON.stringify({
    fetchedOn: '2026-12-10',
    index: 'https://namethatui.com/llms.txt',
    runWords: 6,
    hashDigits: 16,
    names: [
      {
        name: 'Folding Widget',
        url: 'https://namethatui.com/web/folding-widget',
        hashes: ['the folding widget tucks seven paper'],
      },
    ],
  })

  // Act
  const parse = (): unknown => parseNameThatUiRuns(text)

  // Assert
  expect(parse).toThrow('A hash is 16 digits of 0-9 and a-f.')
})

test('the file of runs holds each of the 115 names of NameThatUI once, each with the hashes of its page', () => {
  // Arrange
  const runs = readNameThatUiRuns()

  // Act
  const names = new Set(runs.names.map(({ name }) => name))
  const withoutHashes = runs.names.filter(({ hashes }) => hashes.length === 0)

  // Assert
  expect(names.size).toBe(115)
  expect(runs.names).toHaveLength(115)
  expect(withoutHashes).toEqual([])
})

test('no entry copies a run of six words from the NameThatUI page of a name it is tied to (PRODUCT_GOAL.md: 文は写さない)', () => {
  // Arrange
  const catalog = catalogOnce()
  const runs = readNameThatUiRuns()
  const tied = tiedNamesOf(catalog, readInventory().rows, runs)

  // Act
  const copies = [...tied].flatMap(([entry, names]) =>
    copiedRunsOf(
      ownTextsOf(entry, shownVariantsOf(catalog, entry)),
      runs,
      new Set(names),
    ).map(
      ({ field, words, names: holders }) =>
        `${entry.file} ${field}: "${words}" (${holders.join(', ')})`,
    ),
  )

  // Assert
  expect(copies).toEqual([])
})

test('every NameThatUI name is tied to at least one live entry, so the copy check reaches each page', () => {
  // Arrange
  const catalog = catalogOnce()
  const runs = readNameThatUiRuns()

  // Act
  const tiedNames = new Set(
    [...tiedNamesOf(catalog, readInventory().rows, runs).values()].flat(),
  )
  const untied = runs.names
    .map(({ name }) => name)
    .filter((name) => !tiedNames.has(name))

  // Assert
  expect(untied).toEqual([])
})
