import type { ComponentMarkdownContext } from 'blume'

import {
  absoluteAddress,
  loadCatalog,
  shownSystems,
  systemTitled,
} from '../../lib/catalog.ts'
import type { Catalog, System } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { readInventory } from '../../lib/inventory.ts'
import type { InventoryRow } from '../../lib/inventory.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import { NOTHING_PUBLISHED } from '../indexes/index-lists.ts'

import {
  atlasNamesOf,
  calledByLine,
  namesWithNoEntryOf,
  noEntryLine,
} from './system-atlas.ts'
import {
  LIBRARY_SCREENS_HEADING,
  LIBRARY_THEMING_HEADING,
  librarySectionOf,
} from './system-view.ts'
import { SYSTEMS_LEAD } from './systems-index.ts'

/** A source as a Markdown item: its title linked, its publisher and kind, and what to look for in it. */
function sourceItem(source: System['read'][number]): string {
  return `- ${markdownLink(source.title, source.url)} (${source.publisher}, ${source.kind}). Look for: ${source.lookFor}.`
}

/**
 * Writes a system's library section as Markdown, as the page shows it: what the library is, its theming and the parts of
 * its theme, the screens the site rebuilt from its examples (each linked to its entry on that variant) and its own pages.
 *
 * {@link systemMarkdown} calls it.
 *
 * @param catalog - The catalog.
 * @param system - The system.
 * @param siteUrl - The site's base address; without one the addresses stay root-relative.
 * @returns The section's blocks; none for a system that has no library.
 *
 * @example
 * ```ts
 * librarySectionBlocks(catalog, materialDesign)[0] // => '## MUI'
 * ```
 */
function librarySectionBlocks(
  catalog: Catalog,
  system: System,
  siteUrl?: string,
): string[] {
  const library = librarySectionOf(catalog, system)
  // A system with no library has no section
  if (library === null) {
    return []
  }
  const ideaItems = library.ideas.map(
    ({ name, says }) => `- \`${name}\`: ${says}`,
  )
  const screenItems = library.screens.map(
    (tile) =>
      `- ${markdownLink(tile.title, absoluteAddress(tile.address, siteUrl))}`,
  )
  // The screens and the pages stand only where there is one, as on the page
  const screensBlocks =
    screenItems.length > 0
      ? [
          `${LIBRARY_SCREENS_HEADING}: ${library.screensLead}`,
          screenItems.join('\n'),
        ]
      : []
  const pagesBlocks =
    library.pages.length > 0
      ? [`${library.pagesHeading}:`, library.pages.map(sourceItem).join('\n')]
      : []
  return [
    `## ${library.name}`,
    `${library.whatItIsHeading}: ${library.whatItIs}`,
    `${LIBRARY_THEMING_HEADING}: ${library.theming}`,
    ideaItems.join('\n'),
    ...screensBlocks,
    ...pagesBlocks,
  ]
}

/**
 * Writes a system as Markdown for the page's copy: what it is and whom it serves, its principles and tokens, the library
 * that builds it in code where it has one, the Atlas entries it has a name for with the names it gives things the Atlas
 * has no entry for, and the sources with what to look for in each.
 *
 * {@link systemPageMarkdown} calls it while Blume writes a system's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param system - The system.
 * @param siteUrl - The site's base address; without one the addresses stay root-relative.
 * @returns The Markdown, without the page's title.
 *
 * @example
 * ```ts
 * systemMarkdown(catalog, rows, system).split('\n')[0] // => 'A design system of GitHub …'
 * ```
 */
export function systemMarkdown(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  system: System,
  siteUrl?: string,
): string {
  const principleItems = system.principles.map(
    ({ name, says }) => `- **${name}**: ${says}`,
  )
  const tokenItems = system.tokens.map(
    ({ name, says }) => `- \`${name}\`: ${says}`,
  )
  const atlasItems = atlasNamesOf(catalog, rows, system).map(
    ({ entryTitle, address, calledBy }) =>
      `- ${markdownLink(entryTitle, absoluteAddress(address, siteUrl))}: ${calledByLine(system.title, calledBy)}`,
  )
  const noEntryItems = namesWithNoEntryOf(catalog, rows, system).map(
    ({ name, shows }) => `- ${name}: ${noEntryLine(shows)}`,
  )
  const library = librarySectionOf(catalog, system)
  // The library's own pages are written in its section; Read keeps the rest, as the page does
  const sourceItems = system.read
    .filter((source) => library === null || !library.pages.includes(source))
    .map(sourceItem)
  // The names with no entry follow the entries under their own heading, as the page shows them
  const noEntrySection =
    noEntryItems.length > 0
      ? ['### No entry in the Atlas', noEntryItems.join('\n')]
      : []
  const atlasSection =
    atlasItems.length > 0
      ? ['## Atlas', atlasItems.join('\n'), ...noEntrySection]
      : []
  // A system whose page could not source something says so, as the page does
  const limitsLine =
    system.limits === undefined ? [] : [`Not sourced: ${system.limits}`]
  return [
    system.description,
    `Maker: ${system.maker}`,
    '## Overview',
    `What it is: ${system.whatItIs}`,
    `Whom it serves: ${system.servesWhom}`,
    ...limitsLine,
    '## Principles',
    principleItems.join('\n'),
    '## Tokens',
    tokenItems.join('\n'),
    ...librarySectionBlocks(catalog, system, siteUrl),
    ...atlasSection,
    '## Read',
    sourceItems.join('\n'),
  ].join('\n\n')
}

/**
 * The Markdown form of the `<SystemPage>` tag: the serializer Blume calls while it writes the Markdown copy of each
 * system's page. Blume hands a serializer the page's frontmatter, not the page's file, so the system is found by its
 * title, which the catalog keeps unique among systems.
 *
 * @param context - What Blume hands a serializer: the page's frontmatter.
 * @returns The system as Markdown ({@link systemMarkdown}).
 * @throws When the page's title is no system's: the tag belongs in a system's file only.
 *
 * @example
 * ```ts
 * systemPageMarkdown({ frontmatter: { title: 'Primer' }, children: '' })
 * // => 'The design system of GitHub …'
 * ```
 */
export function systemPageMarkdown(
  context: Pick<ComponentMarkdownContext, 'children' | 'frontmatter'>,
): string {
  const catalog = loadCatalog()
  const { title } = context.frontmatter
  const system =
    typeof title === 'string' ? systemTitled(catalog, title) : undefined
  // The tag belongs on a system's page only; anywhere else the copy would be wrong
  if (!system) {
    throw new Error(
      `<SystemPage> is on a page titled ${JSON.stringify(title)}, which is no system. It belongs in the files under content/systems/ with type: system.`,
    )
  }
  return systemMarkdown(
    catalog,
    readInventory().rows,
    system,
    siteUrlFrom(process.env),
  )
}

/**
 * Writes the systems' index as Markdown, as the page shows it: what the index is, then each system linked with who
 * makes it and what it is; or the empty state alone.
 *
 * {@link systemsIndexMarkdown} calls it for the index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address; without one the addresses stay root-relative.
 * @returns A Markdown list, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * systemsList(catalog).split('\n')[2] // => '- [Primer](/systems/primer), GitHub: The design system of GitHub …'
 * ```
 */
export function systemsList(catalog: Catalog, siteUrl?: string): string {
  const systems = shownSystems(catalog)
  // The production site with nothing published shows that and no more
  if (systems.length === 0) {
    return NOTHING_PUBLISHED
  }
  const items = systems.map(
    (system) =>
      `- ${markdownLink(system.title, absoluteAddress(system.address, siteUrl))}, ${system.maker}: ${system.description} (${countWords(system.read.length, 'source', 'sources')})`,
  )
  return [SYSTEMS_LEAD, items.join('\n')].join('\n\n')
}

/**
 * The Markdown form of the `<SystemsIndex>` tag: the serializer Blume calls while it writes the index's Markdown copy.
 *
 * @returns The index's list ({@link systemsList}).
 *
 * @example
 * ```ts
 * systemsIndexMarkdown() // => 'One page for each design system: …'
 * ```
 */
export function systemsIndexMarkdown(): string {
  return systemsList(loadCatalog(), siteUrlFrom(process.env))
}
