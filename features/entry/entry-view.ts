import {
  absoluteAddress,
  alsoCalled,
  entryAtAddress,
  entryOnVariantAddress,
  nearEntries,
  shownVariantsOf,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, NearEntry } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import type { InventoryRow } from '../../lib/inventory.ts'
import type { Source } from '../../lib/schemas.ts'
import {
  pageTitleStyles,
  sharedTitleName,
} from '../../lib/shared-transitions.ts'
import {
  entrySystemNamesOf,
  systemsWithNoEquivalentOf,
} from '../../lib/system-names.ts'
import type { EntrySystemName } from '../../lib/system-names.ts'

import { reportProblemAddress } from './report-problem.ts'
import {
  firstScreenStyles,
  firstScreenView,
} from './stage/first-screen-view.ts'
import type { FirstScreenView } from './stage/first-screen-view.ts'

/** Read, See or a pick's Where to look: its heading, the id its heading anchors, the count beside it, and its rows. */
export interface SourceSection {
  readonly heading: 'Read' | 'See' | 'Where to look'
  readonly id: 'read' | 'see' | 'where-to-look'
  /** "3 sources" or "2 places". */
  readonly count: string
  readonly rows: readonly Source[]
}

/** A variant as a row of the Variants section shows it. */
export interface VariantRow {
  readonly id: string
  readonly title: string
  /** The entry's page on this variant (`?variant=<id>`), which the row's title links. */
  readonly address: string
  readonly credit: string
  readonly keptBecause: string
}

/** One line of names under the first screen: its label, and the names, each shown as plain text. */
interface NameFact {
  readonly label: 'Also called' | 'Kinds'
  /** The names in the file's order, never empty. */
  readonly names: readonly string[]
}

/**
 * Gives the lines of names an entry page and its Markdown copy show under the definition: "Also called" with the other
 * names that are more than a spelling of the title ({@link alsoCalled}), then "Kinds" with the kinds or values its
 * sources name, each line left out when it has no name. A kind is no other name ("Blend mode, also called Multiply" is
 * not true, issue #558), so it stands on a line of its own.
 *
 * {@link entryPageView} and {@link entryMarkdown} call it.
 *
 * @param entry - The entry.
 * @returns The lines, "Also called" first; none for an entry with neither.
 *
 * @example
 * ```ts
 * entryNameFacts(blendMode)
 * // => [{ label: 'Also called', names: ['mix-blend-mode', 'Layer blending'] }, { label: 'Kinds', names: ['Multiply', 'Screen'] }]
 * ```
 */
export function entryNameFacts(entry: Entry): NameFact[] {
  const facts: NameFact[] = [
    { label: 'Also called', names: alsoCalled(entry) },
    { label: 'Kinds', names: entry.kinds ?? [] },
  ]
  return facts.filter((fact) => fact.names.length > 0)
}

/** Everything an entry page shows, worked out before the template renders it. */
interface EntryPageView {
  readonly entry: Entry
  /**
   * The lines of names ("Also called", "Kinds"), each name shown as plain text and never broken inside itself; empty
   * when the entry has none.
   */
  readonly nameFacts: readonly NameFact[]
  /**
   * What each design system calls the thing, each name with the system's own page for it, under "In design systems";
   * empty when no system the site introduces has a name for it (#480).
   */
  readonly systemNames: readonly EntrySystemName[]
  /**
   * The design systems read to have no equivalent of the thing, by name in the catalog's order of systems, each a row
   * under the names that says "No equivalent" (#833); empty for an entry not looked for in every system.
   */
  readonly systemsWithNoEquivalent: readonly string[]
  readonly nearEntries: readonly NearEntry[]
  /** The first screen: the stage, and with it what the entry is used for and all of its checks. */
  readonly firstScreen: FirstScreenView
  /** The rules that show the variant the address names on the first screen; empty without variants. */
  readonly firstScreenStyles: string
  /** The rule that names the page's title, which the entry's row on its area's index shares. */
  readonly sharedTitleStyles: string
  /** The rows of the Variants section, in the entry's order; empty for an entry without a variant. */
  readonly variantRows: readonly VariantRow[]
  /** "3 variants". */
  readonly variantCount: string
  /** Read and See, each left out when it has no source. */
  readonly sourceSections: readonly SourceSection[]
  /** The address of a new GitHub issue about this page. */
  readonly reportProblemAddress: string
}

/**
 * Works out what an entry page shows, so that the page's template only lays it out.
 *
 * {@link EntryPage} calls it while the page renders, with its own address and the site's base address; tests call
 * it with a catalog of plain objects.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page being rendered.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @param rows - The rows of the inventory, which hold the design systems' names for the thing.
 * @returns The page's view.
 * @throws When no entry's page is at `pageAddress`: `<EntryPage />` was put on a page that is no entry.
 *
 * @example
 * ```ts
 * entryPageView(catalog, '/atlas/components/drawer', null, readInventory().rows).nameFacts
 * // => [{ label: 'Also called', names: ['side panel', 'slide-over', 'side sheet'] }]
 * ```
 */
export function entryPageView(
  catalog: Catalog,
  pageAddress: string,
  siteUrl: string | null,
  rows: readonly InventoryRow[],
): EntryPageView {
  const entry = entryAtAddress(catalog, pageAddress)
  // EntryPage belongs on an entry's page only
  if (!entry) {
    throw new Error(
      `<EntryPage /> is on ${pageAddress}, which is no entry's page. It belongs in the files under content/atlas/<area>/ with type: term.`,
    )
  }
  const variants = shownVariantsOf(catalog, entry)
  const firstScreen = firstScreenView(entry, variants)
  const allSourceSections: SourceSection[] = [
    {
      heading: 'Read',
      id: 'read',
      count: countWords(entry.read.length, 'source', 'sources'),
      rows: entry.read,
    },
    {
      heading: 'See',
      id: 'see',
      count: countWords(entry.see.length, 'place', 'places'),
      rows: entry.see,
    },
  ]
  // A section with no source is left out, heading and all
  const sourceSections = allSourceSections.filter(
    (section) => section.rows.length > 0,
  )
  return {
    entry,
    nameFacts: entryNameFacts(entry),
    systemNames: entrySystemNamesOf(catalog, rows, entry),
    systemsWithNoEquivalent: systemsWithNoEquivalentOf(catalog, rows, entry),
    nearEntries: nearEntries(catalog, entry),
    firstScreen,
    firstScreenStyles: firstScreenStyles(firstScreen),
    sharedTitleStyles: pageTitleStyles(sharedTitleName('entry', entry.id)),
    variantRows: variants.map((variant) => ({
      id: variant.id,
      title: variant.title,
      address: entryOnVariantAddress(entry, variant.id),
      credit: variant.credit,
      keptBecause: variant.keptBecause,
    })),
    variantCount: countWords(variants.length, 'variant', 'variants'),
    sourceSections,
    reportProblemAddress: reportProblemAddress({
      title: entry.title,
      address: absoluteAddress(entry.address, siteUrl),
    }),
  }
}
