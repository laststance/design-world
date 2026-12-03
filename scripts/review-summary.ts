import { buildCatalog, shownEntries, shownVariants } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import {
  AREA_IDS,
  AREA_LABELS,
  SITE_KIND_IDS,
  SITE_KIND_LABELS,
} from '../lib/schemas.ts'
import type { AreaId } from '../lib/schemas.ts'

import { waitingItems } from './review-items.ts'
import type { ProjectFiles, ReviewItem } from './review-items.ts'

/** The fewest published entries v1 asks of the area that holds the components. */
const COMPONENTS_FLOOR_ENTRIES = 100

/** The fewest published entries v1 asks of the area that holds the layouts. */
const LAYOUT_FLOOR_ENTRIES = 30

/** The fewest published entries v1 asks of each other area that holds entries. */
const AREA_FLOOR_ENTRIES = 18

/** The fewest published entries and variants v1 asks of each kind of site. */
const SITE_KIND_FLOOR = 10

/**
 * Gives the fewest published entries v1 asks of an area: 100 of Components, 30 of Layout, 18 of each other area, and
 * none of Systems, which holds system pages instead.
 *
 * @param area - The area's id.
 * @returns The floor, or `null` for an area without one.
 */
function floorOf(area: AreaId): number | null {
  const floors: Partial<Record<AreaId, number | null>> = {
    components: COMPONENTS_FLOOR_ENTRIES,
    layout: LAYOUT_FLOOR_ENTRIES,
    systems: null,
  }
  return area in floors ? (floors[area] ?? null) : AREA_FLOOR_ENTRIES
}

/**
 * Writes a count with its noun, in the singular for one.
 *
 * @param count - How many.
 * @param singular - The noun for one.
 * @param plural - The noun for any other count; the singular with an "s" unless given.
 * @returns The words, as `1 link`, `3 links` or `2 entries`.
 */
function counted(
  count: number,
  singular: string,
  plural = `${singular}s`,
): string {
  return `${count} ${count === 1 ? singular : plural}`
}

/**
 * Writes what waits in one place: its links, its variants and its entries.
 *
 * @param waiting - How many of each wait.
 * @returns The words, as `8 links, 4 variants and 2 entries wait`, or `nothing waits`.
 */
function waitingWords(waiting: {
  readonly links: number
  readonly variants: number
  readonly entries: number
}): string {
  const { links, variants, entries } = waiting
  // A place where all is reviewed says so in two words
  if (links + variants + entries === 0) {
    return 'nothing waits'
  }
  return `${counted(links, 'link')}, ${counted(variants, 'variant')} and ${counted(entries, 'entry', 'entries')} wait`
}

/**
 * Counts what waits on the entries of one area, or on all of them.
 *
 * @param catalog - The catalog.
 * @param items - What waits.
 * @param area - The area; every area unless given.
 * @returns The links on those entries' pages, their draft variants, and the draft entries among them.
 */
function waitingIn(
  catalog: Catalog,
  items: readonly ReviewItem[],
  area?: AreaId,
): {
  readonly links: number
  readonly variants: number
  readonly entries: number
} {
  const entries = catalog.entries.filter(
    (entry) => area === undefined || entry.area === area,
  )
  const files = new Set(entries.map((entry) => entry.file))
  const titles = new Set(entries.map((entry) => entry.title))
  return {
    links: items.filter((item) => item.kind === 'link' && files.has(item.file))
      .length,
    variants: items.filter(
      (item) => item.kind === 'variant' && titles.has(item.entry),
    ).length,
    entries: entries.filter((entry) => entry.draft).length,
  }
}

/**
 * Writes the line of one area: its published entries against its floor, and what waits there.
 *
 * @param catalog - The catalog, as production shows it.
 * @param items - What waits.
 * @param area - The area.
 * @returns The line, as `Motion has 11 of 18: 3 links, 0 variants and 1 entry wait.`
 */
function areaLine(
  catalog: Catalog,
  items: readonly ReviewItem[],
  area: AreaId,
): string {
  const floor = floorOf(area)
  const published = shownEntries(catalog, area).length
  const has =
    floor === null
      ? `${AREA_LABELS[area]} holds system pages and has no floor`
      : `${AREA_LABELS[area]} has ${published} of ${floor}`
  return `${has}: ${waitingWords(waitingIn(catalog, items, area))}.`
}

/**
 * Writes the line of what was reviewed before and waits again, when anything does.
 *
 * @param items - What waits.
 * @returns The line, or none when every item is new.
 */
function reviewedBeforeLines(items: readonly ReviewItem[]): string[] {
  const changedLinks = items.filter(
    (item) => item.kind === 'link' && item.waits === 'changed',
  ).length
  const staleLinks = items.filter(
    (item) => item.kind === 'link' && item.waits === 'stale',
  ).length
  const changedVariants = items.filter(
    (item) => item.kind === 'variant' && item.waits === 'changed',
  ).length
  // Nothing the owner reviewed before waits again
  if (changedLinks + staleLinks + changedVariants === 0) {
    return []
  }
  return [
    `Reviewed before and waiting again: ${counted(changedLinks, 'link')} and ${counted(changedVariants, 'variant')} changed since the review, and ${counted(staleLinks, 'link')} last seen over 180 days ago.`,
  ]
}

/**
 * Writes the summary of what waits for the owner's review: the links, variants and entries that wait, each area's
 * published entries against its v1 floor with what waits there, the decisions' links, and each kind of site's
 * published entries and variants against its floor of ten.
 *
 * The review helper prints it when it starts, and `pnpm review:summary` prints it alone, which needs no terminal.
 *
 * @param files - The project's files, as the catalog's reader gives them.
 * @param today - The moment the summary is made at, for the age of each review.
 * @returns The summary's lines.
 * @throws {@link CatalogError} when the content has a problem.
 *
 * @example
 * ```ts
 * reviewSummary(readCatalogFiles(process.cwd()), new Date())[0]
 * // => '42 links, 9 variants and 3 entries wait.'
 * ```
 */
export function reviewSummary(files: ProjectFiles, today: Date): string[] {
  const catalog = buildCatalog({ ...files, showDrafts: false })
  const items = waitingItems(files, today)
  const decisionFiles = new Set(catalog.decisions.map(({ file }) => file))
  const decisionLinks = items.filter(
    (item) => item.kind === 'link' && decisionFiles.has(item.file),
  ).length
  const draftDecisions = catalog.decisions.filter(({ draft }) => draft).length
  const all = waitingIn(catalog, items)
  const shown = shownVariants(catalog).map(({ variant }) => variant)
  const everywhere = waitingWords({
    ...all,
    links: all.links + decisionLinks,
  })
  return [
    `${everywhere.charAt(0).toUpperCase()}${everywhere.slice(1)}.`,
    ...reviewedBeforeLines(items),
    '',
    'By area, the published entries against the v1 floor, and what waits there:',
    ...AREA_IDS.map((area) => `  ${areaLine(catalog, items, area)}`),
    `  Decisions: ${counted(decisionLinks, 'link')} and ${counted(draftDecisions, 'draft decision')} wait.`,
    '',
    `By kind of site, the published entries and variants against the v1 floor of ${SITE_KIND_FLOOR}:`,
    ...SITE_KIND_IDS.map((kind) => {
      const published = [...shownEntries(catalog), ...shown].filter(
        ({ siteKinds }) => siteKinds?.includes(kind),
      ).length
      return `  ${SITE_KIND_LABELS[kind]} has ${published} of ${SITE_KIND_FLOOR}.`
    }),
  ]
}
