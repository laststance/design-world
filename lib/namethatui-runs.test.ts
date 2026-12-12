import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { expect, test } from 'vitest'

import {
  loadCatalog,
  shownEntries,
  shownVariantsOf,
  specimenFile,
} from './catalog.ts'
import type { Catalog, Variant } from './catalog.ts'
import { readInventory } from './inventory.ts'
import {
  copiedRunsOf,
  formatRunsCheck,
  linesOfPage,
  longCopiedRunsOf,
  namesOfIndex,
  ownTextsOf,
  parseNameThatUiRuns,
  readNameThatUiRuns,
  runsDifferencesOf,
  runsFileOf,
  specimenTextsOf,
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

/** A file of a specimen's folder that a reader of the site meets on the stage or in the registry: no test of it. */
const SPECIMEN_SOURCE = /^(?!.*\.test\.tsx?$).+\.(?:html|tsx?)$/u

/**
 * Lists the files of an entry's specimens: every file of the folders its variants' specimens stand in
 * (`specimens/<entry-id>/`), the specimen itself and the modules beside it, without their tests.
 *
 * @param variants - The entry's live variants.
 * @returns The files' paths from the project's root, sorted.
 *
 * @example
 * ```ts
 * specimenFilesOf(variants) // => ['specimens/waffle-menu/WaffleMenu.tsx', 'specimens/waffle-menu/class-names.ts', …]
 * ```
 */
function specimenFilesOf(variants: readonly Variant[]): string[] {
  const folders = new Set(
    variants.map((variant) => dirname(specimenFile(variant))),
  )
  return [...folders]
    .flatMap((folder) =>
      readdirSync(folder)
        .filter((name) => SPECIMEN_SOURCE.test(name))
        .map((name) => join(folder, name)),
    )
    .toSorted()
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

test('a text that shares eight words in a row with the page of a name its entry is not tied to is found, while seven are a common phrase (#547)', () => {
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
      field: 'describedAs[0]',
      text: 'ours: the folding widget tucks seven paper corners neatly, in a drawer',
    },
    {
      field: 'describedAs[1]',
      text: 'ours: the folding widget tucks seven paper corners, in a drawer',
    },
  ]

  // Act
  const copies = longCopiedRunsOf(texts, runs)

  // Assert
  expect(copies).toEqual([
    {
      field: 'describedAs[0]',
      words: 'the folding widget tucks seven paper corners neatly',
      names: ['Folding Widget'],
    },
  ])
})

test("a static specimen's caption, its attributes' words and its comments are read, and a sentence split by an inline element is still found (#529)", () => {
  // Arrange
  const runs = runsFileOf('2026-12-12', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const html = [
    '<style>/* The folding widget tucks seven paper corners away. */ .note { display: block; }</style>',
    '<p class="cap">Ours: the folding <b>widget</b> tucks seven paper corners.</p>',
    '<button aria-label="the folding widget tucks seven paper corners">Fold</button>',
    '<!-- The folding widget tucks seven paper corners neatly away. -->',
    '<span class="c"><span class="cap">Fold</span><span class="note">Folding widget tucks seven paper corners.</span></span>',
  ].join('\n')

  // Act
  const copies = copiedRunsOf(
    specimenTextsOf('specimens/folding-widget/states.html', html),
    runs,
  )

  // Assert
  expect(copies).toEqual([
    {
      field: 'specimens/folding-widget/states.html',
      words: 'the folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
    {
      field: 'specimens/folding-widget/states.html',
      words: 'the folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
    {
      field: 'specimens/folding-widget/states.html',
      words: 'the folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
    {
      field: 'specimens/folding-widget/states.html',
      words: 'the folding widget tucks seven paper corners neatly away',
      names: ['Folding Widget'],
    },
    {
      field: 'specimens/folding-widget/states.html',
      words: 'folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
  ])
})

test('two labels that a static specimen shows one at a time, each in an element with attributes of its own, are not read as one sentence (#529)', () => {
  // Arrange
  const runs = runsFileOf('2026-12-12', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const html =
    '<p class="who"><span class="w w-1">The folding widget</span><span class="w w-2">tucks seven paper corners</span></p>'

  // Act
  const copies = copiedRunsOf(
    specimenTextsOf('specimens/folding-widget/labels.html', html),
    runs,
  )

  // Assert
  expect(copies).toEqual([])
})

test("a React specimen's strings, its elements' text across a wrapped line and its docstrings are read (#529)", () => {
  // Arrange
  const runs = runsFileOf('2026-12-12', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const source = [
    '/**',
    ' * The folding widget tucks seven',
    ' * paper corners neatly away.',
    ' */',
    'export function Fold(): JSX.Element {',
    "  const hint = 'The folding widget tucks seven paper corners.'",
    '  return (',
    '    <p title={hint}>',
    "      Ours: the folding widget tucks{' '}",
    '      <em>seven</em> paper corners.',
    '    </p>',
    '  )',
    '}',
  ].join('\n')

  // Act
  const copies = copiedRunsOf(
    specimenTextsOf('specimens/folding-widget/Fold.tsx', source),
    runs,
  )

  // Assert
  expect(copies).toEqual([
    {
      field: 'specimens/folding-widget/Fold.tsx',
      words: 'the folding widget tucks seven paper corners neatly away',
      names: ['Folding Widget'],
    },
    {
      field: 'specimens/folding-widget/Fold.tsx',
      words: 'the folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
    {
      field: 'specimens/folding-widget/Fold.tsx',
      words: 'the folding widget tucks seven paper corners',
      names: ['Folding Widget'],
    },
  ])
})

test("the words of a page that a specimen's code holds, in a class list, a style sheet's rules or a line of logic, make no run (#529)", () => {
  // Arrange
  const runs = runsFileOf('2026-12-12', [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ])
  const source = [
    "const face = 'bg-[the_folding_widget_tucks_seven_paper_corners]'",
    'const style = { the: folding, widget: tucks(seven), paper: corners }',
    'if (the < folding) widget = tucks[seven] ? paper : corners',
    '<style>.fold { grid-template-areas: "the folding widget tucks seven paper corners"; }</style>',
  ].join('\n')

  // Act
  const copies = copiedRunsOf(
    specimenTextsOf('specimens/folding-widget/face.ts', source),
    runs,
  )

  // Assert
  expect(copies).toEqual([])
})

test('a page read again whose runs moved, a page the file lacks and a page no longer asked for are each named, while a page a bot wall kept away and the day of the fetch are no difference (#606)', () => {
  // Arrange
  const committed = runsFileOf('2026-12-01', [
    {
      name: 'Same',
      url: 'https://namethatui.com/web/same',
      summary: '',
      html: MADE_UP_PAGE,
    },
    {
      name: 'Moved',
      url: 'https://namethatui.com/web/moved',
      summary: '',
      html: MADE_UP_PAGE,
    },
    {
      name: 'Gone',
      url: 'https://namethatui.com/web/gone',
      summary: '',
      html: MADE_UP_PAGE,
    },
    {
      name: 'Walled',
      url: 'https://namethatui.com/web/walled',
      summary: '',
      html: MADE_UP_PAGE,
    },
  ])
  const fresh = runsFileOf('2026-12-12', [
    {
      name: 'Same',
      url: 'https://namethatui.com/web/same',
      summary: '',
      html: MADE_UP_PAGE,
    },
    {
      name: 'Moved',
      url: 'https://namethatui.com/web/moved',
      summary: '',
      html: '<main><p>The folding widget now tucks eight paper corners away.</p></main>',
    },
    {
      name: 'New',
      url: 'https://namethatui.com/web/new',
      summary: '',
      html: MADE_UP_PAGE,
    },
  ])
  const unread = new Set(['https://namethatui.com/web/walled'])

  // Act
  const differences = runsDifferencesOf(committed, fresh, unread)
  const report = formatRunsCheck(
    'lib/namethatui-runs.json',
    3,
    differences,
    unread,
  )

  // Assert
  expect(report).toBe(
    [
      'lib/namethatui-runs.json: 3 pages read, 1 not read behind a bot wall, 3 differ from the file.',
      '- gone: https://namethatui.com/web/gone',
      '- changed: https://namethatui.com/web/moved',
      '- new: https://namethatui.com/web/new',
      '- not read (bot wall): https://namethatui.com/web/walled',
      'Run the script without --check on a machine that reads the pages, rewrite every run the copy test then finds, and commit lib/namethatui-runs.json.',
    ].join('\n'),
  )
})

test('a check that finds every page as the file holds it reports no difference and no step to take (#606)', () => {
  // Arrange
  const pages = [
    {
      name: 'Folding Widget',
      url: 'https://namethatui.com/web/folding-widget',
      summary: 'A widget that folds',
      html: MADE_UP_PAGE,
    },
  ]
  const committed = runsFileOf('2026-12-01', pages)
  const fresh = runsFileOf('2026-12-12', pages)

  // Act
  const differences = runsDifferencesOf(committed, fresh, new Set())
  const report = formatRunsCheck(
    'lib/namethatui-runs.json',
    1,
    differences,
    new Set(),
  )

  // Assert
  expect(report).toBe(
    'lib/namethatui-runs.json: 1 pages read, 0 not read behind a bot wall, 0 differ from the file.',
  )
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

test('no specimen of an entry copies a run of six words from the NameThatUI page of a name the entry is tied to, in what it shows, its strings or its comments (#529)', () => {
  // Arrange
  const catalog = catalogOnce()
  const runs = readNameThatUiRuns()
  const tied = tiedNamesOf(catalog, readInventory().rows, runs)

  // Act
  const copies = [...tied].flatMap(([entry, names]) =>
    specimenFilesOf(shownVariantsOf(catalog, entry)).flatMap((file) =>
      copiedRunsOf(
        specimenTextsOf(file, readFileSync(file, 'utf8')),
        runs,
        new Set(names),
      ).map(
        ({ words, names: holders }) =>
          `${file}: "${words}" (${holders.join(', ')})`,
      ),
    ),
  )

  // Assert
  expect(copies).toEqual([])
})

test('an entry is held to the NameThatUI page of a row whose names name it even where the row leads to another entry, as before #829', () => {
  // Arrange
  const catalog = catalogOnce()
  const runs = readNameThatUiRuns()

  // Act
  const tied = [...tiedNamesOf(catalog, readInventory().rows, runs)]
  const namesOfEntry = (id: string): string[] =>
    tied.find(([entry]) => entry.id === id)?.[1] ?? []

  // Assert
  expect(namesOfEntry('site-header')).toContain('Menu Bar')
  expect(namesOfEntry('toggle-group')).toContain('Segmented Control')
  expect(namesOfEntry('text-input')).toContain('Form Field')
  expect(namesOfEntry('backdrop-blur')).toContain('Glassmorphism')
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

test('no entry shares a stretch of eight words or more with any NameThatUI page, tied to it or not (#547)', () => {
  // Arrange
  const catalog = catalogOnce()
  const runs = readNameThatUiRuns()

  // Act
  const copies = shownEntries(catalog).flatMap((entry) =>
    longCopiedRunsOf(
      ownTextsOf(entry, shownVariantsOf(catalog, entry)),
      runs,
    ).map(
      ({ field, words, names }) =>
        `${entry.file} ${field}: "${words}" (${names.join(', ')})`,
    ),
  )

  // Assert
  expect(copies).toEqual([])
})
