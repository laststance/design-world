import {
  absoluteAddress,
  entryAtAddress,
  entryOnVariantAddress,
  nearEntries,
  shownVariantsOf,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, NearEntry } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import { linkState } from '../../lib/link-state.ts'
import type { LinkState } from '../../lib/link-state.ts'
import type { Source } from '../../lib/schemas.ts'
import {
  pageTitleStyles,
  sharedTitleName,
} from '../../lib/shared-transitions.ts'

import { reportProblemAddress } from './report-problem.ts'
import {
  firstScreenStyles,
  firstScreenView,
} from './stage/first-screen-view.ts'
import type { FirstScreenView } from './stage/first-screen-view.ts'

/** A source as a row of Read or See shows it: the source and where it stands with the owner. */
interface SourceRow extends Source {
  readonly state: LinkState
}

/** Read or See: its heading, the id its heading anchors, the count beside it, and its rows. */
export interface SourceSection {
  readonly heading: 'Read' | 'See'
  readonly id: 'read' | 'see'
  /** "3 sources" or "2 places". */
  readonly count: string
  readonly rows: readonly SourceRow[]
}

/** A variant as a row of the Variants section shows it. */
export interface VariantRow {
  readonly id: string
  readonly title: string
  /** The entry's page on this variant (`?variant=<id>`), which the row's title links. */
  readonly address: string
  readonly credit: string
  readonly keptBecause: string
  readonly prompt: string
  /** What completes the name of the row's "Copy" for assistive technology: "the Prompt for Push". */
  readonly copyNameDetail: string
  /** What the row's "Copy" announces once the Prompt is on the clipboard. */
  readonly copiedAnnouncement: string
}

/** Everything an entry page shows, worked out before the template renders it. */
interface EntryPageView {
  readonly entry: Entry
  /** The other names, as plain text joined by commas; empty when the entry has none. */
  readonly otherNames: string
  readonly nearEntries: readonly NearEntry[]
  /** The first screen: the stage and the Prompt panel. */
  readonly firstScreen: FirstScreenView
  /** The rules that show the variant the address names on the first screen; empty without variants. */
  readonly firstScreenStyles: string
  /** The rule that names the page's title, which the entry's row on its area's index shares. */
  readonly sharedTitleStyles: string
  /** The rows of the Variants section, in the entry's order; empty when the build shows no variant. */
  readonly variantRows: readonly VariantRow[]
  /** "3 variants". */
  readonly variantCount: string
  /** Read and See, each left out when it has no source. */
  readonly sourceSections: readonly SourceSection[]
  /** "4 checks". */
  readonly checkCount: string
  /** The address of a new GitHub issue about this page. */
  readonly reportProblemAddress: string
}

/**
 * Works out what an entry page shows, so that the page's template only lays it out.
 *
 * {@link EntryPage} calls it while the page renders, with its own address, the moment of the build and the site's
 * base address; tests call it with a catalog of plain objects.
 *
 * @param catalog - The catalog.
 * @param pageAddress - The address of the page being rendered.
 * @param today - The moment of the build, for the state of each source.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The page's view.
 * @throws When no entry's page is at `pageAddress`: `<EntryPage />` was put on a page that is no entry.
 *
 * @example
 * ```ts
 * entryPageView(catalog, '/atlas/components/drawer', new Date(), null).otherNames
 * // => 'side panel, slide-over, side sheet'
 * ```
 */
export function entryPageView(
  catalog: Catalog,
  pageAddress: string,
  today: Date,
  siteUrl: string | null,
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
      rows: entry.read.map((source) => ({
        ...source,
        state: linkState(source, today),
      })),
    },
    {
      heading: 'See',
      id: 'see',
      count: countWords(entry.see.length, 'place', 'places'),
      rows: entry.see.map((source) => ({
        ...source,
        state: linkState(source, today),
      })),
    },
  ]
  // A section with no source is left out, heading and all
  const sourceSections = allSourceSections.filter(
    (section) => section.rows.length > 0,
  )
  return {
    entry,
    otherNames: entry.otherNames.join(', '),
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
      prompt: variant.prompt,
      copyNameDetail: `the Prompt for ${variant.title}`,
      copiedAnnouncement: `Copied the Prompt for ${variant.title}.`,
    })),
    variantCount: countWords(variants.length, 'variant', 'variants'),
    sourceSections,
    checkCount: countWords(entry.checks.length, 'check', 'checks'),
    reportProblemAddress: reportProblemAddress({
      title: entry.title,
      address: absoluteAddress(entry.address, siteUrl),
    }),
  }
}
