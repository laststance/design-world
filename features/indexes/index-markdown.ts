import type { ComponentMarkdownContext } from 'blume'

import {
  absoluteAddress,
  decisionsNewestFirst,
  loadCatalog,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'

import { aToZView } from './a-to-z.ts'
import { ATLAS_LEAD, atlasOpening, atlasTiles } from './atlas-view.ts'
import { DECISIONS_INDEX_LEAD } from './decisions-index.ts'
import {
  areaEntryLinks,
  areaListLead,
  DECISIONS_HEADING,
  DECISIONS_LEAD,
  decisionLinks,
  liveAreaLinks,
  NOTHING_PUBLISHED,
} from './index-lists.ts'
import type { AreaLink } from './index-lists.ts'
import {
  READING_PATHS_HEADING,
  READING_PATHS_LEAD,
  readingPaths,
} from './reading-paths.ts'

/** A place as a list of areas writes it: its name, its address, what it holds counted and its sentence. */
type PlaceItem = Pick<AreaLink, 'label' | 'address' | 'description'> & {
  /** "2 entries", or "8 systems" for Systems. */
  readonly count: string
}

/**
 * Writes a list of places as Markdown items, each linked, with what it holds counted and its sentence: what the page's
 * rows and tiles show.
 *
 * {@link liveContentsList} and {@link atlasAreasList} call it, so that the two copies write an area the same way.
 *
 * @param places - The live areas, and on the Atlas Systems after them.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns One Markdown list item for each place.
 *
 * @example
 * ```ts
 * areaItems(atlasTiles(catalog))
 * // => '- [Components](/atlas/components), 2 entries: The parts an interface is built from, ...'
 * ```
 */
function areaItems(places: readonly PlaceItem[], siteUrl?: string): string {
  return places
    .map(
      (place) =>
        `- ${markdownLink(place.label, absoluteAddress(place.address, siteUrl))}, ${place.count}: ${place.description}`,
    )
    .join('\n')
}

/**
 * Writes the home page's list of areas as Markdown, as the page shows it: the one paragraph that leads into it
 * ({@link areaListLead}: the words that send the reader to an area, then the directions about an entry page), then each
 * live area linked, with its number of entries and its sentence; or the empty state alone.
 *
 * {@link homePageMarkdown} calls it for the home page's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The words and a Markdown list, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * liveContentsList(catalog)
 * // => 'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.\n\n- [Components](/atlas/components), 2 entries: The parts an interface is built from, ...'
 * ```
 */
export function liveContentsList(catalog: Catalog, siteUrl?: string): string {
  const links = liveAreaLinks(catalog)
  const lead = areaListLead(catalog)
  // The production site with nothing published shows that, links nowhere and sends the reader nowhere
  if (lead === null) {
    return NOTHING_PUBLISHED
  }
  const places = links.map((link) => ({ ...link, count: link.entryCount }))
  return `${lead}\n\n${areaItems(places, siteUrl)}`
}

/**
 * Writes the decisions' rows as Markdown under their heading, as the home page and the Atlas index show them: the
 * heading, the words that lead into the rows, and each decision linked with its sentence and its facts.
 *
 * {@link homePageMarkdown} and {@link atlasAreasList} call it.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown section; an empty string while no decision is published, as the page shows no section.
 *
 * @example
 * ```ts
 * decisionLinksList(catalog)
 * // => '## Decisions\n\nNot sure which variant to use? ...\n\n- [A drawer over the page or beside it?](/decisions/drawer-over-or-beside): ...'
 * ```
 */
export function decisionLinksList(catalog: Catalog, siteUrl?: string): string {
  const links = decisionLinks(catalog)
  // No decision, no section: the page shows none either
  if (links.length === 0) {
    return ''
  }
  const items = links
    .map(
      (link) =>
        `- ${markdownLink(link.title, absoluteAddress(link.address, siteUrl))}: ${link.description} (${link.facts})`,
    )
    .join('\n')
  return `## ${DECISIONS_HEADING}\n\n${DECISIONS_LEAD}\n\n${items}`
}

/**
 * Writes the Atlas index's reading paths as Markdown under their heading, as the page shows them: the words that lead into
 * them, then each path's job as a heading over its entries in order, as a numbered list of links.
 *
 * {@link atlasAreasList} calls it; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown section; an empty string while no path stands, as the page shows no section.
 *
 * @example
 * ```ts
 * readingPathsList(catalog)
 * // => '## Reading paths\n\nEach path is one job ...\n\n### Build a form\n\n1. [Form](/atlas/components/form)\n2. ...'
 * ```
 */
function readingPathsList(catalog: Catalog, siteUrl?: string): string {
  const paths = readingPaths(catalog)
  // No path, no section: the page shows none either
  if (paths.length === 0) {
    return ''
  }
  const blocks = paths.map((path) => {
    const steps = path.steps
      .map(
        (step) =>
          `${String(step.number)}. ${markdownLink(step.title, absoluteAddress(step.address, siteUrl))}`,
      )
      .join('\n')
    return `### ${path.job}\n\n${steps}`
  })
  return [`## ${READING_PATHS_HEADING}`, READING_PATHS_LEAD, ...blocks].join(
    '\n\n',
  )
}

/**
 * Writes the Atlas index as Markdown, as the page shows it: the lead, the counts, the link to every entry by name, each
 * live area linked with its number of entries and its sentence, then Systems with its number of systems, the reading
 * paths and the decisions; or the empty state.
 *
 * {@link atlasAreasMarkdown} calls it for the Atlas index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The page's Markdown, or "Nothing is published yet." while no area is live.
 *
 * @example
 * ```ts
 * atlasAreasList(catalog).includes('[Browse all entries](/atlas/a-z)') // => true
 * ```
 */
export function atlasAreasList(catalog: Catalog, siteUrl?: string): string {
  const tiles = atlasTiles(catalog)
  // Without a tile the copy says what the page says: nothing is published yet
  if (tiles.length === 0) {
    return NOTHING_PUBLISHED
  }
  const { counts, mainAction } = atlasOpening(catalog)
  return [
    ATLAS_LEAD,
    // The counts and the link to every entry by name stand while there is something behind them
    ...(counts === null ? [] : [counts]),
    ...(mainAction === null
      ? []
      : [
          markdownLink(
            mainAction.label,
            absoluteAddress(mainAction.address, siteUrl),
          ),
        ]),
    areaItems(tiles, siteUrl),
    readingPathsList(catalog, siteUrl),
    decisionLinksList(catalog, siteUrl),
  ]
    .filter((block) => block !== '')
    .join('\n\n')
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
 * Blume's serializer for `<AtlasAreas />`, the Atlas index's body: its Markdown, so that the page's `.md` copy holds no
 * component tag.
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

/**
 * Writes the Decisions index as Markdown, newest first: the lead, then each decision linked with its day, its facts,
 * its sentence and its question; or the empty state while no decision is published.
 *
 * {@link decisionsIndexMarkdown} calls it for the Decisions index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Decisions index as Markdown, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * decisionsIndexList(catalog).includes('Question:') // => true
 * ```
 */
export function decisionsIndexList(catalog: Catalog, siteUrl?: string): string {
  const decisions = decisionsNewestFirst(catalog)
  // Without a published decision the copy says what the page says
  if (decisions.length === 0) {
    return NOTHING_PUBLISHED
  }
  const items = decisions
    .map((decision) => {
      const facts = `${countWords(decision.variants.length, 'variant', 'variants')} · ${countWords(decision.checks.length, 'check', 'checks')}`
      return `- ${markdownLink(decision.title, absoluteAddress(decision.address, siteUrl))} (${decision.date}, ${facts}): ${decision.description} Question: ${decision.question}`
    })
    .join('\n')
  return `${DECISIONS_INDEX_LEAD}\n\n${items}`
}

/**
 * Blume's serializer for `<DecisionsIndex />`: the Decisions index as Markdown, so that `/decisions.md` and `llms.txt`
 * carry every decision with its day and question and no component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`.
 *
 * @returns The Decisions index as Markdown (see {@link decisionsIndexList}).
 *
 * @example
 * ```ts
 * decisionsIndexMarkdown().includes('/decisions/') // => true
 * ```
 */
export function decisionsIndexMarkdown(): string {
  return decisionsIndexList(loadCatalog(), siteUrlFrom(process.env))
}

/**
 * Writes the A to Z index as Markdown, grouped by letter: the lead, then each letter heading and every entry and
 * other-name pointer under it; or the empty state while no entry is published.
 *
 * {@link aToZMarkdown} calls it for the A to Z index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The A to Z index as Markdown, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * aToZList(catalog).includes('## D\n\n- [Drawer]') // => true
 * ```
 */
export function aToZList(catalog: Catalog, siteUrl?: string): string {
  const view = aToZView(catalog)
  // Without a published entry the copy says what the page says
  if (view.groups.length === 0) {
    return NOTHING_PUBLISHED
  }
  const sections = view.groups.map((group) => {
    const rows = group.rows
      .map((row) => {
        const address = absoluteAddress(row.address, siteUrl)
        return row.kind === 'pointer'
          ? `- ${row.name} -> ${markdownLink(row.note, address)}`
          : `- ${markdownLink(row.name, address)} (${row.note})`
      })
      .join('\n')
    return `## ${group.letter}\n\n${rows}`
  })
  return [view.lead, ...sections].join('\n\n')
}

/**
 * Blume's serializer for `<AToZ />`: the A to Z index as Markdown, so that `/atlas/a-z.md` and `llms.txt` carry every
 * name by letter and no component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`.
 *
 * @returns The A to Z index as Markdown (see {@link aToZList}).
 *
 * @example
 * ```ts
 * aToZMarkdown().includes('## D') // => true
 * ```
 */
export function aToZMarkdown(): string {
  return aToZList(loadCatalog(), siteUrlFrom(process.env))
}
