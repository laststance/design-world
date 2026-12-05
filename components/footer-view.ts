import { isLive } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import {
  browseSections,
  footerLinks,
  REPOSITORY_URL,
  SECTIONS,
} from '../lib/site.ts'
import type { Section } from '../lib/site.ts'

/** A link of the footer: the words it reads and the address it leads to. */
interface FooterLink {
  readonly label: string
  /** A root-relative address of the site, or the address of the project's repository. */
  readonly href: string
}

/** One column of the footer: a quiet heading over a list of links. */
interface FooterColumn {
  readonly heading: 'Browse' | 'About' | 'Project'
  readonly links: readonly FooterLink[]
}

/** The links of the project's column: the repository and the place readers report a problem, both on GitHub. */
const PROJECT_LINKS: readonly FooterLink[] = [
  { label: 'GitHub', href: REPOSITORY_URL },
  { label: 'Issues', href: `${REPOSITORY_URL}/issues` },
]

/**
 * Lists the columns of the footer on every page: Browse (the sections that are live, without About), About (the live
 * pages of the About section, Principles first, then the licence) and Project (the repository and its issues). Every
 * address stands once: About's own page is the About column's first link ({@link browseSections}). A column with no link is left out
 * whole, heading and all, so that no heading stands over nothing.
 *
 * {@link SiteFooter} calls it while a page renders, with the build's catalog. The footer is one more list of links, so
 * it asks {@link isLive} as the top bar does ({@link liveSectionLinks}) and links no section with nothing published.
 *
 * @param catalog - The catalog.
 * @param sections - The sections Browse chooses from; {@link SECTIONS} unless the caller passes its own list.
 * @returns The columns in the order they stand, each with at least one link.
 *
 * @example
 * ```ts
 * footerColumns(catalog).map((column) => column.heading) // => ['Browse', 'About', 'Project']
 * footerColumns(catalogWithoutEntries)[0] // => { heading: 'About', links: [{ label: 'Principles', href: '/about' }, …] }
 * ```
 */
export function footerColumns(
  catalog: Catalog,
  sections: readonly Section[] = SECTIONS,
): FooterColumn[] {
  const isPageLive = (address: string): boolean => isLive(catalog, address)
  const columns: FooterColumn[] = [
    {
      heading: 'Browse',
      links: browseSections(isPageLive, sections).map((section) => ({
        label: section.label,
        href: section.path,
      })),
    },
    { heading: 'About', links: footerLinks(isPageLive) },
    { heading: 'Project', links: PROJECT_LINKS },
  ]
  // A column with nothing to link is left out with its heading
  return columns.filter((column) => column.links.length > 0)
}
