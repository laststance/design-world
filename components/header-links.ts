import { isLive } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { liveSections } from '../lib/site.ts'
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
    isCurrent:
      currentRoute === section.path ||
      currentRoute.startsWith(`${section.path}/`),
  }))
}

/**
 * Lists the links of the top bar and the menu for one page: the sections that are live in this build, with the one
 * the page is in marked. A section with nothing published is not linked, since {@link isLive} is the one that says
 * which sections are live.
 *
 * {@link SiteHeader} and {@link MobileNav} call it while a page renders, with the build's catalog and the page's
 * route.
 *
 * @param catalog - The catalog of this build.
 * @param currentRoute - The route of the page being rendered.
 * @returns One link per live section, in navigation order; none while no section is live.
 *
 * @example
 * ```ts
 * liveSectionLinks(reviewCatalog, '/atlas/components/drawer')
 * // => [{ label: 'Atlas', href: '/atlas', isCurrent: true }]
 * liveSectionLinks(productionCatalogOfDrafts, '/') // => []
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
