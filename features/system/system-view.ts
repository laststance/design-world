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

/** How many characters of three opening link labels fit comfortably on one 768px row before stacking to 64rem. */
const THREE_LINK_TABLET_MAX_CHARS = 60

/** How the opening link pills arrange across widths so no system ever wraps three pills into two and one. */
type OpeningLinksLayout = 'pair' | 'stack-md' | 'stack-lg'

/** Everything a system page shows, worked out before it renders. */
interface SystemPageView {
  readonly system: System
  /** What kind of page this is and who publishes the system: "System · Google". */
  readonly kicker: string
  /** How much the page holds, in words ("3 principles"), under the opening. */
  readonly facts: readonly string[]
  /** The first official pages, as pills under the opening. */
  readonly openingLinks: readonly OpeningLink[]
  /** When the opening link pills switch from one-per-row to a horizontal row (`pair`, `stack-md`, `stack-lg`). */
  readonly openingLinksLayout: OpeningLinksLayout
  /** The pills of the floating navigation, in the order of the page's sections. */
  readonly sectionLinks: readonly SectionLink[]
  readonly principles: readonly NamedIdeaCard[]
  readonly tokens: readonly NamedIdeaCard[]
  /** Character length of the longest unbroken token name, used to keep token cards wide enough at 768px. */
  readonly longestTokenWord: number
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
 * Cuts a token name at camelCase word boundaries and after code delimiters (`.`, `-`, `_`, `/`, `(`, `:`), so a long
 * identifier breaks cleanly between parts instead of inside a word when a narrow screen forces a wrap.
 *
 * `SystemPage.astro` places a `<wbr>` after each part inside a token card's `<code>` heading.
 *
 * @param name - The token family's name as the system file writes it.
 * @returns The parts in order; joining them gives back `name` unchanged.
 *
 * @example
 * ```ts
 * tokenNameParts('DLSNumericStepperStyle') // => ['DLS', 'Numeric', 'Stepper', 'Style']
 * tokenNameParts('md.ref.*') // => ['md.', 'ref.', '*']
 * ```
 */
export function tokenNameParts(name: string): string[] {
  return name
    .split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[.\-_/(:])/u)
    .filter((part) => part.length > 0)
}

/**
 * Finds the character length of the longest whitespace-delimited word across a list of token cards.
 *
 * @param tokens - The system's token cards.
 * @returns Length of the longest unbroken token word; `0` when the list is empty.
 */
function longestTokenWordOf(tokens: readonly NamedIdeaCard[]): number {
  return tokens.reduce((longest, token) => {
    const widest = token.name
      .split(/\s+/u)
      .reduce((max, word) => Math.max(max, word.length), 0)
    return Math.max(longest, widest)
  }, 0)
}

/**
 * Chooses when a system's opening link pills stand in one row versus stacked one per row, so three pills never wrap
 * into two and one on phones or tablets.
 *
 * @param links - The opening links shown under the facts.
 * @returns `pair` for two links, `stack-lg` when three long links need 64rem, or `stack-md` for three normal links.
 */
function openingLinksLayoutOf(
  links: readonly OpeningLink[],
): OpeningLinksLayout {
  // Two pills never wrap into two and one; stack them only on narrow phones
  if (links.length <= 2) {
    return 'pair'
  }
  const totalChars = links.reduce((sum, link) => sum + link.label.length, 0)
  return totalChars > THREE_LINK_TABLET_MAX_CHARS ? 'stack-lg' : 'stack-md'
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
      `<SystemPage> is on ${pageAddress}, which is no system's page. It belongs in the files under content/systems/ with type: system.`,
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
  const openingLinks = system.read
    .slice(0, OPENING_LINK_COUNT)
    .map(({ title, url }) => ({ label: title, url }))
  return {
    system,
    kicker: `System · ${system.maker}`,
    facts: [
      principleCount,
      tokenCount,
      ...(atlasNames.length > 0 ? [`${atlasCount} in the Atlas`] : []),
      sourceCount,
    ],
    openingLinks,
    openingLinksLayout: openingLinksLayoutOf(openingLinks),
    sectionLinks: [
      { label: 'Overview', href: '#overview' },
      { label: 'Principles', href: '#principles' },
      { label: 'Tokens', href: '#tokens' },
      ...atlasLink,
      { label: 'Read', href: '#read' },
    ],
    principles: system.principles,
    tokens: system.tokens,
    longestTokenWord: longestTokenWordOf(system.tokens),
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
