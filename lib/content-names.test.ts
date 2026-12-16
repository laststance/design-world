import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { loadCatalog } from './catalog.ts'
import type { Catalog } from './catalog.ts'
import { CSS_HYPHENATED_NAMES, codeSpansOf, proseRunsOf } from './code-spans.ts'
import { ENGLISH_TOO, cssNamesIn, readCssNames } from './css-names.ts'

/** The keys of a page's frontmatter that hold a sentence, which a page writes as plain words. */
const SENTENCE_KEYS = new Set([
  'description',
  'question',
  'chooseWhen',
  'lookFor',
  'checks',
  'summary',
  'tryThis',
  'goodFor',
  'openWhen',
  'text',
  'says',
  'whatItIs',
  'servesWhom',
  'limits',
])

/** Longest CSS names first so compound names match ahead of prefixes. */
const CSS_NAMES = [...CSS_HYPHENATED_NAMES].toSorted(
  (first, second) => second.length - first.length,
)

/**
 * The forms of a name that is code and has a hyphen: a CSS function (`cubic-bezier(`), an ARIA attribute
 * (`aria-current="page"`), a CSS name of {@link CSS_HYPHENATED_NAMES}, and a name that ends in a number
 * (`potion-multilingual-128M`, a model's id).
 */
const NAME_AS_WORDS = new RegExp(
  [
    String.raw`[a-z]+(?:-[a-z0-9]+)+\(`,
    ...[
      String.raw`aria-(?!apg(?![\w-]))[a-z-]+(?:="[^"]*")?`,
      String.raw`(?:${CSS_NAMES.join('|')})`,
      String.raw`[a-z]+(?:-[a-z]+)+-\d+[A-Za-z]*`,
    ].map((form) => String.raw`${form}(?![\w-])`),
  ]
    .map((form) => String.raw`(?<![\w\x60/.#-])${form}`)
    .join('|'),
  'gu',
)

/** The parts of a text that are no plain words: a name in code, a tag of a component, a quoted term and an address. */
const NOT_PLAIN_WORDS =
  /`[^`\n]*`|<[A-Za-z][^>]*>|"[^"\n]*"|https?:\/\/\S+|\]\([^)]*\)/gu

/**
 * Finds the names with a hyphen that a text writes as plain words, where they would break at the hyphen at the end of a
 * line, and that stand in backticks as code instead (DESIGN.md, "Type").
 *
 * @param text - Words as a page writes them, with a name in code between backticks.
 * @returns The names written as plain words, in the order they stand.
 */
function namesWrittenAsWords(text: string): string[] {
  return [...text.replaceAll(NOT_PLAIN_WORDS, ' ').matchAll(NAME_AS_WORDS)].map(
    ([name]) => name,
  )
}

/**
 * Collects every sentence of a content file that is plain text: its body, and the strings under the keys of its
 * frontmatter that hold a sentence.
 *
 * @param source - The file's text.
 * @returns The sentences, body first.
 */
function sentencesOf(source: string): string[] {
  const parts = /^---\n(?<front>[\s\S]*?)\n---\n(?<body>[\s\S]*)$/u.exec(source)
  const sentences = [
    (parts?.groups?.body ?? '').replaceAll(/```[\s\S]*?```/gu, ' '),
  ]
  // Each string of the frontmatter, under the key it stands in
  const collect = (value: unknown, key: string): void => {
    // A list holds more of the same key
    if (Array.isArray(value)) {
      // Each item of the list
      for (const item of value) {
        collect(item, key)
      }
    } else if (typeof value === 'object' && value !== null) {
      // Each key of the mapping, with the value under it
      for (const [name, inner] of Object.entries(value)) {
        collect(inner, name)
      }
    } else if (typeof value === 'string' && SENTENCE_KEYS.has(key)) {
      sentences.push(value)
    }
  }
  collect(parse(parts?.groups?.front ?? ''), '')
  return sentences
}

/**
 * Lists the content files of the site's own pages: everything under `content/` except the Atlas, whose entries are
 * written for the catalog and read through its own rules.
 *
 * @param folder - The folder to list.
 * @returns The paths of the `.mdx` files, relative to the project's root.
 */
function ownPageFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    // The Atlas is left out
    if (entry.isDirectory()) {
      return path === join('content', 'atlas') ? [] : ownPageFiles(path)
    }
    return entry.name.endsWith('.mdx') ? [path] : []
  })
}

test('names a CSS function, a CSS keyword and a model id that a sentence writes as plain words, and none that stands in backticks', () => {
  // Arrange
  const asWords =
    'The keywords are ease-in and ease-out. A cubic-bezier(0.16, 1, 0.3, 1) curve, from potion-multilingual-128M.'
  const inCode =
    'The keywords are `ease-in` and `ease-out`. A `cubic-bezier(0.16, 1, 0.3, 1)` curve, from `potion-multilingual-128M`.'

  // Act
  const written = namesWrittenAsWords(asWords)
  const coded = namesWrittenAsWords(inCode)

  // Assert
  expect(written).toEqual([
    'ease-in',
    'ease-out',
    'cubic-bezier(',
    'potion-multilingual-128M',
  ])
  expect(coded).toEqual([])
})

test('leaves an address, a quoted term, a component tag and an ordinary hyphenated word alone', () => {
  // Arrange
  const text =
    'A well-known <ExhibitionPiece id="easing-twelve-curves--curves" /> "ease-in" at https://example.com/ease-in-out and [it](/atlas/ease-out).'

  // Act
  const written = namesWrittenAsWords(text)

  // Assert
  expect(written).toEqual([])
})

test("every CSS name and every model id in the site's own pages stands in backticks, so that it is one unit and never breaks at its hyphen", () => {
  // Arrange
  const files = ownPageFiles('content')

  // Act
  const faults = files.flatMap((file) =>
    sentencesOf(readFileSync(file, 'utf8')).flatMap((sentence) =>
      namesWrittenAsWords(sentence).map((name) => `${file}: ${name}`),
    ),
  )

  // Assert
  // A scan that read no page would pass on nothing
  expect(files.length).toBeGreaterThan(20)
  expect(faults).toEqual([])
})

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** A sentence that a page draws: where it stands, its words, what tells whether it speaks of CSS, and how it is drawn. */
interface DrawnText {
  /** The file and the key it stands at, as a fault names it. */
  readonly where: string
  /** The sentence as its file writes it, with a name in code between backticks. */
  readonly text: string
  /** The sentence with what it is about: a Look for line's source title, which says whether it speaks of CSS. */
  readonly context: string
  /**
   * How the page draws it: `features/entry/ProseRuns.astro` and the stage's side panel draw a name in backticks, an ARIA
   * attribute, a CSS function with its brackets and a name of {@link CSS_HYPHENATED_NAMES} as code
   * ({@link proseRunsOf}); an exhibition piece's Try line draws only a name in backticks ({@link codeSpansOf}).
   */
  readonly drawnBy: 'prose runs' | 'code spans'
}

/**
 * Lists every sentence of the catalog that a page draws with its names in code: the Look for line of each source that
 * `EntrySources.astro` draws (an entry's, a decision's, a system's and an exhibition's Read and See, a pick's Find
 * in), with the source's title, each difference of Not the same as, Used for and each check of an entry and each check
 * of a decision (the page and its stage's side panel), each variant's Kept because, each Choose when of a decision,
 * each token card of a system, and each exhibition piece's Try line.
 *
 * @param catalog - The catalog.
 * @returns The sentences, with what each is about.
 */
function textsDrawnWithCode(catalog: Catalog): DrawnText[] {
  const prose = (where: string, text: string, about = ''): DrawnText => ({
    where,
    text,
    context: `${about} ${text}`,
    drawnBy: 'prose runs',
  })
  const lookFor = (
    file: string,
    sources: readonly { readonly title: string; readonly lookFor: string }[],
  ): DrawnText[] =>
    sources.map((source) =>
      prose(`${file} lookFor`, source.lookFor, source.title),
    )
  return [
    ...catalog.entries.flatMap((entry) => [
      ...lookFor(entry.file, [...entry.read, ...entry.see]),
      ...entry.notTheSameAs.map((near) =>
        prose(`${entry.file} difference`, near.difference),
      ),
      prose(`${entry.file} usedFor`, entry.usedFor),
      ...entry.checks.map((check) => prose(`${entry.file} checks`, check)),
    ]),
    ...catalog.variants.map((variant) =>
      prose(`${variant.file} keptBecause`, variant.keptBecause),
    ),
    ...catalog.decisions.flatMap((decision) => [
      ...lookFor(decision.file, decision.read),
      ...decision.checks.map((check) =>
        prose(`${decision.file} checks`, check),
      ),
      ...decision.variants.map((compared) =>
        prose(`${decision.file} chooseWhen`, compared.chooseWhen),
      ),
    ]),
    ...catalog.systems.flatMap((system) => lookFor(system.file, system.read)),
    ...catalog.exhibitions.flatMap((exhibition) =>
      lookFor(exhibition.file, exhibition.read),
    ),
    ...catalog.picks.flatMap((pick) => lookFor(pick.file, pick.findIn)),
    ...catalog.galleries.flatMap((gallery) => [
      prose(`galleries ${gallery.name} goodFor`, gallery.goodFor, gallery.name),
      prose(
        `galleries ${gallery.name} openWhen`,
        gallery.openWhen,
        gallery.name,
      ),
    ]),
    ...catalog.systems.flatMap((system) =>
      system.tokens.map((token) => prose(`${system.file} tokens`, token.says)),
    ),
    ...catalog.exhibitions.flatMap((exhibition) =>
      exhibition.pieces.map((piece): DrawnText => ({
        where: `${exhibition.file} tryThis`,
        text: piece.tryThis,
        context: piece.tryThis,
        drawnBy: 'code spans',
      })),
    ),
  ]
}

/**
 * Names the CSS names that a page draws as plain words in a sentence, where a line may break them at a hyphen: the
 * words the page leaves out of code, read with the rule of the complete source ({@link cssNamesIn}).
 *
 * @param drawn - The sentence, with what it is about and how the page draws it.
 * @returns The names the page draws as plain words, in the order they stand.
 */
function cssNamesDrawnAsWords(drawn: DrawnText): string[] {
  const runs =
    drawn.drawnBy === 'prose runs'
      ? proseRunsOf(drawn.text)
      : codeSpansOf(drawn.text)
  return runs
    .filter((run) => !run.isCode)
    .flatMap((run) => cssNamesIn(run.text, drawn.context, readCssNames()))
}

test('every CSS name that a page draws in a sentence of the catalog stands as code, by the complete source of CSS names, so that no line breaks it at its hyphen (#1072)', () => {
  // Arrange
  const texts = textsDrawnWithCode(catalogOnce())

  // Act
  const faults = texts.flatMap((drawn) =>
    cssNamesDrawnAsWords(drawn).map(
      (name) =>
        `${drawn.where}: ${name} is a CSS name of @webref/css${ENGLISH_TOO.has(name) ? ' where its sentence speaks of CSS' : ''}, drawn as plain words: write it in backticks${ENGLISH_TOO.has(name) ? ', or say the English in other words' : ''}`,
    ),
  )

  // Assert
  // A read of no sentence would pass on nothing
  expect(texts.length).toBeGreaterThan(5000)
  expect(faults).toEqual([])
})

/** A quotation mark, which a line parts from a name in code: the code is one box of its own (DESIGN.md, "Type"). */
const QUOTE_MARK = /["“”]/u

/**
 * Names the names in code that a sentence writes right beside a quotation mark, which a line may part from them: the
 * page draws a name in code as one box, and a line breaks between a box and the mark before or after it.
 *
 * @param drawn - The sentence, with how the page draws it.
 * @returns The names that a quotation mark touches, in the order they stand.
 */
function namesBesideQuotes(drawn: DrawnText): string[] {
  const runs =
    drawn.drawnBy === 'prose runs'
      ? proseRunsOf(drawn.text)
      : codeSpansOf(drawn.text)
  return runs.flatMap((run, index) =>
    run.isCode &&
    (QUOTE_MARK.test(runs[index - 1]?.text.at(-1) ?? '') ||
      QUOTE_MARK.test(runs[index + 1]?.text.at(0) ?? ''))
      ? [run.text]
      : [],
  )
}

test('no sentence that a page draws writes a quotation mark right beside a name in code, which a line would part from it (nsw-dr-1)', () => {
  // Arrange
  const texts = textsDrawnWithCode(catalogOnce())

  // Act
  const touched = texts.flatMap((drawn) =>
    namesBesideQuotes(drawn).map((name) => `${drawn.where}: ${name}`),
  )

  // Assert
  expect(touched).toEqual([])
})

test('the read of quotation marks names a name in code that a mark opens or closes where the page draws them apart, and passes the same name where the page glues the marks to it', () => {
  // Arrange
  const quoted = 'the heading "`offset-path`" and how'
  const sentences: readonly DrawnText[] = [
    {
      where: 'a Try line',
      text: quoted,
      context: quoted,
      drawnBy: 'code spans',
    },
    {
      where: 'a Look for line',
      text: quoted,
      context: quoted,
      drawnBy: 'prose runs',
    },
  ]

  // Act
  const touched = sentences.map(namesBesideQuotes)

  // Assert
  expect(touched).toEqual([['offset-path'], []])
})

test('each word that English writes too stands in a sentence of the catalog as English, so that the list leaves a word the catalog no longer writes so (#1072)', () => {
  // Arrange
  const sentences = textsDrawnWithCode(catalogOnce()).map(({ text }) => text)

  // Act
  const unheld = [...ENGLISH_TOO].filter(
    ([, english]) => !sentences.some((sentence) => sentence.includes(english)),
  )

  // Assert
  expect(unheld).toEqual([])
})

test('the read of the drawn sentences finds a property, and a keyword of a sentence or a source that speaks of CSS, and leaves a name in backticks, an English word a value also takes and an ordinary hyphenated word', () => {
  // Arrange
  const wrong: readonly DrawnText[] = [
    {
      where: 'a check',
      text: 'given the same view-transition-name in each',
      context: 'given the same view-transition-name in each',
      drawnBy: 'prose runs',
    },
    {
      where: 'a Look for line',
      text: 'the normal and keep-all values',
      context: 'word-break CSS property the normal and keep-all values',
      drawnBy: 'prose runs',
    },
    {
      where: 'a Try line',
      text: 'Set the curve to ease-in-out and watch it',
      context: 'Set the curve to ease-in-out and watch the keyword',
      drawnBy: 'code spans',
    },
  ]
  const right: readonly DrawnText[] = [
    {
      where: 'a Look for line in code',
      text: 'the normal and `keep-all` values',
      context: 'word-break CSS property the normal and `keep-all` values',
      drawnBy: 'prose runs',
    },
    {
      where: 'an English check',
      text: 'Each choice is a full-width row, and a signed-in reader sees it.',
      context:
        'Each choice is a full-width row, and a signed-in reader sees it.',
      drawnBy: 'prose runs',
    },
  ]

  // Act
  const found = [...wrong, ...right].map(cssNamesDrawnAsWords)

  // Assert
  expect(found).toEqual([
    ['view-transition-name'],
    ['keep-all'],
    ['ease-in-out'],
    [],
    [],
  ])
})

/**
 * Lists every `.mdx` content file under a folder, including the Atlas and Decisions.
 *
 * @param folder - The folder to walk.
 * @returns Relative paths of every `.mdx` file.
 */
function allContentFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    // Recurse into every content subfolder
    if (entry.isDirectory()) {
      return allContentFiles(path)
    }
    return entry.name.endsWith('.mdx') ? [path] : []
  })
}

/**
 * The words that a frontmatter which sets a sidebar label holds: the key `sidebar`, or an escape of YAML that can write
 * one of its letters in a quoted key (`\x73`, `\u0073`, `\U00000073`) or join two lines into one word (a backslash
 * at the end of a line). A frontmatter that holds none of them sets no label, so it is not parsed: the YAML parser was
 * 82 % of the test's time under coverage (#567), and the frontmatter of 38 of the 512 pages holds one of them (the word
 * in a description).
 */
const SIDEBAR_WORDS = /sidebar|\\[uUx]|\\\r?$/mu

/**
 * Names the sidebar label of a content file that differs from the page's title, where the tree, the pager and the
 * headline would name the page differently.
 *
 * Called by the test of every content file, and by the test of the wrong files that shows the narrowed scan still finds
 * a label however it is written.
 *
 * @param file - The file's path, which the finding names.
 * @param source - The file's text.
 * @returns One line when the label differs from the title, none otherwise.
 *
 * @example
 * ```ts
 * sidebarLabelMismatches('a.mdx', '---\ntitle: Drawer\nsidebar:\n  label: Side panel\n---\n')
 * // => ['a.mdx: title "Drawer" vs sidebar.label "Side panel"']
 * ```
 */
function sidebarLabelMismatches(file: string, source: string): string[] {
  const frontmatter = /^---\n(?<front>[\s\S]*?)\n---/u.exec(source)?.groups
    ?.front
  // A file with no frontmatter, or whose frontmatter cannot write the key, sets no label
  if (frontmatter === undefined || !SIDEBAR_WORDS.test(frontmatter)) {
    return []
  }
  const parsed: unknown = parse(frontmatter)
  // Skip files without object frontmatter
  if (typeof parsed !== 'object' || parsed === null) {
    return []
  }
  const record = parsed as {
    readonly title?: unknown
    readonly sidebar?: { readonly label?: unknown }
  }
  const label = record.sidebar?.label
  return typeof label === 'string' && label !== record.title
    ? [`${file}: title "${String(record.title)}" vs sidebar.label "${label}"`]
    : []
}

test('no content file defines a sidebar label different from its page title, so the tree, pager and headline agree', () => {
  // Arrange
  const files = allContentFiles('content')

  // Act
  const mismatches = files.flatMap((file) =>
    sidebarLabelMismatches(file, readFileSync(file, 'utf8')),
  )

  // Assert
  expect(files.length).toBeGreaterThan(400)
  expect(mismatches).toEqual([])
})

test('the scan of sidebar labels names a label that differs from the title, written plainly, with its key spelt through each escape of YAML or joined across two lines, and parses no frontmatter that cannot write the key', () => {
  // Arrange
  const plain = '---\ntitle: Drawer\nsidebar:\n  label: Side panel\n---\n'
  const keyWithAHexEscape =
    '---\ntitle: Drawer\n"sid\\x65bar":\n  label: Side panel\n---\n'
  const keyWithAShortEscape =
    '---\ntitle: Drawer\n"sideb\\u0061r":\n  label: Side panel\n---\n'
  const keyWithALongEscape =
    '---\ntitle: Drawer\n"\\U00000073idebar":\n  label: Side panel\n---\n'
  const sameLabel = '---\ntitle: Drawer\nsidebar:\n  label: Drawer\n---\n'
  const keyJoinedAcrossLines =
    '---\ntitle: Drawer\n? "side\\\n  bar"\n: { label: Side panel }\n---\n'
  const noKey = '---\ntitle: Drawer\ndescription: A panel at the side.\n---\n'

  // Act
  const found = [
    plain,
    keyWithAHexEscape,
    keyWithAShortEscape,
    keyWithALongEscape,
    keyJoinedAcrossLines,
    sameLabel,
  ].flatMap((source) => sidebarLabelMismatches('wrong.mdx', source))
  const areParsed = [
    plain,
    keyWithALongEscape,
    keyJoinedAcrossLines,
    noKey,
  ].map((source) => SIDEBAR_WORDS.test(source))

  // Assert
  expect(found).toEqual([
    'wrong.mdx: title "Drawer" vs sidebar.label "Side panel"',
    'wrong.mdx: title "Drawer" vs sidebar.label "Side panel"',
    'wrong.mdx: title "Drawer" vs sidebar.label "Side panel"',
    'wrong.mdx: title "Drawer" vs sidebar.label "Side panel"',
    'wrong.mdx: title "Drawer" vs sidebar.label "Side panel"',
  ])
  expect(areParsed).toEqual([true, true, true, false])
})
