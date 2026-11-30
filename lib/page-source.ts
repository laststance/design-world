import { parse, parseDocument } from 'yaml'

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
  if (typeof data !== 'object' || data === null) {
    throw new Error(`The frontmatter of ${path} is no list of keys.`)
  }
  return { ...data }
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
  const { frontmatter, body } = takeApart(path, text)
  const document = parseDocument(frontmatter)
  if (!document.has(key)) {
    throw new Error(`${path} has no "${key}".`)
  }
  document.set(key, value)
  return `---\n${document.toString({ lineWidth: 0 }).trimEnd()}\n---${body}`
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
