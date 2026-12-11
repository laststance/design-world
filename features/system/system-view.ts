import {
  absoluteAddress,
  entryById,
  systemAtAddress,
} from '../../lib/catalog.ts'
import type { Catalog, System } from '../../lib/catalog.ts'
import { codeSpansOf } from '../../lib/code-spans.ts'
import { countWords } from '../../lib/count-words.ts'
import type { InventoryRow } from '../../lib/inventory.ts'
import type { Source } from '../../lib/schemas.ts'
import type { SourceSection } from '../entry/entry-view.ts'
import { reportProblemAddress } from '../entry/report-problem.ts'
import { variantTile } from '../variants-index/variants-index-view.ts'
import type { VariantTile } from '../variants-index/variants-index-view.ts'

import {
  atlasNamesOf,
  calledByLine,
  namesWithNoEntryOf,
  noEntryLine,
} from './system-atlas.ts'
import { SYSTEM_LIBRARIES } from './system-libraries.ts'

/** How many of a system's official pages the opening links as pills; the Read section lists them all. */
const OPENING_LINK_COUNT = 3

/** One row of a system's Atlas list: the entry, which the row links, and what the system calls it. */
interface AtlasRow {
  readonly entryTitle: string
  readonly address: `/${string}`
  /** 'Primer calls it "Label".' */
  readonly line: string
}

/** One name of a system with no entry in the Atlas: the name, plain, and what the system's page shows. */
interface NoEntryRow {
  readonly name: string
  /** What the page shows, and that the Atlas has no entry for it. */
  readonly line: string
}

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

/** The heading over a library's theming in its section: how a theme reaches the components and what it holds. */
export const LIBRARY_THEMING_HEADING = 'Theming and tokens'

/** The heading over the screens the site rebuilt from a library's examples. */
export const LIBRARY_SCREENS_HEADING = "Screens rebuilt on this site's stack"

/** One of a library's own pages as a row of {@link LinkRows}: its title linked, its kind and what to look for in it. */
interface LibraryPageRow {
  readonly title: string
  readonly address: string
  /** The kind of page: "Documentation". */
  readonly note: string
  readonly details: readonly [
    { readonly label: 'Look for'; readonly text: string },
  ]
  /** No page of the site takes its title from the row. */
  readonly titleStyle: ''
}

/** A library's section of a system page, as it is drawn: the library's words, its screens and its own pages. */
interface LibrarySection {
  /** The library's name, the section's heading: "MUI". */
  readonly name: string
  /** The heading's id, which the section's pill leads to. */
  readonly id: string
  /** "4 screens", the count beside the heading. */
  readonly count: string
  /** The heading over what the library is, which names it ("What MUI is"), so that it is no second "What it is". */
  readonly whatItIsHeading: string
  readonly whatItIs: string
  readonly theming: string
  readonly ideas: readonly NamedIdeaCard[]
  /**
   * Character length of the longest unbroken name of an idea, or name in code of its sentence, which keeps its cards wide
   * enough at 768px.
   */
  readonly longestIdeaWord: number
  readonly screensLead: string
  /** The rebuilt screens as tiles, each a link to its entry on that variant; a screen not published is left out. */
  readonly screens: readonly VariantTile[]
  /** The library's own pages: the system's `read` rows of its publisher. */
  readonly pages: readonly Source[]
  /** The heading over the library's pages: "MUI's own pages". */
  readonly pagesHeading: string
  /** The same pages as rows. */
  readonly pageRows: readonly LibraryPageRow[]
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
  /** The library that builds the system in code, introduced in a section of its own; `null` for a system with none. */
  readonly library: LibrarySection | null
  /** The Atlas entries the system has a name for; none leaves the section out. */
  readonly atlasNames: readonly AtlasRow[]
  /** The names the system's pages give things the Atlas has no entry for, shown without a link; none leaves them out. */
  readonly namesWithNoEntry: readonly NoEntryRow[]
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
 * Finds the character length of the longest whitespace-delimited word across a list of token cards, and of the longest
 * name in code of their sentences, which the card sets as one unit (`theme.breakpoints.up("md")`: at 768px three
 * columns broke it inside itself, #812).
 *
 * @param tokens - The system's token cards.
 * @returns Length of the longest unbroken token word or name in code; `0` when the list is empty.
 */
function longestTokenWordOf(tokens: readonly NamedIdeaCard[]): number {
  return tokens.reduce((longest, token) => {
    const widest = token.name
      .split(/\s+/u)
      .reduce((max, word) => Math.max(max, word.length), 0)
    const widestCode = codeSpansOf(token.says)
      .filter((span) => span.isCode)
      .reduce((max, span) => Math.max(max, span.text.length), 0)
    return Math.max(longest, widest, widestCode)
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
 * Works out a system's library section from {@link SYSTEM_LIBRARIES}: the library's words, its rebuilt screens as tiles
 * (a screen whose variant is not published, or has no still, left out) and its own pages, the system's `read` rows of the
 * library's publisher (#486).
 *
 * {@link systemPageView} calls it for every system page, and {@link systemMarkdown} for the page's Markdown copy.
 *
 * @param catalog - The catalog.
 * @param system - The system.
 * @returns The section; `null` for a system that has no library.
 *
 * @example
 * ```ts
 * librarySectionOf(catalog, materialDesign)?.screens.map((tile) => tile.id)
 * // => ['dashboard-grid--admin-page', 'landing-page--phone', 'checkout-page--saved-payments', 'feed-layout--social-timeline']
 * ```
 */
export function librarySectionOf(
  catalog: Catalog,
  system: System,
): LibrarySection | null {
  const library = SYSTEM_LIBRARIES[system.id]
  // Most systems have no library of their own on the site
  if (library === undefined) {
    return null
  }
  const screens = library.screenVariantIds.flatMap((variantId) => {
    const variant = catalog.variants.find(
      (candidate) => candidate.id === variantId,
    )
    const entry =
      variant === undefined ? undefined : entryById(catalog, variant.entry)
    // A screen that is not published, or has no still, is no tile
    return entry === undefined || variant === undefined || !variant.hasStill
      ? []
      : [variantTile(entry, variant, 'lazy')]
  })
  const pages = system.read.filter(
    (source) => source.publisher === library.publisher,
  )
  return {
    name: library.name,
    id: library.id,
    count: countWords(screens.length, 'screen', 'screens'),
    whatItIsHeading: `What ${library.name} is`,
    whatItIs: library.whatItIs,
    theming: library.theming,
    ideas: library.ideas,
    longestIdeaWord: longestTokenWordOf(library.ideas),
    screensLead: library.screensLead,
    screens,
    pages,
    pagesHeading: `${library.name}'s own pages`,
    pageRows: pages.map((page) => ({
      title: page.title,
      address: page.url,
      note: page.kind,
      details: [{ label: 'Look for', text: page.lookFor }],
      titleStyle: '',
    })),
  }
}

/**
 * Works out what a system page shows: the opening, the facts, the floating navigation, the principles and tokens, the
 * library that builds the system in code where it has one, the Atlas entries the system has a name for, and the sources.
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
  const atlasNames = atlasNamesOf(catalog, rows, system).map(
    ({ entryTitle, address, calledBy }) => ({
      entryTitle,
      address,
      line: calledByLine(system.title, calledBy),
    }),
  )
  const namesWithNoEntry = namesWithNoEntryOf(catalog, rows, system).map(
    ({ name, shows }) => ({ name, line: noEntryLine(shows) }),
  )
  const library = librarySectionOf(catalog, system)
  // The library's own pages stand in its section; the Read section keeps the rest
  const readRows =
    library === null
      ? system.read
      : system.read.filter((source) => !library.pages.includes(source))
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
  const readCount = countWords(readRows.length, 'source', 'sources')
  const atlasCount = countWords(atlasNames.length, 'entry', 'entries')
  // The Atlas section stands only where the system has a name for an entry
  const atlasLink: SectionLink[] =
    atlasNames.length > 0 ? [{ label: 'Atlas', href: '#atlas' }] : []
  // The library's section stands only on the page of a system that has one
  const libraryLink: SectionLink[] =
    library === null ? [] : [{ label: library.name, href: `#${library.id}` }]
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
      ...libraryLink,
      ...atlasLink,
      { label: 'Read', href: '#read' },
    ],
    principles: system.principles,
    tokens: system.tokens,
    longestTokenWord: longestTokenWordOf(system.tokens),
    principleCount,
    tokenCount,
    library,
    atlasNames,
    namesWithNoEntry,
    atlasCount,
    sourceSection: {
      heading: 'Read',
      id: 'read',
      count: readCount,
      rows: readRows,
    },
    reportProblemAddress: reportProblemAddress({
      title: system.title,
      address: absoluteAddress(system.address, siteUrl),
    }),
  }
}
