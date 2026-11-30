import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/** What is looked for in a build's files: a text, or a value that has to stand alone ({@link whole}). */
type Needle = string | RegExp

/**
 * Makes a value (an id, an address) something to look for that only matches where it stands alone: the address of a
 * draft `/atlas/components/menu` is not in `/atlas/components/menu-button`. An address begins with its own boundary,
 * the slash, so it is found after a host's name too (an absolute link) and after a folder (a JSON page's path).
 *
 * The production tests call it for the ids and the addresses of drafts.
 *
 * @param value - The id or the address.
 * @returns What to look for.
 *
 * @example
 * ```ts
 * whole('drawer--push').test('"drawer--push"') // => true
 * whole('drawer--push').test('nav-drawer--push-over') // => false
 * whole('/atlas/components/menu').test('https://example.com/atlas/components/menu') // => true
 * ```
 */
export function whole(value: string): RegExp {
  // Whatever stands before an address's slash still names it; an id needs a boundary of its own
  const start = value.startsWith('/') ? '' : '(?<![\\w-])'
  return new RegExp(`${start}${RegExp.escape(value)}(?![\\w-])`, 'u')
}

/**
 * Looks through every file of a build for what must not be in it. The bundler names its chunks by hash, so the build's
 * files are read from disk rather than asked for by address.
 *
 * The production tests call it with what belongs to drafts.
 *
 * @param output - The build's folder.
 * @param needles - What must not be in any file.
 * @returns How many files the build holds, and each finding as the file's path with what it carries.
 *
 * @example
 * ```ts
 * findInBuild('/project/dist', [whole('drawer--push')]) // => { fileCount: 73, found: [] }
 * ```
 */
export function findInBuild(
  output: string,
  needles: readonly Needle[],
): { readonly fileCount: number; readonly found: readonly string[] } {
  const files = readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
  const found = files.flatMap((file) => {
    const text = readFileSync(file, 'utf8')
    return needles
      .filter((needle) =>
        typeof needle === 'string' ? text.includes(needle) : needle.test(text),
      )
      .map((needle) => `${relative(output, file)}: ${String(needle)}`)
  })
  return { fileCount: files.length, found }
}
