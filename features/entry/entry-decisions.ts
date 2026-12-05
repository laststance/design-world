import { absoluteAddress, backlinksOf } from '../../lib/catalog.ts'
import type { Catalog, Entry } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { markdownLink } from '../../lib/markdown.ts'

/** A decision as a row of an entry page's Decisions section shows it. */
interface DecisionRow {
  /** The decision's title, which names the question it settles ("A drawer over the page or beside it?"). */
  readonly title: string
  /** The root-relative address of the decision's page, which the row's title links. */
  readonly address: string
  /** The decision in one sentence (its frontmatter `description`). */
  readonly summary: string
}

/** What an entry page's Decisions section shows: its rows and the count beside its heading. */
interface EntryDecisionsView {
  /** One row for each decision that compares a variant of the entry; empty while no decision does. */
  readonly rows: readonly DecisionRow[]
  /** "1 decision" or "2 decisions". */
  readonly count: string
}

/**
 * Works out the Decisions section of an entry page: the decisions that compare one of the entry's variants, so that
 * a reader of the entry finds the page that helps them choose between its variants.
 *
 * {@link EntryDecisions} calls it while an entry page renders, and {@link entryDecisionsBlocks} for the page's Markdown
 * copy; it asks the catalog ({@link backlinksOf}), so a decision is listed for as long as it is in the catalog.
 *
 * @param catalog - The catalog.
 * @param entry - The entry whose page is rendered.
 * @returns The section's rows, in the catalog's order of decisions, and its count; no rows for an entry that no
 * decision compares.
 *
 * @example
 * ```ts
 * entryDecisionsView(catalog, drawer)
 * // => { rows: [{ title: 'A drawer over the page or beside it?', address: '/decisions/drawer-over-or-beside', summary: 'An overlay drawer takes …' }], count: '1 decision' }
 * ```
 */
export function entryDecisionsView(
  catalog: Catalog,
  entry: Entry,
): EntryDecisionsView {
  const { decisions } = backlinksOf(catalog, entry)
  return {
    rows: decisions.map((decision) => ({
      title: decision.title,
      address: decision.address,
      summary: decision.description,
    })),
    count: countWords(decisions.length, 'decision', 'decisions'),
  }
}

/**
 * Writes the Decisions block of an entry's Markdown copy: the heading and one list item for each decision, its title
 * linked and its one sentence after it, as the near entries are written.
 *
 * {@link entryMarkdown} calls it between the Variants and the Read blocks, and adds what it returns to the copy.
 *
 * @param catalog - The catalog.
 * @param entry - The entry whose copy is written.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The heading and the list as two blocks, or no block while no decision compares the entry: a heading with
 * nothing under it would promise a list.
 *
 * @example
 * ```ts
 * entryDecisionsBlocks(catalog, drawer, 'https://design-world.example')
 * // => ['## Decisions', '- [A drawer over the page or beside it?](https://design-world.example/decisions/drawer-over-or-beside): An overlay drawer takes …']
 * ```
 */
export function entryDecisionsBlocks(
  catalog: Catalog,
  entry: Entry,
  siteUrl?: string,
): string[] {
  const { rows } = entryDecisionsView(catalog, entry)
  // The heading appears only when a decision compares the entry
  if (rows.length === 0) {
    return []
  }
  return [
    '## Decisions',
    rows
      .map(
        (row) =>
          `- ${markdownLink(row.title, absoluteAddress(row.address, siteUrl))}: ${row.summary}`,
      )
      .join('\n'),
  ]
}
