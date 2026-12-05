import {
  A_TO_Z_ADDRESS,
  areaAddress,
  isLive,
  liveAreas,
  shownEntries,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { AREA } from '../../lib/schemas.ts'
import type { AreaId } from '../../lib/schemas.ts'
import {
  pageTitleStyles,
  sharedTitleName,
  sharedTitleStyle,
} from '../../lib/shared-transitions.ts'

import { BROWSE_ALL_ENTRIES } from './a-to-z.ts'

/** What a list shows when nothing in it is published: the honest empty state of the production site. */
export const NOTHING_PUBLISHED = 'Nothing is published yet.'

/**
 * The words above the home page's list of live areas, which name the step the list leads to: a row opens an area,
 * whose index lists its patterns. They stand only above a list that holds something, never above the empty state.
 */
export const CHOOSE_AN_AREA = 'Choose an area to find a pattern.'

/**
 * The home page's directions about an entry page: what every entry page gives, what the thing is used for and its
 * checks, named by their parts (never by the side of the screen they stand on). Nothing more is promised: a stage comes only with a
 * variant, and Read only with sources. They begin with the page they are about, so that a reader knows
 * where to look.
 */
const ENTRY_PAGE_DIRECTIONS =
  'On an entry page, read what the thing is used for and its checks.'

/** The name of the section that holds the areas. */
const ATLAS_LABEL = 'Atlas'

/** A live area as a list links to it. */
interface AreaLink {
  readonly label: string
  readonly address: string
  /** The section the area belongs to: "Atlas". */
  readonly section: string
  /** "2 entries". */
  readonly entryCount: string
  /** The inline style of the row's title: the name it shares with the title of the area's index. */
  readonly titleStyle: string
}

/** An entry as an area's list links to it, with its definition. */
interface EntryLink {
  readonly title: string
  readonly address: string
  readonly definition: string
  /** The inline style of the row's title: the name it shares with the title of the entry's page. */
  readonly titleStyle: string
}

/**
 * Lists the live areas as links with their entry counts, for the home page's "Pattern library" and the Atlas
 * index, so that neither links to an area with nothing published.
 *
 * {@link LiveContents} and {@link AtlasAreas} call it while they render, and the Markdown copies of their pages
 * while Blume writes them.
 *
 * @param catalog - The catalog.
 * @returns One link per live area, in the Atlas's order; none while the site has no entry.
 *
 * @example
 * ```ts
 * liveAreaLinks(catalog)
 * // => [{ label: 'Components', address: '/atlas/components', section: 'Atlas', entryCount: '2 entries' }]
 * ```
 */
export function liveAreaLinks(catalog: Catalog): AreaLink[] {
  return liveAreas(catalog).map((area) => ({
    label: area.label,
    address: area.address,
    section: ATLAS_LABEL,
    entryCount: countWords(area.entryCount, 'entry', 'entries'),
    titleStyle: sharedTitleStyle(sharedTitleName('area', area.id)),
  }))
}

/** The link from the Atlas index to the A to Z index, as a list shows it. */
interface BrowseLink {
  readonly label: string
  readonly address: string
}

/**
 * Gives the link that leads from the Atlas index to the A to Z index (the design review's D19: "Browse all entries"),
 * only while the A to Z index lists an entry, so that the Atlas never links to an empty page.
 *
 * {@link AtlasAreas} calls it while it renders, and the Atlas index's Markdown copy while Blume writes it.
 *
 * @param catalog - The catalog.
 * @returns The link while an entry is published; `null` otherwise.
 *
 * @example
 * ```ts
 * browseAllEntriesLink(catalog) // => { label: 'Browse all entries', address: '/atlas/a-z' }
 * ```
 */
export function browseAllEntriesLink(catalog: Catalog): BrowseLink | null {
  return isLive(catalog, A_TO_Z_ADDRESS)
    ? { label: BROWSE_ALL_ENTRIES, address: A_TO_Z_ADDRESS }
    : null
}

/**
 * Gives the home page's directions about an entry page, only while its list links an area: with nothing published
 * there is no entry page to go to, and the page says that and no more.
 *
 * {@link EntryPageDirections} calls it while it renders, above the list's heading, and {@link entryPageDirectionsMarkdown}
 * while Blume writes the home page's Markdown copy, so that the two say the same.
 *
 * @param catalog - The catalog.
 * @returns The directions while {@link liveAreaLinks} gives a link; `null` while it gives none.
 *
 * @example
 * ```ts
 * entryPageDirections(catalog) // => 'On an entry page, read what the thing is used for and its checks.'
 * entryPageDirections(catalogWithoutEntries) // => null, while the site has no entry
 * ```
 */
export function entryPageDirections(catalog: Catalog): string | null {
  // The directions lead to a page only a listed area can open
  return liveAreaLinks(catalog).length > 0 ? ENTRY_PAGE_DIRECTIONS : null
}

/**
 * Reads the area an index page names, refusing a name that is no area.
 *
 * @param area - The `area` given to `<AreaEntries>`.
 * @returns The area id.
 * @throws When `area` is not one of the twelve areas.
 *
 * @example
 * ```ts
 * areaNamed('components') // => 'components'
 * ```
 */
export function areaNamed(area: unknown): AreaId {
  const parsed = AREA.safeParse(area)
  // An index page that names no area would list nothing, silently
  if (!parsed.success) {
    throw new Error(
      `<AreaEntries area=${JSON.stringify(area)} /> names no area of the Atlas.`,
    )
  }
  return parsed.data
}

/**
 * Lists an area's entries, with their definitions, for the area's index page.
 *
 * {@link AreaEntries} calls it while it renders (with its page's address, which has to be the area's), and the
 * Markdown copy of the page while Blume writes it (without one: Blume hands a serializer no address).
 *
 * @param catalog - The catalog.
 * @param area - The `area` given to `<AreaEntries>`.
 * @param pageAddress - The address of the page that lists them, when known.
 * @returns The shown entries of the area, by title.
 * @throws When `area` is no area, or when the page is not that area's index page.
 *
 * @example
 * ```ts
 * areaEntryLinks(catalog, 'components', '/atlas/components').map((entry) => entry.title)
 * // => ['Drawer', 'Modal']
 * ```
 */
export function areaEntryLinks(
  catalog: Catalog,
  area: unknown,
  pageAddress?: string,
): EntryLink[] {
  const areaId = areaNamed(area)
  // The list belongs on its own area's index page, where readers look for it
  if (
    pageAddress !== undefined &&
    pageAddress.replace(/(.)\/$/u, '$1') !== areaAddress(areaId)
  ) {
    throw new Error(
      `<AreaEntries area="${areaId}" /> is on ${pageAddress}; it belongs on ${areaAddress(areaId)}.`,
    )
  }
  return shownEntries(catalog, areaId).map((entry) => ({
    title: entry.title,
    address: entry.address,
    definition: entry.definition,
    titleStyle: sharedTitleStyle(sharedTitleName('entry', entry.id)),
  }))
}

/**
 * Writes the rule that names the title of an area's index page, which the area's row on the home page and on the
 * Atlas shares (`lib/shared-transitions.ts` says what sharing does).
 *
 * {@link AreaEntries} calls it while it renders and puts the result in a `<style>` of its own.
 *
 * @param area - The `area` given to `<AreaEntries>`.
 * @returns The CSS rule.
 * @throws When `area` is no area.
 *
 * @example
 * ```ts
 * areaTitleStyles('components').includes('area-title-components') // => true
 * ```
 */
export function areaTitleStyles(area: unknown): string {
  return pageTitleStyles(sharedTitleName('area', areaNamed(area)))
}
