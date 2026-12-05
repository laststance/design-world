import { readdirSync, readFileSync } from 'node:fs'

import { parse } from 'yaml'

import { TERM_PAGE } from '../../lib/schemas.ts'

/** The folder of the entries, one folder per area. */
const ATLAS_ROOT = new URL('../../content/atlas/', import.meta.url)

/** An entry's file, by its path under the Atlas: its area's folder and its id (an index page has the id "index"). */
const ENTRY_FILE = /^(?<area>[^/]+)\/(?<id>[^/]+)\.mdx$/u

/** A page's frontmatter: the lines between its two lines of dashes. */
const FRONTMATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---\r?\n/u

/** One entry as its file describes it. */
interface EntryState {
  readonly area: string
  /** The address of the entry's page. */
  readonly address: string
  readonly title: string
  readonly definition: string
}

/**
 * Reads the entries from their files, apart from the catalog and from Blume (a spec imports no module that imports
 * `blume/core/*`), so that a spec can say what the build must hold. Every entry is published: the site has no draft.
 *
 * The specs of `tests/site/` call it while they are collected, so that they stay right when an entry is added.
 *
 * @returns The entries, by path.
 * @throws When an entry's file has no frontmatter or one the schema refuses.
 *
 * @example
 * ```ts
 * entryStates().map(({ address }) => address) // => ['/atlas/components/drawer', '/atlas/components/modal']
 * ```
 */
export function entryStates(): EntryState[] {
  return readdirSync(ATLAS_ROOT, { recursive: true, encoding: 'utf8' })
    .toSorted()
    .flatMap((path) => {
      const groups = ENTRY_FILE.exec(path)?.groups
      const { area, id } = groups ?? {}
      // A folder or an index page is no entry
      if (area === undefined || id === undefined || id === 'index') {
        return []
      }
      const text = readFileSync(new URL(path, ATLAS_ROOT), 'utf8')
      const yaml = FRONTMATTER.exec(text)?.groups?.yaml
      // An entry without frontmatter is a fault of the content
      if (yaml === undefined) {
        throw new Error(`content/atlas/${path} has no frontmatter.`)
      }
      const { title, description } = TERM_PAGE.parse(parse(yaml))
      return [
        {
          area,
          address: `/atlas/${area}/${id}`,
          title,
          definition: description,
        },
      ]
    })
}
