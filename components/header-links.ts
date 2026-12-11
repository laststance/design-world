import { balancedColumnCount } from '../lib/balanced-rows.ts'
import { isLive } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { isRouteInSection, liveSections } from '../lib/site.ts'
import type { Section } from '../lib/site.ts'

/** A section as the header and the menu link to it. */
export interface SectionLink {
  readonly label: string
  readonly href: `/${string}`
  /** Whether the page being shown is in this section: the link is marked "you are here". */
  readonly isCurrent: boolean
}

/**
 * Turns the live sections into the links of the header and the menu, marking the section the page is in.
 *
 * {@link liveSectionLinks} calls it with the sections the catalog reports live; tests pass their own.
 *
 * @param sections - The live sections, in navigation order.
 * @param currentRoute - The route of the page being rendered.
 * @returns One link per section; the one whose page or pages contain the route is current.
 *
 * @example
 * ```ts
 * headerSectionLinks([{ label: 'Atlas', path: '/atlas' }], '/atlas/components/drawer')
 * // => [{ label: 'Atlas', href: '/atlas', isCurrent: true }]
 * ```
 */
export function headerSectionLinks(
  sections: readonly Section[],
  currentRoute: string,
): SectionLink[] {
  return sections.map((section) => ({
    label: section.label,
    href: section.path,
    isCurrent: isRouteInSection(currentRoute, section),
  }))
}

/**
 * Lists the links of the top bar and the menu for one page: the sections that are live, with the one
 * the page is in marked. A section with nothing published is not linked, since {@link isLive} is the one that says
 * which sections are live.
 *
 * {@link SiteHeader} and {@link MobileNav} call it while a page renders, with the build's catalog and the page's
 * route.
 *
 * @param catalog - The catalog.
 * @param currentRoute - The route of the page being rendered.
 * @returns One link per live section, in navigation order; none while no section is live.
 *
 * @example
 * ```ts
 * liveSectionLinks(catalog, '/atlas/components/drawer')
 * // => [{ label: 'Atlas', href: '/atlas', isCurrent: true }]
 * liveSectionLinks(catalogWithoutEntries, '/') // => []
 * ```
 */
export function liveSectionLinks(
  catalog: Catalog,
  currentRoute: string,
): SectionLink[] {
  return headerSectionLinks(
    liveSections((path) => isLive(catalog, path)),
    currentRoute,
  )
}

/** The link the top bar's dark grey "Connect your agent" pill and the menu's row are: the page For agents. */
interface AgentLink {
  readonly label: 'Connect your agent'
  readonly href: '/agents'
}

/**
 * Gives the link to the page For agents that the top bar shows as a dark grey pill from 64rem ("GitHub" giving way to
 * it below 84rem, where the bar has no room for both, #789), and that the menu holds as a row below 64rem (design review
 * D14, #490). The page is linked only while it is live, as every link of the frame is.
 *
 * {@link SiteHeader} and {@link MobileNav} call it while a page renders, with the build's catalog.
 *
 * @param catalog - The catalog, which says whether the page For agents is live.
 * @returns The link; `null` while the page is not live.
 *
 * @example
 * ```ts
 * connectYourAgentLink(catalog) // => { label: 'Connect your agent', href: '/agents' }
 * ```
 */
export function connectYourAgentLink(catalog: Catalog): AgentLink | null {
  const link: AgentLink = { label: 'Connect your agent', href: '/agents' }
  return isLive(catalog, link.href) ? link : null
}

/**
 * Writes the inline style for the mobile menu's grid of sections from 40rem (`SectionLinks.astro`), choosing a balanced
 * column count up to four (7 sections stand 4 and 3) so no section stands alone on the last row.
 *
 * `SectionLinks.astro` calls it when rendering the `menu` variant.
 *
 * @param count - How many live sections the menu holds.
 * @param variant - Where the links stand: `menu` gets `--menu-columns`, `bar` gets none.
 * @returns The inline style string for the menu list, or `undefined` for the top bar.
 *
 * @example
 * ```ts
 * menuSectionColumnsStyle(7, 'menu') // => '--menu-columns: 4'
 * menuSectionColumnsStyle(7, 'bar') // => undefined
 * ```
 */
export function menuSectionColumnsStyle(
  count: number,
  variant: 'bar' | 'menu',
): string | undefined {
  // The top bar lays out its sections in one horizontal row and needs no grid column count
  if (variant === 'bar') {
    return undefined
  }
  return `--menu-columns: ${String(balancedColumnCount(count, 4))}`
}
