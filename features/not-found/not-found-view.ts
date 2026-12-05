import { isLive } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { liveSections, SEARCH_PROMPT, SECTIONS } from '../../lib/site.ts'
import type { Section } from '../../lib/site.ts'

/** The small word over the headline: what the page answers with. */
const NOT_FOUND_EYEBROW = '404'

/**
 * What the page says under its headline: why the address may fail, and the first way on, which the field under it
 * offers.
 */
const NOT_FOUND_LEAD =
  'The address may have changed when a page was renamed or moved. Search for what you were looking for.'

/**
 * The words above the row of sections. They name the step the row leads to (a pill opens a section, not yet a page),
 * and stand only above a row that holds a pill.
 */
const START_FROM_A_SECTION = 'Start from a section.'

/** A section as the page links it: one pill. */
interface SectionPill {
  readonly label: string
  readonly href: string
}

/** Everything the "Page not found" page says and links, apart from its headline, which Blume words. */
interface NotFoundView {
  readonly eyebrow: string
  readonly lead: string
  /** What the search field says before the reader presses it. */
  readonly searchWords: string
  /** The words above the pills; `null` when there is no pill, and then no words stand there. */
  readonly sectionsLead: string | null
  /** The live sections, in the top bar's order. */
  readonly sections: readonly SectionPill[]
}

/**
 * Works out what the "Page not found" page shows: its words, and one pill for each section that has something
 * published, so that the page links to no empty section and invites the reader into no row that is not there.
 *
 * `NotFound.astro` calls it while the page renders, with the build's catalog. It asks {@link isLive} through
 * {@link liveSections}, as the top bar does.
 *
 * @param catalog - The catalog.
 * @param sectionsToLink - The sections the pills are chosen from; {@link SECTIONS} unless the caller passes its own.
 * @returns The page's words and its pills; no pill and no words above them while no section is live.
 *
 * @example
 * ```ts
 * notFoundView(catalog).sections // => [{ label: 'Atlas', href: '/atlas' }, { label: 'About', href: '/about' }]
 * notFoundView(catalog).sectionsLead // => 'Start from a section.'
 * ```
 */
export function notFoundView(
  catalog: Catalog,
  sectionsToLink: readonly Section[] = SECTIONS,
): NotFoundView {
  const sections = liveSections(
    (address) => isLive(catalog, address),
    sectionsToLink,
  ).map((section) => ({ label: section.label, href: section.path }))
  return {
    eyebrow: NOT_FOUND_EYEBROW,
    lead: NOT_FOUND_LEAD,
    searchWords: SEARCH_PROMPT,
    // Words that lead into a row stand only above a row that holds something
    sectionsLead: sections.length > 0 ? START_FROM_A_SECTION : null,
    sections,
  }
}
