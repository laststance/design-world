import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { expect, test } from 'vitest'

import {
  loadCatalog,
  shownEntries,
  shownVariantsOf,
  specimenFile,
} from './catalog.ts'
import type { Catalog, Entry } from './catalog.ts'
import { readInventory } from './inventory.ts'
import type { InventoryRow } from './inventory.ts'
import { copiedRunsOf, ownTextsOf, specimenTextsOf } from './namethatui-runs.ts'
import {
  nameOfVocabPage,
  parseVocabDesignRuns,
  readVocabDesignRuns,
  tiedVocabPagesOf,
  vocabPagesCitedBy,
  vocabPagesOfFile,
  vocabRunsFileOf,
  vocabRunsOfPages,
} from './vocab-design-runs.ts'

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

/** A file of a specimen's folder that a reader meets on the stage or in the registry: an `.html` or a module, no test. */
const READ_SPECIMEN_FILE = /^(?!.*\.test\.tsx?$).+\.(?:html|tsx?)$/u

/**
 * Lists the files of the folders an entry's live variants run their specimens from (`specimens/<entry-id>/`): the
 * specimens and the modules beside them, as the NameThatUI test of `lib/namethatui-runs.test.ts` reads them.
 *
 * @param catalog - The catalog, whose variants of the entry are read.
 * @param entry - A live entry.
 * @returns The files' paths from the project's root, sorted.
 *
 * @example
 * ```ts
 * filesOfSpecimensOf(catalog, meter) // => ['specimens/meter/Meter.tsx', 'specimens/meter/meter-model.ts']
 * ```
 */
function filesOfSpecimensOf(catalog: Catalog, entry: Entry): string[] {
  const folders = new Set(
    shownVariantsOf(catalog, entry).map((variant) =>
      dirname(specimenFile(variant)),
    ),
  )
  const files: string[] = []
  // Each folder gives every file a reader meets, its tests left out
  for (const folder of folders) {
    files.push(
      ...readdirSync(folder)
        .filter((name) => READ_SPECIMEN_FILE.test(name))
        .map((name) => join(folder, name)),
    )
  }
  return files.toSorted()
}

/** A page made up for the tests, in the shape of a vocab.design page: a frame around a main part with a heading. */
const MADE_UP_PAGE =
  '<html><body><nav>Every term</nav><main><p>component · paper</p><h1 class="title">Folding <b>widget</b></h1><p>A folding widget tucks seven paper corners neatly away.<script>count()</script></p></main><footer>Made by someone</footer></body></html>'

/** A second made-up page, of another term. */
const OTHER_MADE_UP_PAGE =
  '<html><body><main><h1>Paper look</h1><p>The paper look lays every card on a soft grey desk.</p></main></body></html>'

/**
 * Makes an entry that cites the given addresses under Read and nothing under See, for the tests of what an entry cites.
 *
 * @param urls - The addresses it cites.
 * @returns The entry: only its sources are read by the functions under test.
 */
function entryCiting(urls: readonly string[]): Entry {
  const [first] = shownEntries(catalogOnce())
  // A catalog with no entry has none to dress
  if (first === undefined) {
    throw new Error('The catalog holds no entry.')
  }
  return {
    ...first,
    read: urls.map((url) => ({
      title: 'A source',
      url,
      publisher: 'A publisher',
      kind: 'Reference',
      lookFor: 'the definition',
    })),
    see: [],
  }
}

test("a vocab.design page's name is the text of its first-level heading, whatever inline elements it holds", () => {
  // Arrange
  const page = MADE_UP_PAGE

  // Act
  const name = nameOfVocabPage(page, 'https://vocab.design/folding-widget')

  // Assert
  expect(name).toBe('Folding widget')
})

test('a page with no first-level heading in its main part is refused with its address, because the file would hold no name for its runs', () => {
  // Arrange
  const page =
    '<html><body><h1>Every term</h1><main><p>Only a paragraph</p></main></body></html>'

  // Act
  const read = (): string =>
    nameOfVocabPage(page, 'https://vocab.design/folding-widget')

  // Assert
  expect(read).toThrow(
    'https://vocab.design/folding-widget has no <h1> heading in its main part',
  )
})

test('an alias page that only refreshes to its term has no main part and is refused, so that the citation is pointed at the term itself', () => {
  // Arrange
  const page =
    '<html><head><meta http-equiv="refresh" content="0; url=/chip"></head><body></body></html>'

  // Act
  const read = (): string => nameOfVocabPage(page, 'https://vocab.design/pill')

  // Assert
  expect(read).toThrow(
    "it is an alias page that refreshes to its term's page, whose address the citation should hold",
  )
})

test('the vocab.design pages an entry cites are its addresses on that site, with or without www, each once, without a part of a page or a slash at its end', () => {
  // Arrange
  const entry = entryCiting([
    'https://vocab.design/chip',
    'https://namethatui.com/web/chip',
    'https://vocab.design/chip/#demo',
    'https://vocab.design/tag',
    'https://www.vocab.design/toast',
  ])

  // Act
  const pages = vocabPagesCitedBy(entry)

  // Assert
  expect(pages).toEqual([
    'https://vocab.design/chip',
    'https://vocab.design/tag',
    'https://www.vocab.design/toast',
  ])
})

test('a text that shares six words in a row with a vocab.design page its entry cites is found, with every word of the shared stretch', () => {
  // Arrange
  const runs = vocabRunsFileOf('2026-12-10', [
    { url: 'https://vocab.design/folding-widget', html: MADE_UP_PAGE },
    { url: 'https://vocab.design/paper-look', html: OTHER_MADE_UP_PAGE },
  ])
  const entry = entryCiting(['https://vocab.design/folding-widget'])
  const texts = [
    {
      field: 'description',
      text: 'Ours says a folding widget tucks seven paper corners in a drawer.',
    },
  ]

  // Act
  const copies = copiedRunsOf(
    texts,
    vocabRunsOfPages(vocabPagesCitedBy(entry), runs),
  )

  // Assert
  expect(copies).toEqual([
    {
      field: 'description',
      words: 'a folding widget tucks seven paper corners',
      names: ['Folding widget'],
    },
  ])
})

test('a run shared with a vocab.design page the entry does not cite does not count against it', () => {
  // Arrange
  const runs = vocabRunsFileOf('2026-12-10', [
    { url: 'https://vocab.design/folding-widget', html: MADE_UP_PAGE },
    { url: 'https://vocab.design/paper-look', html: OTHER_MADE_UP_PAGE },
  ])
  const entry = entryCiting(['https://vocab.design/paper-look'])
  const texts = [
    {
      field: 'usedFor',
      text: 'A folding widget tucks seven paper corners neatly away.',
    },
  ]

  // Act
  const copies = copiedRunsOf(
    texts,
    vocabRunsOfPages(vocabPagesCitedBy(entry), runs),
  )

  // Assert
  expect(copies).toEqual([])
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=a vocab.design page that an entry cites under See is held against its words, as a page under Read is
// (DESIGN.md: "under Read or See"); fails_when=vocabPagesCitedBy reads the Read list alone; why_new=the tests above build
// entries with no See line and no live entry cites vocab.design under See, so the catalog's tests pass either way;
// seam=none; no_claim=the entry is the catalog's first with its sources replaced, and the pages are made up
test('a text that shares six words in a row with a vocab.design page its entry cites under See is found, as under Read', () => {
  // Arrange
  const runs = vocabRunsFileOf('2026-12-10', [
    { url: 'https://vocab.design/folding-widget', html: MADE_UP_PAGE },
    { url: 'https://vocab.design/paper-look', html: OTHER_MADE_UP_PAGE },
  ])
  const entry: Entry = {
    ...entryCiting(['https://namethatui.com/web/folding-widget']),
    see: [
      {
        title: 'A source',
        url: 'https://vocab.design/folding-widget',
        publisher: 'A publisher',
        kind: 'Reference',
        lookFor: 'the definition',
      },
    ],
  }
  const texts = [
    {
      field: 'definition',
      text: 'Ours says a folding widget tucks seven paper corners in a drawer.',
    },
  ]

  // Act
  const copies = copiedRunsOf(
    texts,
    vocabRunsOfPages(vocabPagesCitedBy(entry), runs),
  )

  // Assert
  expect(copies).toEqual([
    {
      field: 'definition',
      words: 'a folding widget tucks seven paper corners',
      names: ['Folding widget'],
    },
  ])
})

// Test coverage audit of the ship workflow, pass 1.
// Value: protects=a cited page whose main part holds no run of six words (a page drawn by script) is refused, so the file
// never holds a page that no text can match; fails_when=the file's schema no longer asks each page for one hash or more;
// why_new=every made-up page above holds runs, and the NameThatUI tests hand no empty page either; seam=none;
// no_claim=the page is made up; what vocab.design serves today is not fetched
test('a cited page whose main part holds no six words in a row is refused, so the file never holds a page that no text can match', () => {
  // Arrange
  const pages = [
    {
      url: 'https://vocab.design/chip',
      html: '<html><body><main><h1>Chip</h1><p>Loading the term</p></main></body></html>',
    },
  ]

  // Act
  const make = (): unknown => vocabRunsFileOf('2026-12-10', pages)

  // Assert
  expect(make).toThrow(/"path": \[\s*"names",\s*0,\s*"hashes"\s*\]/u)
})

test('the file of vocab.design runs refuses a sentence in place of a hash, so no text of a page can be kept in it', () => {
  // Arrange
  const text = JSON.stringify({
    fetchedOn: '2026-12-10',
    site: 'https://vocab.design',
    runWords: 6,
    hashDigits: 16,
    names: [
      {
        name: 'Folding widget',
        url: 'https://vocab.design/folding-widget',
        hashes: ['a folding widget tucks seven paper'],
      },
    ],
  })

  // Act
  const parse = (): unknown => parseVocabDesignRuns(text)

  // Assert
  expect(parse).toThrow('A hash is 16 digits of 0-9 and a-f.')
})

test('an entry is tied to the vocab.design page of the inventory row that names it even when it cites no page of the site, so that dropping its Read line does not drop the check (#606)', () => {
  // Arrange
  const catalog = catalogOnce()
  const [entry] = shownEntries(catalog)
  // A catalog with no entry has none to tie
  if (entry === undefined) {
    throw new Error('The catalog holds no entry.')
  }
  const uncited: Catalog = {
    ...catalog,
    entries: catalog.entries.map((each) =>
      each.id === entry.id ? { ...each, read: [], see: [] } : each,
    ),
  }
  const row: InventoryRow = {
    name: entry.title,
    category: 'components',
    spellings: [],
    sources: [
      { source: 'vocab-design', url: 'https://vocab.design/folding-widget/' },
      { source: 'component-gallery', url: 'https://component.gallery/x/' },
    ],
  }

  // Act
  const pages = [...tiedVocabPagesOf(uncited, [row])].find(
    ([tiedEntry]) => tiedEntry.id === entry.id,
  )?.[1]

  // Assert
  expect(pages).toEqual(['https://vocab.design/folding-widget'])
})

test('every vocab.design page a live entry is tied to has its runs in the file, once (pnpm vocab:runs adds a new one)', () => {
  // Arrange
  const pagesOfFile = vocabPagesOfFile(catalogOnce(), readInventory().rows)
  const runs = readVocabDesignRuns()

  // Act
  const pagesInFile = runs.names.map(({ url }) => url)
  const missing = pagesOfFile.filter((url) => !pagesInFile.includes(url))

  // Assert
  expect(missing).toEqual([])
  expect(new Set(pagesInFile).size).toBe(pagesInFile.length)
})

test('no entry copies a run of six words from a vocab.design page it is tied to, cited or led to by its inventory row (PRODUCT_GOAL.md: 文は写さない)', () => {
  // Arrange
  const catalog = catalogOnce()
  const runs = readVocabDesignRuns()
  const tied = tiedVocabPagesOf(catalog, readInventory().rows)

  // Act
  const copies = [...tied].flatMap(([entry, pages]) =>
    copiedRunsOf(
      ownTextsOf(entry, shownVariantsOf(catalog, entry)),
      vocabRunsOfPages(pages, runs),
    ).map(
      ({ field, words, names }) =>
        `${entry.file} ${field}: "${words}" (${names.join(', ')})`,
    ),
  )

  // Assert
  expect(copies).toEqual([])
})

test("a specimen that tells a tied vocab.design page's sentence in its caption or its docstring is found, while a page the entry is not tied to does not count against it (#863)", () => {
  // Arrange
  const runs = vocabRunsFileOf('2026-12-12', [
    { url: 'https://vocab.design/folding-widget', html: MADE_UP_PAGE },
    { url: 'https://vocab.design/paper-look', html: OTHER_MADE_UP_PAGE },
  ])
  const entry = entryCiting(['https://vocab.design/folding-widget'])
  const html = [
    '<figure class="sp">',
    '<p class="cap">Here a folding <b>widget</b> tucks seven paper corners into the tray.</p>',
    '<p class="cap">The paper look lays every card on a soft grey desk.</p>',
    '</figure>',
  ].join('\n')
  const source = [
    '/**',
    ' * The fold: a folding widget tucks seven',
    ' * paper corners neatly away on a press.',
    ' */',
    "export const label = 'Folding widget'",
  ].join('\n')

  // Act
  const copies = copiedRunsOf(
    [
      ...specimenTextsOf('specimens/folding-widget/states.html', html),
      ...specimenTextsOf('specimens/folding-widget/Fold.tsx', source),
    ],
    vocabRunsOfPages(vocabPagesCitedBy(entry), runs),
  )

  // Assert
  expect(copies).toEqual([
    {
      field: 'specimens/folding-widget/states.html',
      words: 'a folding widget tucks seven paper corners',
      names: ['Folding widget'],
    },
    {
      field: 'specimens/folding-widget/Fold.tsx',
      words: 'a folding widget tucks seven paper corners neatly away',
      names: ['Folding widget'],
    },
  ])
})

/**
 * The entries tied to a vocab.design page in parts, each a test of its own: every file of their specimens is 11 MB of
 * text, some 438,000 runs of six words to hash, and one test of all 385 entries took 0.8 s under the coverage of the
 * unit suite on the development machine, which CI's runners take about three times as long over (the test of the
 * entries' own words above: 0.28 s on that machine, 0.87 s in CI), past the 2 s a test of the suite may take; a part
 * takes a quarter of it, 0.2 to 0.28 s on that machine.
 */
const SPECIMEN_PARTS = 4

// Each part of the tied entries, every file of their specimens held to the pages each entry is tied to
for (let part = 0; part < SPECIMEN_PARTS; part += 1) {
  test(`no specimen of an entry copies a run of six words from a vocab.design page the entry is tied to, in what it shows, its strings or its comments (#863, part ${String(part + 1)} of ${String(SPECIMEN_PARTS)})`, () => {
    // Arrange
    const catalog = catalogOnce()
    const runs = readVocabDesignRuns()
    const tied = [...tiedVocabPagesOf(catalog, readInventory().rows)]
    const size = Math.ceil(tied.length / SPECIMEN_PARTS)
    const inPart = tied.slice(part * size, (part + 1) * size)

    // Act
    const copies = inPart.flatMap(([entry, pages]) => {
      const runsOfPages = vocabRunsOfPages(pages, runs)
      return filesOfSpecimensOf(catalog, entry).flatMap((file) =>
        copiedRunsOf(
          specimenTextsOf(file, readFileSync(file, 'utf8')),
          runsOfPages,
        ).map(
          ({ words, names }) => `${file}: "${words}" (${names.join(', ')})`,
        ),
      )
    })

    // Assert
    expect(copies).toEqual([])
  })
}
