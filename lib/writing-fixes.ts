import { isPair, isSeq, parseDocument, Scalar, stringify, visit } from 'yaml'
import type { Document } from 'yaml'

import { namesOfPage, wordsOfBody, writtenTextsOf } from './page-words.ts'
import type { TextRole } from './page-words.ts'
import {
  americanSpellingsIn,
  curlyMarksIn,
  sentenceCaseOf,
} from './writing-rules.ts'

/** The kinds of page whose title the site words itself, which `DW3101` judges (the same as `lib/page-words.ts`). */
const SENTENCE_CASE_TYPES: ReadonlySet<unknown> = new Set([
  'term',
  'decision',
  'pick',
  'exhibition',
])

/** A page's file: its frontmatter between the two `---` lines, then its body. */
const PAGE_FILE =
  /^(?<opening>---\n)(?<head>[\s\S]*?)(?<closing>\n---\n?)(?<body>[\s\S]*)$/u

/** One text a fix changed, for the line that tells which. */
interface WritingFix {
  /** The key of the text, or the body's line. */
  readonly key: string
  readonly before: string
  readonly after: string
}

/** What fixing a file gives. */
export interface FixedFile {
  /** The file's text with every fix written; the same text when nothing needed one. */
  readonly source: string
  /** Each text that changed. */
  readonly fixes: readonly WritingFix[]
  /** What the fix could not write, each with the reason: the file's author writes it. */
  readonly unfixed: readonly string[]
}

/**
 * Writes the three rules of the site's words into one text: the straight marks, the British spelling of a sentence of
 * the site's own, and sentence case for a title.
 *
 * @param text - The text.
 * @param role - What the text is on its page.
 * @param names - The names whose spelling is their own, which the text may repeat.
 * @param isTitle - Whether the text is the title of a page that is judged for sentence case.
 * @returns The text with the three fixes written; the same text when it needed none.
 */
function fixedText(
  text: string,
  role: TextRole,
  names: readonly string[],
  isTitle: boolean,
): string {
  const straightened = curlyMarksIn(text).reduceRight(
    (written, { straight, index }) =>
      `${written.slice(0, index)}${straight}${written.slice(index + 1)}`,
    text,
  )
  const spelled =
    role === 'prose'
      ? americanSpellingsIn(straightened, names).reduceRight(
          (written, { word, british, index }) =>
            `${written.slice(0, index)}${british}${written.slice(index + word.length)}`,
          straightened,
        )
      : straightened
  return isTitle ? sentenceCaseOf(spelled) : spelled
}

/**
 * Writes a text back into a YAML scalar in the style it had: plain stays plain where plain is valid, a single-quoted
 * scalar stays single-quoted, a double-quoted one double-quoted.
 *
 * @param value - The new text of the scalar.
 * @param style - The scalar's style as the YAML library names it.
 * @returns The scalar as it is written in the file, on one line.
 */
function scalarSource(value: string, style: Scalar['type']): string {
  const defaultStringType =
    style === Scalar.QUOTE_SINGLE || style === Scalar.QUOTE_DOUBLE
      ? style
      : Scalar.PLAIN
  return stringify(value, { lineWidth: 0, defaultStringType }).trimEnd()
}

/** The path of a scalar in a YAML document: the keys of its maps and the positions in its lists. */
type YamlPath = Array<string | number>

/** One string scalar of a YAML document: where it stands and where its source is. */
interface ScalarPlace {
  readonly path: YamlPath
  readonly value: string
  readonly style: Scalar['type']
  /** Where the scalar is in the frontmatter's text, as `[start, end)`, quotes included. */
  readonly range: readonly [number, number]
}

/**
 * Lists every string scalar of a YAML document with where it stands and where its source is.
 *
 * @param document - The parsed frontmatter.
 * @returns Each scalar's path, value, style and range.
 */
function scalarsOf(document: Document): ScalarPlace[] {
  const found: ScalarPlace[] = []
  visit(document, {
    Scalar(key, node, ancestors) {
      // A key of a map is no text of the page
      if (key === 'key' || typeof node.value !== 'string' || !node.range) {
        return
      }
      const path: YamlPath = []
      // Each ancestor adds the key or the position that leads down to the scalar
      ancestors.forEach((ancestor, level) => {
        const child = ancestors[level + 1] ?? node
        // A pair adds its key, and a list the position of the item that leads down
        if (isPair(ancestor) && ancestor.key instanceof Scalar) {
          path.push(String(ancestor.key.value))
        } else if (isSeq(ancestor)) {
          path.push(ancestor.items.indexOf(child))
        }
      })
      found.push({
        path,
        value: node.value,
        style: node.type,
        range: [node.range[0], node.range[1]],
      })
    },
  })
  return found
}

/**
 * Writes the key of a path as {@link writtenTextsOf} does (`read[0].lookFor`).
 *
 * @param path - The keys and positions.
 * @returns The key.
 */
function keyOfPath(path: YamlPath): string {
  return path.reduce<string>(
    (written, part) =>
      typeof part === 'number'
        ? `${written}[${part}]`
        : written === ''
          ? part
          : `${written}.${part}`,
    '',
  )
}

/**
 * Sets a value in a parsed document's data at a path, to build the data a fixed file must parse to.
 *
 * @param data - The data as parsed.
 * @param path - Where the text stands.
 * @param value - The new text.
 */
function setAt(data: unknown, path: YamlPath, value: string): void {
  const parent = path
    .slice(0, -1)
    .reduce<unknown>(
      (current, part) =>
        typeof current === 'object' && current !== null
          ? Reflect.get(current, part)
          : undefined,
      data,
    )
  const last = path.at(-1)
  // A path that leads nowhere is left alone: the check after the fix says so
  if (typeof parent === 'object' && parent !== null && last !== undefined) {
    Reflect.set(parent, last, value)
  }
}

/**
 * Fixes the frontmatter of a page: each text that a rule names is written again, in its own style.
 *
 * @param head - The text between the two `---` lines.
 * @returns The new text of the frontmatter, what changed, what could not be written and the names of the page.
 */
function fixedFrontmatter(head: string): {
  head: string
  fixes: WritingFix[]
  unfixed: string[]
  names: string[]
} {
  const document = parseDocument(head)
  // A frontmatter that does not parse is left to the catalog, which names the YAML error
  if (document.errors.length > 0) {
    return { head, fixes: [], unfixed: [], names: [] }
  }
  const data: unknown = document.toJS()
  const frontmatter: Record<string, unknown> =
    typeof data === 'object' && data !== null ? { ...data } : {}
  const names = namesOfPage(frontmatter)
  const roles = new Map<string, TextRole>(
    writtenTextsOf(frontmatter).map(({ key, role }) => [key, role]),
  )
  const isJudgedTitle = SENTENCE_CASE_TYPES.has(frontmatter.type)
  const fixes: WritingFix[] = []
  const unfixed: string[] = []
  const edits: Array<{ range: readonly [number, number]; source: string }> = []
  const expected: unknown = document.toJS()
  // Every scalar a rule can judge is fixed on its own
  for (const { path, value, style, range } of scalarsOf(document)) {
    const key = keyOfPath(path)
    const role = roles.get(key)
    // A text no reader sees (an address, an id, a day) is no concern of the rules
    if (role === undefined) {
      continue
    }
    const after = fixedText(
      value,
      role,
      names,
      isJudgedTitle && key === 'title',
    )
    // A text that follows the rules is left as it is
    if (after === value) {
      continue
    }
    // A block scalar spreads over lines, which the fix does not rewrite
    if (style === Scalar.BLOCK_FOLDED || style === Scalar.BLOCK_LITERAL) {
      unfixed.push(`${key}: a block scalar (write the fix by hand)`)
      continue
    }
    fixes.push({ key, before: value, after })
    edits.push({ range, source: scalarSource(after, style) })
    setAt(expected, path, after)
  }
  const fixedHead = edits
    .toSorted((first, second) => second.range[0] - first.range[0])
    .reduce(
      (written, { range, source }) =>
        `${written.slice(0, range[0])}${source}${written.slice(range[1])}`,
      head,
    )
  const reparsed = parseDocument(fixedHead)
  // A fix that changes the data in any way but the texts it names is not written
  if (
    reparsed.errors.length > 0 ||
    JSON.stringify(reparsed.toJS()) !== JSON.stringify(expected)
  ) {
    return {
      head,
      fixes: [],
      unfixed: [
        ...fixes.map(
          ({ key }) =>
            `${key}: the fix would change the YAML in another way (write it by hand)`,
        ),
        ...unfixed,
      ],
      names,
    }
  }
  return { head: fixedHead, fixes, unfixed, names }
}

/**
 * Fixes the body of a page: the marks and the spelling of its sentences, never its code.
 *
 * @param body - The text below the frontmatter.
 * @param names - The names of the page.
 * @returns The new body and the fixes, each named by the place it stood.
 */
function fixedBody(
  body: string,
  names: readonly string[],
): { body: string; fixes: WritingFix[] } {
  const words = wordsOfBody(body)
  const places = [
    ...curlyMarksIn(words).map(({ mark, straight, index }) => ({
      index,
      before: mark,
      after: straight,
    })),
    ...americanSpellingsIn(words, names).map(({ word, british, index }) => ({
      index,
      before: word,
      after: british,
    })),
  ].toSorted((first, second) => second.index - first.index)
  const fixed = places.reduce(
    (written, { index, before, after }) =>
      `${written.slice(0, index)}${after}${written.slice(index + before.length)}`,
    body,
  )
  return {
    body: fixed,
    fixes: places.toReversed().map(({ index, before, after }) => ({
      key: `body, line ${body.slice(0, index).split('\n').length}`,
      before,
      after,
    })),
  }
}

/**
 * Writes the fixes of the three rules of the site's words into a page's file: sentence case for the title, the
 * straight marks, and the British spelling of its sentences. It writes only the texts a rule names, in the style
 * each had in the file, and refuses a fix that would change the YAML in any other way.
 *
 * `scripts/fix-writing.ts` (`pnpm writing:fix`) calls it for every page, and the messages of `DW3101` to `DW3103` name it.
 *
 * @param source - The page's file.
 * @returns The new file, what changed and what the fix could not write.
 *
 * @example
 * ```ts
 * fixedPage('---\ntype: term\ntitle: Bar Chart\n---\nThe user’s chart.\n').source
 * // => "---\ntype: term\ntitle: Bar chart\n---\nThe user's chart.\n"
 * ```
 */
export function fixedPage(source: string): FixedFile {
  const parts = PAGE_FILE.exec(source)?.groups
  // A file with no frontmatter is a body alone
  if (parts === undefined) {
    const { body, fixes } = fixedBody(source, [])
    return { source: body, fixes, unfixed: [] }
  }
  const { opening = '', head = '', closing = '', body = '' } = parts
  const fixedHead = fixedFrontmatter(head)
  const fixedTail = fixedBody(body, fixedHead.names)
  return {
    source: `${opening}${fixedHead.head}${closing}${fixedTail.body}`,
    fixes: [...fixedHead.fixes, ...fixedTail.fixes],
    unfixed: fixedHead.unfixed,
  }
}

/**
 * Writes the fixes of the marks and the spelling into a variant file, leaving every other character of the file as it
 * is.
 *
 * `scripts/fix-writing.ts` calls it for every variant file.
 *
 * @param source - The variant file's JSON text.
 * @param names - The names of the variant's entry.
 * @returns The new file and what changed.
 * @throws {@link SyntaxError} when the file is not JSON.
 *
 * @example
 * ```ts
 * fixedVariant('{"keptBecause":"The list’s rows."}', []).source // => '{"keptBecause":"The list\'s rows."}'
 * ```
 */
export function fixedVariant(
  source: string,
  names: readonly string[],
): FixedFile {
  const data: unknown = JSON.parse(source)
  const fixes: WritingFix[] = []
  const unfixed: string[] = []
  const fixed = writtenTextsOf(data).reduce((written, { key, text, role }) => {
    const after = fixedText(
      text,
      role === 'name' ? 'prose' : role,
      names,
      false,
    )
    // A text that follows the rules is left as it is
    if (after === text) {
      return written
    }
    const old = JSON.stringify(text)
    // A text that the file writes in another way than JSON does cannot be found to be replaced
    if (!written.includes(old)) {
      unfixed.push(
        `${key}: not written as JSON writes it (write the fix by hand)`,
      )
      return written
    }
    fixes.push({ key, before: text, after })
    return written.replace(old, JSON.stringify(after))
  }, source)
  return { source: fixed, fixes, unfixed }
}
