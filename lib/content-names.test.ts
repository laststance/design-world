import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { CSS_HYPHENATED_NAMES } from './code-spans.ts'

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
