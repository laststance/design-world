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
 * {@link SiteHeader} and {@link MobileNav} call it while a page renders, with the live sections from
 * {@link liveSections} (lib/site.ts) and the page's route; tests pass their own.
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
