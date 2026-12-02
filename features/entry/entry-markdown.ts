import type { ComponentMarkdownContext } from 'blume'

import { buildMomentOf } from '../../lib/build-moment.ts'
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
import { linkState } from '../../lib/link-state.ts'
import { markdownLink, markdownQuote } from '../../lib/markdown.ts'
import type { Source } from '../../lib/schemas.ts'
import { siteUrlFrom } from '../../lib/site.ts'

/**
 * Writes one Read or See source as a Markdown list item: its title linked, its publisher and kind, what to look for,
 * and where it stands with the owner.
 *
 * @param source - The source.
 * @param today - The moment of the build.
 * @returns The list item.
 */
function sourceItem(source: Source, today: Date): string {
  return `- ${markdownLink(source.title, source.url)} (${source.publisher}, ${source.kind}). Look for: ${source.lookFor}. ${linkState(source, today).words}.`
}

/**
 * Writes the Markdown copy of an entry page: the definition, "Also called", "Not the same as" with links, each
 * variant with its title, address, JSON file and Prompt, the sources with what to look for, the entry's Prompt and
 * its checks. It holds no component tag, so an agent reads it as plain Markdown, and its addresses are absolute once
 * the site has a base address: the copy is read wherever it was pasted.
 *
 * {@link entryPageMarkdown} calls it for the `.md` copy Blume writes beside the page (and for `llms-full.txt` and
 * the search index); tests call it with a catalog of plain objects.
 *
 * @param catalog - The catalog, which decides which variants and near entries this build shows.
 * @param entry - The entry.
 * @param today - The moment of the build, for the state of each source.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown that replaces `<EntryPage />` in the copy.
 *
 * @example
 * ```ts
 * entryMarkdown(catalog, drawer, new Date()).split('\n')[0]
 * // => 'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.'
 * ```
 */
export function entryMarkdown(
  catalog: Catalog,
  entry: Entry,
  today: Date,
  siteUrl?: string,
): string {
  const blocks: string[] = [entry.definition]

  // "Also called" only when the pattern has other names
  if (entry.otherNames.length > 0) {
    blocks.push(`Also called: ${entry.otherNames.join(', ')}.`)
  }

  const nearItems = nearEntries(catalog, entry).map((near) => {
    // A near entry left out of this build is named without a link
    const name =
      near.address === null
        ? near.title
        : markdownLink(near.title, absoluteAddress(near.address, siteUrl))
    return `- ${name}: ${near.difference}`
  })
  blocks.push(['Not the same as:', '', ...nearItems].join('\n'))

  const variants = shownVariantsOf(catalog, entry)
  // The variants appear only when this build publishes some
  if (variants.length > 0) {
    blocks.push('## Variants')
    // The variants follow each other in their order of position, the first being the one the stage opens on
    for (const variant of variants) {
      blocks.push(
        `### ${variant.title}`,
        [
          `Address: ${absoluteAddress(entryOnVariantAddress(entry, variant.id), siteUrl)}`,
          `Data: ${absoluteAddress(variantDataAddress(variant.id), siteUrl)}`,
          `Credit: ${variant.credit}`,
          `Kept because: ${variant.keptBecause}`,
        ].join('\n\n'),
        'Prompt:',
        markdownQuote(variant.prompt),
      )
    }
  }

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
        sources.map((source) => sourceItem(source, today)).join('\n'),
      )
    }
  }

  blocks.push(
    '## Prompt',
    markdownQuote(entry.prompt),
    '## Check',
    entry.checks.map((check) => `- ${check}`).join('\n'),
  )
  return blocks.join('\n\n')
}

/**
 * Blume's serializer for `<EntryPage />`: it turns the tag into the entry's Markdown, so that the `.md` copy of an
 * entry page, `llms-full.txt` and the search index carry the entry instead of a component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the agent-facing
 * Markdown of each page holding the tag. Blume hands a serializer the page's frontmatter, not its file, so the entry
 * is found by its title, which no other entry has. It judges the sources from the moment the build took, as the page
 * does ({@link buildMomentOf}), so that the page and its copy say the same of each source.
 *
 * @param context - What Blume hands a serializer; only the page's frontmatter is read.
 * @returns The entry's Markdown (see {@link entryMarkdown}).
 * @throws When the page's title is no entry's: the tag was put on a page that is no entry; when the build took no
 * moment.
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
    buildMomentOf(process.env),
    siteUrlFrom(process.env),
  )
}
