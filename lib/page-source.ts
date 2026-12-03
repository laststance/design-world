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

/** The lists of an entry's frontmatter that hold its sources: those to read, and the places to see the pattern. */
const SOURCE_LISTS = ['read', 'see'] as const

/** A source of an entry that the owner opened: in which list, at which place in it (0 is the first), on which day. */
export interface SourceSeen {
  readonly list: (typeof SOURCE_LISTS)[number]
  readonly index: number
  /** The day, written `YYYY-MM-DD`. */
  readonly day: string
}

/**
 * Gives an entry's text in which the owner has opened the sources given, each on its day, and none other: every other
 * source loses its `lastSeen`, and everything else stays as it is written. A day is written in quotes, as the owner
 * writes one: YAML would read a bare day as a date, which the entry's schema refuses.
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
 * withSourcesSeen('drawer.mdx', "---\nread:\n  - title: A\n    lastSeen: '2026-11-24'\n  - title: B\n---\n", [{ list: 'read', index: 1, day: '2026-05-31' }])
 * // => "---\nread:\n  - title: A\n  - title: B\n    lastSeen: '2026-05-31'\n---\n"
 * ```
 */
export function withSourcesSeen(
  path: string,
  text: string,
  seen: readonly SourceSeen[],
): string {
  return withChangedFrontmatter(path, text, (document) => {
    // No source keeps a day of its own
    for (const list of SOURCE_LISTS) {
      const sources = document.get(list)
      // A list of sources, as an entry has; anything else is the schema's to refuse
      if (isSeq(sources)) {
        // Every source of the list
        for (const source of sources.items) {
          // A source written as keys and values; one written otherwise is the schema's to refuse
          if (isMap(source)) {
            source.delete('lastSeen')
          }
        }
      }
    }
    // Then each source given has its day
    for (const { list, index, day } of seen) {
      // A source the entry lists; an entry with the list but no such source in it cannot have it opened
      if (document.hasIn([list, index])) {
        const quotedDay = new Scalar(day)
        quotedDay.type = Scalar.QUOTE_SINGLE
        document.setIn([list, index, 'lastSeen'], quotedDay)
      } else if (document.has(list)) {
        throw new Error(
          `${path} has no source ${index + 1} under "${list}" for the owner to have opened.`,
        )
      }
    }
  })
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
