import { balancedRowSizes, twelveColumnSpans } from '../../lib/balanced-rows.ts'
import {
  A_TO_Z_ADDRESS,
  areaAddress,
  isLive,
  liveAreas,
  shownDecisions,
  shownEntries,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { AREA, AREA_DESCRIPTIONS } from '../../lib/schemas.ts'
import type { AreaId } from '../../lib/schemas.ts'
import {
  pageTitleStyles,
  sharedTitleName,
  sharedTitleStyle,
} from '../../lib/shared-transitions.ts'

import { BROWSE_ALL_ENTRIES } from './a-to-z.ts'
import { decisionRows } from './decisions-index.ts'

/** What a list shows when nothing in it is published: the honest empty state of the production site. */
export const NOTHING_PUBLISHED = 'Nothing is published yet.'

/**
 * The first words above the home page's list of live areas, which name the step the list leads to: a row opens an area,
 * whose index lists its patterns. They stand only above a list that holds something, never above the empty state, and
 * the directions about an entry page follow them in the same paragraph ({@link areaListLead}).
 */
const CHOOSE_AN_AREA = 'Choose an area to find a pattern.'

/**
 * The directions about an entry page that the home page's list of areas carries: what every entry page gives, what the thing is used for and its
 * checks, named by their parts (never by the side of the screen they stand on). Nothing more is promised: a stage comes only with a
 * variant, and Read only with sources. They begin with the page they are about, so that a reader knows
 * where to look.
 */
const ENTRY_PAGE_DIRECTIONS =
  'On an entry page, read what the thing is used for and its checks.'

/** A live area as a list links to it. */
export interface AreaLink {
  /** The area's id, which names its row for a test and its picture. */
  readonly id: AreaId
  readonly label: string
  readonly address: string
  /** What the area holds, in one sentence ({@link AREA_DESCRIPTIONS}), as every list of areas shows it under the name. */
  readonly description: string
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
 * Lists the live areas as links with their sentence and their entry counts, for the home page's list of areas ("Atlas")
 * and the Atlas index, so that neither links to an area with nothing published and no area row is a name and a count
 * alone.
 *
 * {@link LiveContents} and {@link AtlasAreas} call it while they render, and the Markdown copies of their pages
 * while Blume writes them.
 *
 * @param catalog - The catalog.
 * @returns One link per live area, in the Atlas's order; none while the site has no entry.
 *
 * @example
 * ```ts
 * liveAreaLinks(catalog)[0]
 * // => { id: 'components', label: 'Components', address: '/atlas/components', description: 'The parts an interface is built from, ...', entryCount: '2 entries', titleStyle: '...' }
 * ```
 */
export function liveAreaLinks(catalog: Catalog): AreaLink[] {
  return liveAreas(catalog).map((area) => ({
    id: area.id,
    label: area.label,
    address: area.address,
    description: AREA_DESCRIPTIONS[area.id],
    entryCount: countWords(area.entryCount, 'entry', 'entries'),
    titleStyle: sharedTitleStyle(sharedTitleName('area', area.id)),
  }))
}

/** A row of the home page's list of areas, as {@link LinkRows} draws it. */
interface HomeAreaRow {
  readonly title: string
  readonly address: string
  readonly note: string
  readonly meta: string
  /** The inline style of the row's title: always empty, since the home page shares no title with the area's page. */
  readonly titleStyle: ''
}

/**
 * Lists the live areas as the rows of the home page's list of areas. A row carries no shared title name: the name
 * `area-title-<id>` stands on the Atlas's tiles alone, where it travels to the area's own headline, so that a move from
 * the home page to the Atlas shows no names travelling before the page arrives ("Focus and motion", DESIGN.md).
 *
 * {@link LiveContents} calls it while the home page renders.
 *
 * @param catalog - The catalog.
 * @returns One row per live area, in the Atlas's order; none while the site has no entry.
 *
 * @example
 * ```ts
 * homeAreaRows(catalog)[0]
 * // => { title: 'Components', address: '/atlas/components', note: 'The parts an interface is built from, ...', meta: '2 entries', titleStyle: '' }
 * ```
 */
export function homeAreaRows(catalog: Catalog): HomeAreaRow[] {
  return liveAreaLinks(catalog).map((link) => ({
    title: link.label,
    address: link.address,
    note: link.description,
    meta: link.entryCount,
    titleStyle: '',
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
 * {@link areaListLead} calls it, so that the words the home page's list of areas leads with and its Markdown copy say the
 * same.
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
 * Gives the one paragraph of words that lead into the home page's list of areas: the step a row leads to
 * ({@link CHOOSE_AN_AREA}) and the directions about an entry page ({@link entryPageDirections}), so that every sentence of
 * the page stands under the heading of its section and none stands loose above it.
 *
 * {@link LiveContents} calls it while the home page renders, and {@link liveContentsList} while Blume writes the page's
 * Markdown copy.
 *
 * @param catalog - The catalog.
 * @returns The two sentences as one paragraph while an area is listed; `null` while none is, since the empty list is
 * led into by no words.
 *
 * @example
 * ```ts
 * areaListLead(catalog)
 * // => 'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.'
 * areaListLead(catalogWithoutEntries) // => null
 * ```
 */
export function areaListLead(catalog: Catalog): string | null {
  const directions = entryPageDirections(catalog)
  return directions === null ? null : `${CHOOSE_AN_AREA} ${directions}`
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

/**
 * Writes the count that heads the home page's and the Atlas's lines of numbers: how many entries there are and in how
 * many areas, from the catalog.
 *
 * The home page's counts and the Atlas's opening call it while their pages build, and their Markdown copies while
 * Blume writes them.
 *
 * @param catalog - The catalog.
 * @returns "345 entries in 14 areas", or `null` while no entry is published, so that nothing counts what is not there.
 *
 * @example
 * ```ts
 * entriesInAreasLine(catalog) // => '345 entries in 14 areas'
 * entriesInAreasLine(catalogWithoutEntries) // => null
 * ```
 */
export function entriesInAreasLine(catalog: Catalog): string | null {
  const entryCount = shownEntries(catalog).length
  // Nothing published says nothing of its size
  if (entryCount === 0) {
    return null
  }
  return `${countWords(entryCount, 'entry', 'entries')} in ${countWords(liveAreas(catalog).length, 'area', 'areas')}`
}

/** The heading over the decisions' rows on the home page and the Atlas index. */
export const DECISIONS_HEADING = 'Decisions'

/** The words that lead into the decisions' rows: the step a row leads to (a decision, which says when to choose which). */
export const DECISIONS_LEAD =
  'Not sure which variant to use? Each decision compares them and says when to choose which.'

/** The label of the pill that leads from the decisions' rows to the Decisions index. */
export const ALL_DECISIONS = 'All decisions'

/** How many decisions the home page's list shows before it sends the reader to the Decisions index. */
export const DECISIONS_SHOWN = 3

/** A decision as the home page's and the Atlas's lists link it. */
interface DecisionLink {
  readonly title: string
  readonly address: string
  /** The decision in one sentence. */
  readonly description: string
  /** The day, what there is to compare and check: "Dec 3, 2026 · 2 variants · 6 checks". */
  readonly facts: string
}

/**
 * Lists the newest decisions as links with their sentence and their facts, for the home page and the Atlas index, so
 * that a reader who has not looked in the top bar finds them. Nothing is listed while no decision is published.
 *
 * {@link DecisionLinks} calls it while the home page and the Atlas index render, and their Markdown copies while
 * Blume writes them.
 *
 * @param catalog - The catalog.
 * @returns At most {@link DECISIONS_SHOWN} decisions, the newest first.
 *
 * @example
 * ```ts
 * decisionLinks(catalog)[0]?.title // => 'A drawer over the page or beside it?'
 * ```
 */
export function decisionLinks(catalog: Catalog): DecisionLink[] {
  return decisionRows(catalog)
    .slice(0, DECISIONS_SHOWN)
    .map((row) => ({
      title: row.title,
      address: row.address,
      description: row.description,
      facts: [row.dayLabel, row.facts]
        .filter((part): part is string => part !== null)
        .join(' · '),
    }))
}

/**
 * Says whether the Decisions index holds more decisions than {@link decisionLinks} lists, so that a link to the index
 * stands under the list only when there is more to see there.
 *
 * {@link DecisionLinks} calls it while it renders.
 *
 * @param catalog - The catalog.
 * @returns Whether more than {@link DECISIONS_SHOWN} decisions are published.
 *
 * @example
 * ```ts
 * hasMoreDecisions(catalog) // => false while one decision is published
 * ```
 */
export function hasMoreDecisions(catalog: Catalog): boolean {
  return shownDecisions(catalog).length > DECISIONS_SHOWN
}

/**
 * Cuts an address after each of its slashes, so that a row of links can offer a place to break at each slash and
 * nowhere else: a long address ("/api/docs/pages/atlas/components/drawer.json") then breaks between its folders and keeps
 * its file name whole, where a line that broke wherever it ran out of room cut "drawer.json" in two ("drawer.j" over "son").
 *
 * {@link AgentAddresses} gives each row of the list of addresses its parts; `LinkRows.astro` puts a break opportunity
 * after each part.
 *
 * @param address - An address as a row reads it.
 * @returns The address cut after each slash, in order; the parts joined are the address.
 *
 * @example
 * ```ts
 * addressParts('/api/docs/pages.json') // => ['/', 'api/', 'docs/', 'pages.json']
 * ```
 */
export function addressParts(address: string): string[] {
  return address.split(/(?<=\/)/u)
}

/** One row of {@link LinkRows} paired with its multi-column span style and whether it stands in the first row. */
interface LinkRowLayout<Row> {
  readonly row: Row
  /** The twelve-column span style for a multi-column list (`--row-span: 4` or `6`); none for a single-column list. */
  readonly rowStyle: string | undefined
  /** Whether the row stands on the first row of a multi-column grid and carries the top hairline. */
  readonly isFirstRow: boolean
}

/**
 * Pairs each row of a link list with its twelve-column span and first-row flag for a multi-column list from 48rem: up
 * to three rows across balanced evenly (13 areas stand 3, 3, 3, 2 and 2), so no area stands alone on the last row,
 * while a single-column list leaves each row unstyled.
 *
 * `LinkRows.astro` calls it while rendering so the template carries no branching logic.
 *
 * @param rows - The rows to lay out.
 * @param columns - Whether the list stands in one column (`1`) or a balanced multi-column grid (`2`) from 48rem.
 * @returns Each row paired with its optional span style and first-row flag.
 *
 * @example
 * ```ts
 * linkRowLayouts(['a', 'b', 'c', 'd', 'e'], 2).map(({ rowStyle }) => rowStyle)
 * // => ['--row-span: 4', '--row-span: 4', '--row-span: 4', '--row-span: 6', '--row-span: 6']
 * ```
 */
export function linkRowLayouts<Row>(
  rows: readonly Row[],
  columns: 1 | 2,
): LinkRowLayout<Row>[] {
  // Single-column lists take no grid span or first-row marker
  if (columns === 1) {
    return rows.map((row) => ({ row, rowStyle: undefined, isFirstRow: false }))
  }
  const sizes = balancedRowSizes(rows.length, 3)
  const spans = twelveColumnSpans(rows.length, 3)
  const firstRowCount = sizes[0] ?? 0
  return rows.map((row, index) => ({
    row,
    rowStyle: `--row-span: ${String(spans[index])}`,
    isFirstRow: index < firstRowCount,
  }))
}
