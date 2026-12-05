import type { ComponentMarkdownContext } from 'blume'

import { absoluteAddress, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'

import {
  areaEntryLinks,
  browseAllEntriesLink,
  CHOOSE_AN_AREA,
  entryPageDirections,
  liveAreaLinks,
  NOTHING_PUBLISHED,
} from './index-lists.ts'

/**
 * Writes the home page's "Pattern library" list as Markdown, as the page shows it: the words that send the reader
 * to an area ({@link CHOOSE_AN_AREA}), then each live area linked, with its section and its number of entries; or the
 * empty state alone.
 *
 * {@link liveContentsMarkdown} calls it for the home page's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The words and a Markdown list, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * liveContentsList(catalog)
 * // => 'Choose an area to find a pattern.\n\n- [Components](/atlas/components), in the Atlas: 2 entries'
 * ```
 */
export function liveContentsList(catalog: Catalog, siteUrl?: string): string {
  const links = liveAreaLinks(catalog)
  // The production site with nothing published shows that, links nowhere and sends the reader nowhere
  if (links.length === 0) {
    return NOTHING_PUBLISHED
  }
  const list = links
    .map(
      (link) =>
        `- ${markdownLink(link.label, absoluteAddress(link.address, siteUrl))}, in the ${link.section}: ${link.entryCount}`,
    )
    .join('\n')
  return `${CHOOSE_AN_AREA}\n\n${list}`
}

/**
 * Writes the Atlas index's list of live areas as Markdown, each with its number of entries, then the link to every
 * entry by name ({@link browseAllEntriesLink}), or the empty state.
 *
 * {@link atlasAreasMarkdown} calls it for the Atlas index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns A Markdown list and, under it, the link to the A to Z index; or "Nothing is published yet."
 *
 * @example
 * ```ts
 * atlasAreasList(catalog)
 * // => '- [Components](/atlas/components): 2 entries\n\n[Browse all entries](/atlas/a-z)'
 * ```
 */
export function atlasAreasList(catalog: Catalog, siteUrl?: string): string {
  const links = liveAreaLinks(catalog)
  // Without a live area the copy says what the page says: nothing is published yet
  if (links.length === 0) {
    return NOTHING_PUBLISHED
  }
  const list = links
    .map(
      (link) =>
        `- ${markdownLink(link.label, absoluteAddress(link.address, siteUrl))}: ${link.entryCount}`,
    )
    .join('\n')
  const browse = browseAllEntriesLink(catalog)
  // The page's link to every entry by name is in its copy too, while the A to Z index has an entry
  return browse === null
    ? list
    : `${list}\n\n${markdownLink(browse.label, absoluteAddress(browse.address, siteUrl))}`
}

/**
 * Writes an area index's list of entries as Markdown, each linked with its definition, or the empty state.
 *
 * {@link areaEntriesMarkdown} calls it for the area index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param area - The `area` given to `<AreaEntries>`.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns A Markdown list, or "Nothing is published yet."
 * @throws When `area` is no area of the Atlas.
 *
 * @example
 * ```ts
 * areaEntriesList(catalog, 'components').split('\n')[0]
 * // => '- [Drawer](/atlas/components/drawer): A drawer is a panel anchored to an edge of the screen ...'
 * ```
 */
export function areaEntriesList(
  catalog: Catalog,
  area: unknown,
  siteUrl?: string,
): string {
  const links = areaEntryLinks(catalog, area)
  // An area with no entry says what its page says: nothing is published yet
  if (links.length === 0) {
    return NOTHING_PUBLISHED
  }
  return links
    .map(
      (link) =>
        `- ${markdownLink(link.title, absoluteAddress(link.address, siteUrl))}: ${link.definition}`,
    )
    .join('\n')
}

/**
 * Blume's serializer for `<EntryPageDirections />`, the home page's directions about an entry page: the words the page
 * shows, or nothing while the library lists nothing, so that the home page's `.md` copy says what the page says and
 * holds no component tag (a serializer that returned `null` would leave the tag in the copy).
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the home page's
 * agent-facing Markdown.
 *
 * @returns The directions (see {@link entryPageDirections}), or an empty string while the site has no entry.
 *
 * @example
 * ```ts
 * entryPageDirectionsMarkdown() // => '' while the site has no entry
 * ```
 */
export function entryPageDirectionsMarkdown(): string {
  // While the site has no entry the copy, as the page, says nothing of an entry page, and keeps no tag in its place
  return entryPageDirections(loadCatalog()) ?? ''
}

/**
 * Blume's serializer for `<LiveContents />`, the home page's list of what is live: the list as Markdown, so that the
 * home page's `.md` copy holds no component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the home page's
 * agent-facing Markdown.
 *
 * @returns The words and the list (see {@link liveContentsList}).
 *
 * @example
 * ```ts
 * liveContentsMarkdown() // => 'Nothing is published yet.' while the site has no entry
 * ```
 */
export function liveContentsMarkdown(): string {
  return liveContentsList(loadCatalog(), siteUrlFrom(process.env))
}

/**
 * Blume's serializer for `<AtlasAreas />`, the Atlas index's list of live areas.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`.
 *
 * @returns The list (see {@link atlasAreasList}).
 *
 * @example
 * ```ts
 * atlasAreasMarkdown() // => '- [Components](/atlas/components): 2 entries'
 * ```
 */
export function atlasAreasMarkdown(): string {
  return atlasAreasList(loadCatalog(), siteUrlFrom(process.env))
}

/**
 * Blume's serializer for `<AreaEntries area="..." />`, an area index's list of entries; it reads the `area` prop,
 * which Blume reads from the tag as literal data.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`.
 *
 * @param context - What Blume hands a serializer; only the props are read.
 * @returns The list (see {@link areaEntriesList}).
 * @throws When the tag's `area` is no area of the Atlas.
 *
 * @example
 * ```ts
 * areaEntriesMarkdown({ props: { area: 'components' } }) // => '- [Drawer](/atlas/components/drawer): ...'
 * ```
 */
export function areaEntriesMarkdown(
  context: Pick<ComponentMarkdownContext, 'props'>,
): string {
  return areaEntriesList(
    loadCatalog(),
    context.props.area,
    siteUrlFrom(process.env),
  )
}
