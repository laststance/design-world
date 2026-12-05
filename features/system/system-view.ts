import { absoluteAddress, systemAtAddress } from '../../lib/catalog.ts'
import type { Catalog, System } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'
import type { InventoryRow } from '../../lib/inventory.ts'
import type { SourceSection } from '../entry/entry-view.ts'
import { reportProblemAddress } from '../entry/report-problem.ts'

import { atlasNamesOf } from './system-atlas.ts'
import type { AtlasName } from './system-atlas.ts'

/** How many of a system's official pages the opening links as pills; the Read section lists them all. */
const OPENING_LINK_COUNT = 3

/** One official page the opening links: the source's title and where it leads. */
interface OpeningLink {
  readonly label: string
  readonly url: string
}

/** One pill of the floating navigation: the section's word and the heading it leads to. */
interface SectionLink {
  readonly label: string
  readonly href: `#${string}`
}

/** One principle or token family as a card shows it. */
interface NamedIdeaCard {
  readonly name: string
  readonly says: string
}

/** Everything a system page shows, worked out before it renders. */
interface SystemPageView {
  readonly system: System
  /** What kind of page this is and who publishes the system: "System · Google". */
  readonly kicker: string
  /** How much the page holds, in words ("3 principles"), under the opening. */
  readonly facts: readonly string[]
  /** The first official pages, as pills under the opening. */
  readonly openingLinks: readonly OpeningLink[]
  /** The pills of the floating navigation, in the order of the page's sections. */
  readonly sectionLinks: readonly SectionLink[]
  readonly principles: readonly NamedIdeaCard[]
  readonly tokens: readonly NamedIdeaCard[]
  /** "3 principles". */
  readonly principleCount: string
  /** "4 token families". */
  readonly tokenCount: string
  /** The Atlas entries the system has a name for; none leaves the section out. */
  readonly atlasNames: readonly AtlasName[]
  /** "5 entries". */
  readonly atlasCount: string
  /** The official pages, as the Read section. */
  readonly sourceSection: SourceSection
  /** Where "Report a problem" leads: a new issue with this page's address filled in. */
  readonly reportProblemAddress: string
}

/**
 * Works out what a system page shows: the opening, the facts, the floating navigation, the principles and tokens, the
 * Atlas entries the system has a name for, and the sources.
 *
 * `SystemPage.astro` calls it with the page's own address while the page renders.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory, which hold a system's own names for the parts of an interface.
 * @param pageAddress - The address of the page the tag is on.
 * @param siteUrl - The site's base address, or `null` while it has none; the issue then names the page's path.
 * @returns The page's view.
 * @throws When the page is no system's: the tag belongs in a system's file only.
 *
 * @example
 * ```ts
 * systemPageView(loadCatalog(), readInventory().rows, '/systems/primer', null).kicker // => 'System · GitHub'
 * ```
 */
export function systemPageView(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  pageAddress: string,
  siteUrl: string | null,
): SystemPageView {
  const system = systemAtAddress(catalog, pageAddress)
  // The tag belongs on a system's page only
  if (!system) {
    throw new Error(
      `<SystemPage> is on ${pageAddress}, which is no system’s page. It belongs in the files under content/systems/ with type: system.`,
    )
  }
  const atlasNames = atlasNamesOf(catalog, rows, system)
  const principleCount = countWords(
    system.principles.length,
    'principle',
    'principles',
  )
  const tokenCount = countWords(
    system.tokens.length,
    'token family',
    'token families',
  )
  const sourceCount = countWords(system.read.length, 'source', 'sources')
  const atlasCount = countWords(atlasNames.length, 'entry', 'entries')
  // The Atlas section stands only where the system has a name for an entry
  const atlasLink: SectionLink[] =
    atlasNames.length > 0 ? [{ label: 'Atlas', href: '#atlas' }] : []
  return {
    system,
    kicker: `System · ${system.maker}`,
    facts: [
      principleCount,
      tokenCount,
      ...(atlasNames.length > 0 ? [`${atlasCount} in the Atlas`] : []),
      sourceCount,
    ],
    openingLinks: system.read
      .slice(0, OPENING_LINK_COUNT)
      .map(({ title, url }) => ({ label: title, url })),
    sectionLinks: [
      { label: 'Overview', href: '#overview' },
      { label: 'Principles', href: '#principles' },
      { label: 'Tokens', href: '#tokens' },
      ...atlasLink,
      { label: 'Read', href: '#read' },
    ],
    principles: system.principles,
    tokens: system.tokens,
    principleCount,
    tokenCount,
    atlasNames,
    atlasCount,
    sourceSection: {
      heading: 'Read',
      id: 'read',
      count: sourceCount,
      rows: system.read,
    },
    reportProblemAddress: reportProblemAddress({
      title: system.title,
      address: absoluteAddress(system.address, siteUrl),
    }),
  }
}
