import type { ComponentMarkdownContext } from 'blume'

import {
  absoluteAddress,
  entryOnVariantAddress,
  entryTitled,
  loadCatalog,
  nearEntries,
  shownVariantsOf,
  variantDataAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Entry } from '../../lib/catalog.ts'
import { readInventory } from '../../lib/inventory.ts'
import type { InventoryRow } from '../../lib/inventory.ts'
import { markdownLink } from '../../lib/markdown.ts'
import type { Source } from '../../lib/schemas.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import {
  entrySystemNamesOf,
  systemsWithNoEquivalentOf,
} from '../../lib/system-names.ts'
import { trialChoiceOf } from '../variant-files/variant-record.ts'

import { entryDecisionsBlocks } from './entry-decisions.ts'
import { entryNameFacts } from './entry-view.ts'

/**
 * Writes one Read or See source as a Markdown list item: its title linked, its publisher and kind, and what to look
 * for.
 *
 * @param source - The source.
 * @returns The list item.
 */
function sourceItem(source: Source): string {
  return `- ${markdownLink(source.title, source.url)} (${source.publisher}, ${source.kind}). Look for: ${source.lookFor}.`
}

/**
 * Writes the Markdown copy of an entry page: the definition, "Also called" and "Kinds", "In design systems" (what each
 * design system calls the thing, linked to the system's own page, and each system read to have no equivalent: #828,
 * #827), "Not the same as" with links, what the
 * entry is used for, each variant with its title, address and JSON file (and, for one kept from a trial, whether the
 * product chose it: {@link trialChoiceOf}), the sources with what to look for and the entry's checks. It holds no component tag, so an agent reads it as plain Markdown, and its addresses are absolute once
 * the site has a base address: the copy is read wherever it was pasted.
 * Between the variants and the sources it lists the decisions that compare the entry's variants
 * ({@link entryDecisionsBlocks}).
 *
 * {@link entryPageMarkdown} calls it for the `.md` copy Blume writes beside the page (and for `llms-full.txt` and
 * the search index); tests call it with a catalog of plain objects.
 *
 * @param catalog - The catalog.
 * @param entry - The entry.
 * @param rows - The rows of the inventory, which hold the design systems' names for the thing.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown that replaces `<EntryPage />` in the copy.
 *
 * @example
 * ```ts
 * entryMarkdown(catalog, drawer, readInventory().rows).split('\n')[0]
 * // => 'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.'
 * ```
 */
export function entryMarkdown(
  catalog: Catalog,
  entry: Entry,
  rows: readonly InventoryRow[],
  siteUrl?: string,
): string {
  const blocks: string[] = [entry.definition]

  // "Also called" and "Kinds", each only when the entry has a name to show on it, as the page shows them
  for (const fact of entryNameFacts(entry)) {
    blocks.push(`${fact.label}: ${fact.names.join(', ')}.`)
  }

  const systemItems = [
    ...entrySystemNamesOf(catalog, rows, entry).map(
      ({ name, url, systemTitle }) =>
        `- ${systemTitle}: ${markdownLink(name, url)}`,
    ),
    ...systemsWithNoEquivalentOf(catalog, rows, entry).map(
      (systemTitle) => `- ${systemTitle}: no equivalent`,
    ),
  ]
  // "In design systems" only when a system has a name for the thing, or was read to have none
  if (systemItems.length > 0) {
    blocks.push(['In design systems:', '', ...systemItems].join('\n'))
  }

  const nearItems = nearEntries(catalog, entry).map(
    (near) =>
      `- ${markdownLink(near.title, absoluteAddress(near.address, siteUrl))}: ${near.difference}`,
  )
  // "Not the same as" only when the entry names a near entry
  if (nearItems.length > 0) {
    blocks.push(['Not the same as:', '', ...nearItems].join('\n'))
  }

  blocks.push('## Used for', entry.usedFor)

  const variants = shownVariantsOf(catalog, entry)
  // The variants appear only when the entry has some
  if (variants.length > 0) {
    blocks.push('## Variants')
    // The variants follow each other in their order of position, the first being the one the stage opens on
    for (const variant of variants) {
      const choice = trialChoiceOf(variant)
      blocks.push(
        `### ${variant.title}`,
        [
          `Address: ${absoluteAddress(entryOnVariantAddress(entry, variant.id), siteUrl)}`,
          `Data: ${absoluteAddress(variantDataAddress(variant.id), siteUrl)}`,
          `Credit: ${variant.credit}`,
          `Kept because: ${variant.keptBecause}`,
          // Only a variant kept from a trial says whether the product chose it
          ...(choice === null ? [] : [`Choice: ${choice}`]),
        ].join('\n\n'),
      )
    }
  }

  // The Decisions stand between the Variants and the sources, as on the page
  blocks.push(...entryDecisionsBlocks(catalog, entry, siteUrl))

  const sourceLists: readonly {
    readonly heading: string
    readonly sources: readonly Source[]
  }[] = [
    { heading: 'Read', sources: entry.read },
    { heading: 'See', sources: entry.see },
  ]
  // Read and See each appear only with at least one source
  for (const { heading, sources } of sourceLists) {
    // A list with no source would leave its heading with nothing under it
    if (sources.length > 0) {
      blocks.push(
        `## ${heading}`,
        sources.map((source) => sourceItem(source)).join('\n'),
      )
    }
  }

  blocks.push('## Check', entry.checks.map((check) => `- ${check}`).join('\n'))
  return blocks.join('\n\n')
}

/**
 * Blume's serializer for `<EntryPage />`: it turns the tag into the entry's Markdown, so that the `.md` copy of an
 * entry page, `llms-full.txt` and the search index carry the entry instead of a component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the agent-facing
 * Markdown of each page holding the tag. Blume hands a serializer the page's frontmatter, not its file, so the entry
 * is found by its title, which no other entry has.
 *
 * @param context - What Blume hands a serializer; only the page's frontmatter is read.
 * @returns The entry's Markdown (see {@link entryMarkdown}).
 * @throws When the page's title is no entry's: the tag was put on a page that is no entry.
 *
 * @example
 * ```ts
 * entryPageMarkdown({ frontmatter: { title: 'Drawer' } }) // => 'A drawer is a panel anchored ...'
 * ```
 */
export function entryPageMarkdown(
  context: Pick<ComponentMarkdownContext, 'frontmatter'>,
): string {
  const catalog = loadCatalog()
  const { title } = context.frontmatter
  const entry =
    typeof title === 'string' ? entryTitled(catalog, title) : undefined
  // The tag belongs on entry pages only; anywhere else the copy would be wrong
  if (!entry) {
    throw new Error(
      `<EntryPage /> is on a page titled ${JSON.stringify(title)}, which is no entry. It belongs in the files under content/atlas/<area>/ with type: term.`,
    )
  }
  return entryMarkdown(
    catalog,
    entry,
    readInventory().rows,
    siteUrlFrom(process.env),
  )
}
