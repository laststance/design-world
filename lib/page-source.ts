import { isMap, isSeq, parse, parseDocument, Scalar } from 'yaml'
import type { Document } from 'yaml'

import { isPageFile } from './page-files.ts'

/** A page file's frontmatter between its two lines of dashes, and what follows. */
const PAGE = /^---\r?\n(?<frontmatter>[\s\S]*?)\r?\n---(?<body>\r?\n[\s\S]*|)$/u

/** What a page file's text holds. */
interface PageSource {
  readonly frontmatter: string
  /** Everything after the frontmatter's last line of dashes. */
  readonly body: string
}

/**
 * Takes a page file's text apart.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @returns The frontmatter as it is written, and the rest.
 * @throws When the text has no frontmatter.
 */
function takeApart(path: string, text: string): PageSource {
  const { frontmatter, body } = PAGE.exec(text)?.groups ?? {}
  // A page file opens with its frontmatter between two lines of dashes; any other text is no page
  if (frontmatter === undefined || body === undefined) {
    throw new Error(`${path} has no frontmatter.`)
  }
  return { frontmatter, body }
}

/**
 * Reads a page file's frontmatter as YAML, however it is written (comments, quotes, folded lines). It reads by itself,
 * apart from Blume and the catalog, so that it can say what their builds must hold.
 *
 * The production tests and the sample of a partly published site call it.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @returns The frontmatter's keys and values.
 * @throws When the text has no frontmatter, or one that is no list of keys.
 *
 * @example
 * ```ts
 * frontmatterOf('content/index.mdx', '---\ntitle: Home\ndraft: false # live\n---\n') // => { title: 'Home', draft: false }
 * ```
 */
export function frontmatterOf(
  path: string,
  text: string,
): Readonly<Record<string, unknown>> {
  const data: unknown = parse(takeApart(path, text).frontmatter)
  // YAML that reads as a bare value, or as nothing, has no keys to give
  if (typeof data !== 'object' || data === null) {
    throw new Error(`The frontmatter of ${path} is no list of keys.`)
  }
  return { ...data }
}

/**
 * Gives a page file's text with its frontmatter changed, everything the change leaves as it was (comments, quotes,
 * the body) as it is written.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @param change - What to change in the frontmatter, as a YAML document.
 * @returns The new text.
 * @throws When the text has no frontmatter, or when the change throws.
 */
function withChangedFrontmatter(
  path: string,
  text: string,
  change: (frontmatter: Document) => void,
): string {
  const { frontmatter, body } = takeApart(path, text)
  const document = parseDocument(frontmatter)
  change(document)
  return `---\n${document.toString({ lineWidth: 0 }).trimEnd()}\n---${body}`
}

/**
 * Gives a page file's text with another value for a key of its frontmatter that it already has, everything else as it
 * is written.
 *
 * The sample of a partly published site calls it.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @param key - The key.
 * @param value - The key's value in the new text.
 * @returns The new text.
 * @throws When the text has no frontmatter, or the frontmatter has no such key.
 *
 * @example
 * ```ts
 * withFrontmatterValue('drawer.mdx', '---\ndraft: true # for now\n---\n', 'draft', false) // => '---\ndraft: false # for now\n---\n'
 * ```
 */
export function withFrontmatterValue(
  path: string,
  text: string,
  key: string,
  value: boolean,
): string {
  return withChangedFrontmatter(path, text, (document) => {
    // Only a value the page has is changed: a key it lacks would go where its author never wrote one
    if (!document.has(key)) {
      throw new Error(`${path} has no "${key}".`)
    }
    document.set(key, value)
  })
}

/** The lists of a page's frontmatter that hold its sources: those to read, and the places to see the pattern. */
const SOURCE_LISTS = ['read', 'see'] as const

/** The keys of a use that a review writes: the day the owner opened the source, and the hash of what was looked at. */
const REVIEW_KEYS = ['lastSeen', 'reviewHash'] as const

/**
 * A source of a page that the owner opened: in which list, at which place in it (0 is the first), on which day, and
 * the hash of what was looked at ({@link useReviewHash}).
 */
interface SourceSeen {
  readonly list: (typeof SOURCE_LISTS)[number]
  readonly index: number
  /** The day, written `YYYY-MM-DD`. */
  readonly day: string
  /** The hash of the source's address and of what the use looks for, as the review helper records it. */
  readonly reviewHash: string
}

/**
 * Writes into a frontmatter that the owner opened one source of the page: the day, in quotes as the owner writes one
 * (YAML would read a bare day as a date, which the schema refuses), and the hash of what was looked at.
 *
 * @param path - The file's path, for the error.
 * @param frontmatter - The frontmatter, as a YAML document, which is changed.
 * @param seen - The source the owner opened, and when.
 * @throws When the page has the list given but no source at the place given in it (a page without the list at all is
 * none the catalog takes, which says so).
 */
function setSeen(path: string, frontmatter: Document, seen: SourceSeen): void {
  const { list, index, day, reviewHash } = seen
  // A source the page lists; a page with the list but no such source in it cannot have it opened
  if (frontmatter.hasIn([list, index])) {
    const quotedDay = new Scalar(day)
    quotedDay.type = Scalar.QUOTE_SINGLE
    frontmatter.setIn([list, index, 'lastSeen'], quotedDay)
    frontmatter.setIn([list, index, 'reviewHash'], reviewHash)
  } else if (frontmatter.has(list)) {
    throw new Error(
      `${path} has no source ${index + 1} under "${list}" for the owner to have opened.`,
    )
  }
}

/**
 * Gives a page's text in which the owner has opened one of its sources on a day, with the hash of what was looked at;
 * every other source, and everything else, stays as it is written.
 *
 * The review helper calls it as the owner answers yes to a link, for an entry or a decision.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @param seen - The source the owner opened, and when.
 * @returns The new text.
 * @throws When the text has no frontmatter, or the page has the list given but no source at the place given in it.
 *
 * @example
 * ```ts
 * withSourceSeen('drawer.mdx', '---\nread:\n  - source: a\n  - source: b\n---\n', { list: 'read', index: 1, day: '2026-12-03', reviewHash: '9be1…' })
 * // => "---\nread:\n  - source: a\n  - source: b\n    lastSeen: '2026-12-03'\n    reviewHash: 9be1…\n---\n"
 * ```
 */
export function withSourceSeen(
  path: string,
  text: string,
  seen: SourceSeen,
): string {
  return withChangedFrontmatter(path, text, (frontmatter) => {
    setSeen(path, frontmatter, seen)
  })
}

/**
 * Gives an entry's text in which the owner has opened the sources given, each on its day, and none other: every other
 * source loses its `lastSeen` and the hash of its review, and everything else stays as it is written.
 *
 * The sample of a partly published site calls it for every entry, so that the days its build judges are the sample's
 * own, whatever the real files say.
 *
 * @param path - The file's path, for the error.
 * @param text - The file's text.
 * @param seen - The sources the owner opened, and when.
 * @returns The new text.
 * @throws When the text has no frontmatter, or when the entry has a list given but no source at the place given in it
 * (an entry without the list at all is none the catalog takes, which says so).
 *
 * @example
 * ```ts
 * withSourcesSeen('drawer.mdx', "---\nread:\n  - source: a\n    lastSeen: '2026-11-24'\n    reviewHash: 4c0d…\n  - source: b\n---\n", [{ list: 'read', index: 1, day: '2026-05-31', reviewHash: '9be1…' }])
 * // => "---\nread:\n  - source: a\n  - source: b\n    lastSeen: '2026-05-31'\n    reviewHash: 9be1…\n---\n"
 * ```
 */
export function withSourcesSeen(
  path: string,
  text: string,
  seen: readonly SourceSeen[],
): string {
  return withChangedFrontmatter(path, text, (frontmatter) => {
    // No source keeps a day of its own
    for (const list of SOURCE_LISTS) {
      forgetReviews(frontmatter.get(list))
    }
    // Then each source given has its day
    for (const source of seen) {
      setSeen(path, frontmatter, source)
    }
  })
}

/**
 * Takes the day and the hash of a review off every source of one list of a frontmatter.
 *
 * @param sources - The list's node: a list of sources, as a page has; anything else is the schema's to refuse.
 */
function forgetReviews(sources: unknown): void {
  // Only a list holds sources
  if (!isSeq(sources)) {
    return
  }
  // Every source written as keys and values; one written otherwise is the schema's to refuse
  for (const source of sources.items.filter((item) => isMap(item))) {
    // Each key a review wrote goes
    for (const key of REVIEW_KEYS) {
      source.delete(key)
    }
  }
}

/** The folder Blume reads pages from, as the start of a path from the project root. */
const CONTENT_ROOT = 'content/'

/** An entry's file: a page in an area of the Atlas that is not the area's index. A page named `z-index` is an entry. */
const ENTRY_FILE =
  /^content\/atlas\/(?<area>[^/]+)\/(?!index\.mdx?$)(?<id>[^/]+)\.mdx?$/u

/** Where an entry's file is. */
interface EntryPlace {
  readonly area: string
  /** The address of the entry's page. */
  readonly address: string
}

/**
 * Tells where a file's entry is, when the file is an entry's: a page Blume builds ({@link isPageFile}, as the catalog
 * reads it), so that a partial or a hidden file in an area's folder is no entry here either.
 *
 * The production tests and the sample of a partly published site call it for every file.
 *
 * @param path - The file's path from the project root.
 * @returns The entry's area and address, or `null` for any other file.
 *
 * @example
 * ```ts
 * entryPlaceOf('content/atlas/components/z-index.mdx') // => { area: 'components', address: '/atlas/components/z-index' }
 * entryPlaceOf('content/atlas/components/index.mdx') // => null
 * entryPlaceOf('content/atlas/components/_notes.mdx') // => null
 * ```
 */
export function entryPlaceOf(path: string): EntryPlace | null {
  const { area, id } = ENTRY_FILE.exec(path)?.groups ?? {}
  // No page of an area, or one Blume leaves out
  if (
    area === undefined ||
    id === undefined ||
    !isPageFile(path.slice(CONTENT_ROOT.length))
  ) {
    return null
  }
  return { area, address: `/atlas/${area}/${id}` }
}
