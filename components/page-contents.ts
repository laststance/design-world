/** The part of the catalog that says which pages draw their own actions: each kind of page with a layout of its own. */
interface CatalogWithLayouts {
  readonly entries: readonly { readonly address: string }[]
  readonly decisions: readonly { readonly address: string }[]
  readonly picks: readonly { readonly address: string }[]
  readonly exhibitions: readonly { readonly address: string }[]
  readonly systems: readonly { readonly address: string }[]
}

/** Where Blume draws a page's contents: a disclosure above the title below 1280 px, a rail beside the page from there. */
export type ContentsVariant = 'mobile' | 'desktop'

/**
 * Says whether the "On this page" disclosure of a window below 1280 px is left out of a page: it is when the page has
 * no heading to list, so that no disclosure opens on nothing but the page's actions and pushes the title down.
 *
 * {@link PageContents} (Blume's `layout.TableOfContents`) asks it for each page it renders, with the page's headings.
 * The rail of a wide window lists headings only when there are some, so it needs no answer.
 *
 * @param variant - Which of Blume's two contents the page is asking for.
 * @param headingCount - How many headings the page lists.
 * @returns Whether the disclosure is left out.
 *
 * @example
 * ```ts
 * dropsDisclosure('mobile', 0) // => true
 * dropsDisclosure('mobile', 3) // => false
 * ```
 */
export function dropsDisclosure(
  variant: ContentsVariant,
  headingCount: number,
): boolean {
  return variant === 'mobile' && headingCount === 0
}

/**
 * Says whether a page's actions ("Copy as Markdown") get their place at the end of the page below 1280 px: they do
 * when the page is a documentation page with no headings, since the disclosure that Blume moves them into is left out
 * for such a page ({@link dropsDisclosure}) and they would have nowhere to stand. A page with headings keeps them in
 * its disclosure. A page with a layout of its own (an entry, a decision, a pick, an exhibition, a system) draws its
 * own actions, and Blume's script would carry them to a mount at its end, so it gets none.
 *
 * {@link PageActionsMount} (Blume's `layout.PageFooter`) asks it for each page it renders.
 *
 * @param headingCount - How many headings the page lists.
 * @param route - The route of the page being rendered.
 * @param addressesWithTheirOwnLayout - The addresses of the pages that draw their own actions.
 * @returns Whether the page's end holds the mount for the actions.
 *
 * @example
 * ```ts
 * mountsActionsAtPageEnd(0, '/atlas', ['/atlas/components/drawer']) // => true
 * mountsActionsAtPageEnd(0, '/atlas/components/drawer', ['/atlas/components/drawer']) // => false
 * mountsActionsAtPageEnd(2, '/about', []) // => false
 * ```
 */
export function mountsActionsAtPageEnd(
  headingCount: number,
  route: string,
  addressesWithTheirOwnLayout: readonly string[],
): boolean {
  return headingCount === 0 && !addressesWithTheirOwnLayout.includes(route)
}

/**
 * Lists the addresses of the pages that draw their own actions: an entry, a decision, a pick, an exhibition and a
 * system each lay out their page with "Copy page" and "Report a problem" of their own, and Blume's script would carry
 * them to the mount at the page's end ({@link mountsActionsAtPageEnd}) if they had one.
 *
 * {@link PageActionsMount} calls it while a page renders, with the build's catalog.
 *
 * @param catalog - The catalog.
 * @returns The addresses of those pages.
 *
 * @example
 * ```ts
 * addressesWithTheirOwnLayout(catalog) // => ['/atlas/components/drawer', '/decisions/drawer-over-or-beside', …]
 * ```
 */
export function addressesWithTheirOwnLayout(
  catalog: CatalogWithLayouts,
): string[] {
  return [
    ...catalog.entries,
    ...catalog.decisions,
    ...catalog.picks,
    ...catalog.exhibitions,
    ...catalog.systems,
  ].map((page) => page.address)
}
