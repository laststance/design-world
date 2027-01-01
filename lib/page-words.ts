import type { ContentProblem } from './content-problems.ts'
import {
  americanSpellingsIn,
  curlyMarksIn,
  sentenceCaseOf,
} from './writing-rules.ts'

/** What a text is on a page, which says which of the writing rules judge it. */
export type TextRole =
  /** A sentence of the site's own: every rule judges it. */
  | 'prose'
  /** A name, a title or a source's own word: it keeps the spelling its source gives, and only the marks are judged. */
  | 'name'
  /** A phrase a searcher types, or a keyword made from one: it is typed on a keyboard, and only the marks are judged. */
  | 'search'

/** One text of a page or a variant file, with where it stands. */
interface WrittenText {
  /** The key the text is at, as a problem names it (`read[0].lookFor`). */
  readonly key: string
  readonly text: string
  readonly role: TextRole
}

/** The keys whose text is a name, a title or a label that a source or the site gives as it is. */
const NAME_KEYS: ReadonlySet<string> = new Set([
  'title',
  'otherNames',
  'kinds',
  'publisher',
  'kind',
  'name',
  'parts',
  'label',
  'maker',
])

/** The keys whose text is what a searcher types. */
const SEARCH_KEYS: ReadonlySet<string> = new Set([
  'describedAs',
  'describedAsJa',
  'search',
])

/** The keys that hold no words for a reader: an address, an id, a day or a choice among a few words. */
const TECHNICAL_KEYS: ReadonlySet<string> = new Set([
  'url',
  'id',
  'entry',
  'entries',
  'type',
  'mode',
  'area',
  'specimen',
  'date',
  'published',
  'added',
  'gallery',
  'art',
  'hidden',
  'inventorySource',
  'sourceHash',
  'slug',
  'platform',
  'origin',
  'stillState',
])

/** The kinds of page whose title is a name of the site's own making, written in sentence case. */
const SENTENCE_CASE_TYPES: ReadonlySet<unknown> = new Set([
  'term',
  'decision',
  'pick',
  'exhibition',
])

/** The longest stretch of a text a problem quotes around the place it found. */
const EXCERPT_RADIUS_CHARACTERS = 24

/**
 * Says what role a single key assigns, or `undefined` when the key does not change the role inherited from above.
 *
 * @param key - One object key along the path.
 * @returns The role this key sets (`null` when the key holds technical data that no reader sees), or `undefined` to inherit.
 */
function roleOfKey(key: string): TextRole | null | undefined {
  // Technical keys hold no words for a reader
  if (TECHNICAL_KEYS.has(key)) {
    return null
  }
  // Search keys hold keyboard phrases
  if (SEARCH_KEYS.has(key)) {
    return 'search'
  }
  // Name keys keep their source spelling
  if (NAME_KEYS.has(key)) {
    return 'name'
  }
  return undefined
}

/**
 * Collects every written text from the properties of a plain object into `texts`.
 *
 * @param record - The object whose entries to traverse.
 * @param path - The formatted key path to `record`.
 * @param role - The role inherited from ancestor keys (`null` for technical keys).
 * @param texts - The list to append each found text to.
 */
function collectObjectTexts(
  record: object,
  path: string,
  role: TextRole | null,
  texts: WrittenText[],
): void {
  // Each property updates the role only when its key is in one of the deciding sets
  for (const [key, part] of Object.entries(record)) {
    const nextRole = roleOfKey(key)
    const nextPath = path === '' ? key : `${path}.${key}`
    collectWrittenTexts(
      part,
      nextPath,
      nextRole === undefined ? role : nextRole,
      texts,
    )
  }
}

/**
 * Collects every written text below `value` into `texts`, carrying the formatted key path and inherited role down
 * without re-scanning ancestor keys at every leaf.
 *
 * @param value - The parsed frontmatter or JSON, or a part of it.
 * @param path - The formatted key path to `value` (`read[0].lookFor`).
 * @param role - The role inherited from the nearest deciding ancestor key (`null` for technical keys).
 * @param texts - The list to append each found text to.
 */
function collectWrittenTexts(
  value: unknown,
  path: string,
  role: TextRole | null,
  texts: WrittenText[],
): void {
  // A string is a text, if a reader sees it
  if (typeof value === 'string') {
    // Technical keys hold no words for a reader
    if (role !== null) {
      texts.push({ key: path, text: value, role })
    }
    return
  }
  // A list holds the texts of each of its items
  if (Array.isArray(value)) {
    // Each item keeps the list's role and appends its index to the path
    for (let position = 0; position < value.length; position++) {
      collectWrittenTexts(value[position], `${path}[${position}]`, role, texts)
    }
    return
  }
  // An object holds the texts of each of its keys
  if (typeof value === 'object' && value !== null) {
    collectObjectTexts(value, path, role, texts)
  }
}

/**
 * Lists every text a page's frontmatter or a variant file holds, each with its key and what it is.
 *
 * {@link pageWritingProblems} and {@link variantWritingProblems} call it, and `scripts/content/fix-writing.ts` reads the same
 * texts to write the fix.
 *
 * @param value - The parsed frontmatter or JSON, or a part of it.
 * @param keys - The keys that lead to `value`, with the list positions as numbers.
 * @returns The texts in the order the file holds them; none for a value that holds no text a reader sees.
 *
 * @example
 * ```ts
 * writtenTextsOf({ title: 'Drawer', read: [{ lookFor: 'the close button' }] })
 * // => [{ key: 'title', text: 'Drawer', role: 'name' }, { key: 'read[0].lookFor', text: 'the close button', role: 'prose' }]
 * ```
 */
export function writtenTextsOf(
  value: unknown,
  keys: ReadonlyArray<string | number> = [],
): WrittenText[] {
  let initialRole: TextRole | null = 'prose'
  // Resolve the starting role from any caller-supplied ancestor keys
  for (const part of keys) {
    // Only string keys can decide a role
    if (typeof part === 'string') {
      const assigned = roleOfKey(part)
      // A deciding key overrides the inherited role
      if (assigned !== undefined) {
        initialRole = assigned
      }
    }
  }
  const texts: WrittenText[] = []
  collectWrittenTexts(value, keyOf(keys), initialRole, texts)
  return texts
}

/**
 * Writes the keys that lead to a text the way a reader finds it in the file.
 *
 * @param keys - The keys and the list positions.
 * @returns The key, such as `read[0].lookFor`.
 */
function keyOf(keys: ReadonlyArray<string | number>): string {
  return keys.reduce<string>(
    (written, part) =>
      typeof part === 'number'
        ? `${written}[${part}]`
        : written === ''
          ? part
          : `${written}.${part}`,
    '',
  )
}

/** The kinds of Markdown and MDX that hold no sentence of the site's own, which the body's words leave out. */
const BODY_PARTS_WITHOUT_WORDS = [
  // A fenced block of code
  /^(?<fence>```|~~~)[^\n]*\n[\s\S]*?^\k<fence>[^\n]*$/gmu,
  // A span of code
  /`[^`\n]*`/gu,
  // A tag of MDX or HTML, over one line or more
  /<\/?[A-Za-z][^>]*>/gu,
  // The address of a link
  /\]\([^)\n]*\)/gu,
  // A web address that stands alone
  /https?:\/\/\S+/gu,
  // An import or an export of MDX
  /^(?:import|export)\s.*$/gmu,
]

/**
 * Blanks what holds no sentence of the site's own from the body of a page: code, tags, addresses. The blanks keep the
 * length and the line breaks, so that a place found in the result is the place, and the line, in the body.
 *
 * @param body - The text of a page below its frontmatter.
 * @returns The body with each such part replaced by spaces.
 *
 * @example
 * ```ts
 * wordsOfBody('A `color` here.') // => 'A         here.'
 * ```
 */
export function wordsOfBody(body: string): string {
  return BODY_PARTS_WITHOUT_WORDS.reduce(
    (words, part) =>
      words.replaceAll(part, (found) => found.replaceAll(/[^\n]/gu, ' ')),
    body,
  )
}

/**
 * Quotes the stretch of a text around a place, so that a problem shows where to look.
 *
 * @param text - The text.
 * @param index - Where the place is.
 * @param length - How long the place is.
 * @returns The place with some words around it, from its own line only; an ellipsis marks a cut end.
 */
function excerptAround(text: string, index: number, length: number): string {
  const lineStart = text.lastIndexOf('\n', index) + 1
  const lineBreak = text.indexOf('\n', index)
  const lineEnd = lineBreak === -1 ? text.length : lineBreak
  const start = Math.max(lineStart, index - EXCERPT_RADIUS_CHARACTERS)
  const end = Math.min(lineEnd, index + length + EXCERPT_RADIUS_CHARACTERS)
  return `${start > lineStart ? '…' : ''}${text.slice(start, end)}${end < lineEnd ? '…' : ''}`
}

/**
 * Names the place of a text in the body of a page by its line, so that the file can be opened there.
 *
 * @param body - The text the place is in.
 * @param index - Where the place is.
 * @returns `body, line 12`, counted from the first line below the frontmatter.
 */
function bodyKeyAt(body: string, index: number): string {
  return `body, line ${body.slice(0, index).split('\n').length}`
}

/** What a rule needs to say of a place it found. */
interface TextFault {
  /** The key or the body line of the text. */
  readonly key: string
  /** The text with the place quoted. */
  readonly quote: string
  /** What stands there now. */
  readonly found: string
  /** What to write. */
  readonly write: string
}

/**
 * Turns the places a rule found in one text into one problem, naming the first of them and counting the rest.
 *
 * @param code - The code of the rule.
 * @param file - The file the text is in.
 * @param faults - The places found in the text, in the order they stand.
 * @param advice - What the message says after the first place: how to write it and where the rule stands.
 * @returns One problem, or none when the rule found nothing.
 */
function oneProblem(
  code: 'DW3102' | 'DW3103',
  file: string,
  faults: readonly TextFault[],
  advice: (first: TextFault) => string,
): ContentProblem[] {
  const [first] = faults
  // A text the rule found nothing in has no problem
  if (first === undefined) {
    return []
  }
  const more =
    faults.length > 1 ? ` (and ${faults.length - 1} more in this text)` : ''
  return [
    {
      code,
      file,
      key: first.key,
      message: `holds ${first.found} in "${first.quote}"${more}: ${advice(first)}`,
    },
  ]
}

/**
 * Finds what the writing rules of the marks and of the spelling say of one text, a text of a page or its body.
 *
 * @param file - The file the text is in.
 * @param text - The text.
 * @param keyAt - The key that names where in the file an index of the text stands.
 * @param judgesSpelling - Whether the text is a sentence of the site's own, which the spelling rule judges.
 * @returns The problems of the text, the marks first.
 */
function textProblems(
  file: string,
  text: string,
  keyAt: (index: number) => string,
  judgesSpelling: boolean,
): ContentProblem[] {
  const curly = curlyMarksIn(text).map(
    ({ mark, straight, index }): TextFault => ({
      key: keyAt(index),
      quote: excerptAround(text, index, 1),
      found: mark,
      write: straight,
    }),
  )
  const american = judgesSpelling
    ? americanSpellingsIn(text).map(({ word, british, index }): TextFault => ({
        key: keyAt(index),
        quote: excerptAround(text, index, word.length),
        found: `"${word}"`,
        write: british,
      }))
    : []
  return [
    ...oneProblem(
      'DW3102',
      file,
      curly,
      ({ write }) =>
        `write the straight mark (${write}), as a keyboard gives it and as the search takes it. "pnpm writing:fix" writes it.`,
    ),
    ...oneProblem(
      'DW3103',
      file,
      american,
      ({ found, write }) =>
        `the site's own sentences are British: write "${write}" for ${found}. A CSS name with hyphens (accent-color) and a term between double quotes keep the spelling of their source; a title, an other name and a source's title are names, and the rule is not asked of them. "pnpm writing:fix" writes it.`,
    ),
  ]
}

/**
 * Finds the problems the writing rules have with a page: a title not in sentence case (`DW3101`), a curly mark
 * (`DW3102`) and an American spelling in a sentence of the site's own (`DW3103`).
 *
 * The catalog calls it for every page file, so that a build, `pnpm check` and every command fail on the file.
 *
 * @param path - The path of the page's file from the project root.
 * @param keys - The page's frontmatter, as Blume's parser reads it.
 * @param body - The text below the frontmatter; none for a page read for its frontmatter alone.
 * @param properNames - The names that keep a capital in a title; the names of {@link PROPER_NAMES} when not given.
 * @returns The problems, each with the file, the key and what to write.
 *
 * @example
 * ```ts
 * pageWritingProblems('content/atlas/components/bar-chart.mdx', { type: 'term', title: 'Bar Chart' })
 * // => [{ code: 'DW3101', file: 'content/atlas/components/bar-chart.mdx', key: 'title', message: 'is "Bar Chart": …' }]
 * ```
 */
export function pageWritingProblems(
  path: string,
  keys: Readonly<Record<string, unknown>>,
  body = '',
  properNames?: readonly string[],
): ContentProblem[] {
  const titleProblems = titleProblemsOf(path, keys, properNames)
  const frontmatterProblems = writtenTextsOf(keys).flatMap(
    ({ key, text, role }) =>
      textProblems(path, text, () => key, role === 'prose'),
  )
  const bodyWords = wordsOfBody(body)
  const bodyProblems = textProblems(
    path,
    bodyWords,
    (index) => bodyKeyAt(bodyWords, index),
    true,
  )
  return [...titleProblems, ...frontmatterProblems, ...bodyProblems]
}

/**
 * Finds the problem a page's title has with sentence case, for the kinds of page whose title is a name of the site's
 * own: an entry, a decision, a pick and an exhibition.
 *
 * @param path - The page's file.
 * @param frontmatter - The page's frontmatter.
 * @param properNames - The names that keep a capital, or none given for the standing ones.
 * @returns One problem when the title is in Title Case, none otherwise.
 */
function titleProblemsOf(
  path: string,
  frontmatter: Readonly<Record<string, unknown>>,
  properNames: readonly string[] | undefined,
): ContentProblem[] {
  const { type, title } = frontmatter
  // Only the pages whose title the site words itself are judged: a system's title is the name its maker gives
  if (!SENTENCE_CASE_TYPES.has(type) || typeof title !== 'string') {
    return []
  }
  const sentenceCase =
    properNames === undefined
      ? sentenceCaseOf(title)
      : sentenceCaseOf(title, properNames)
  // A title that is in sentence case already has nothing to fix
  if (sentenceCase === title) {
    return []
  }
  return [
    {
      code: 'DW3101',
      file: path,
      key: 'title',
      message: `is "${title}": write "${sentenceCase}". A title is in sentence case: its first word starts with a capital, and the others do not unless they are initialisms or part of a proper name. A proper name goes into PROPER_NAMES in lib/writing-rules.ts, with the reason it is one. "pnpm writing:fix" writes the sentence case.`,
    },
  ]
}

/**
 * Finds the problems the writing rules have with a variant file: the marks and the spelling of its title, its credit
 * and the reason it was kept.
 *
 * The catalog calls it for every variant file.
 *
 * @param path - The variant file's path from the project root.
 * @param data - The file's JSON value.
 * @returns The problems, each with the file, the key and what to write.
 *
 * @example
 * ```ts
 * variantWritingProblems('variants/drawer/drawer--push.json', { keptBecause: 'The list’s rows stay usable.' })
 * // => [{ code: 'DW3102', file: 'variants/drawer/drawer--push.json', key: 'keptBecause', message: 'holds ’ in …' }]
 * ```
 */
export function variantWritingProblems(
  path: string,
  data: unknown,
): ContentProblem[] {
  return writtenTextsOf(data).flatMap(({ key, text }) =>
    textProblems(path, text, () => key, true),
  )
}
