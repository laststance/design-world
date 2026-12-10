import { readdirSync, readFileSync } from 'node:fs'

import { parse } from 'yaml'

import { DECISION_PAGE, TERM_PAGE } from '../../lib/schemas.ts'

/** The folder of the entries, one folder per area. */
const ATLAS_ROOT = new URL('../../content/atlas/', import.meta.url)

/** An entry's file, by its path under the Atlas: its area's folder and its id (an index page is the file named index). */
const ENTRY_FILE = /^(?<area>[^/]+)\/(?<id>[^/]+)\.mdx$/u

/** The folder of the decisions, one file for each. */
const DECISIONS_ROOT = new URL('../../content/decisions/', import.meta.url)

/** A page's frontmatter: the lines between its two lines of dashes. */
const FRONTMATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---\r?\n/u

/** One decision as its file describes it. */
interface DecisionState {
  /** The address of the decision's page. */
  readonly address: string
  /** The decision's question, which is its title. */
  readonly title: string
  /** The decision in one sentence. */
  readonly description: string
  /** The day it was published, `YYYY-MM-DD`. Every decision names one: the schema refuses a decision without (DW1101). */
  readonly date: string
  /** How many variants it compares. */
  readonly variantCount: number
  /** The ids of the variants it compares, in the order its page shows them. */
  readonly variantIds: readonly string[]
  /** How many checks it has. */
  readonly checkCount: number
}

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

/**
 * Reads the decisions from their files, apart from the catalog and from Blume, so that a spec can say what the
 * Decisions index must list. Every decision is published: the site has no draft.
 *
 * The specs of `tests/site/` call it while they are collected, so that they stay right when a decision is added.
 *
 * @returns The decisions, by path.
 * @throws When a decision's file has no frontmatter or one the schema refuses.
 *
 * @example
 * ```ts
 * decisionStates().map(({ address }) => address) // => ['/decisions/drawer-over-or-beside']
 * ```
 */
export function decisionStates(): DecisionState[] {
  return readdirSync(DECISIONS_ROOT, { encoding: 'utf8' })
    .toSorted()
    .filter((file) => file.endsWith('.mdx') && file !== 'index.mdx')
    .map((file) => {
      const text = readFileSync(new URL(file, DECISIONS_ROOT), 'utf8')
      const yaml = FRONTMATTER.exec(text)?.groups?.yaml
      // A decision without frontmatter is a fault of the content
      if (yaml === undefined) {
        throw new Error(`content/decisions/${file} has no frontmatter.`)
      }
      const page = DECISION_PAGE.parse(parse(yaml))
      return {
        address: `/decisions/${file.replace(/\.mdx$/u, '')}`,
        title: page.title,
        description: page.description,
        date: page.date,
        variantCount: page.variants.length,
        variantIds: page.variants.map((variant) => variant.id),
        checkCount: page.checks.length,
      }
    })
}
