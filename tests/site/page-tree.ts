/**
 * The page tree: the panel that lists the pages beside a page of the site (Blume's drawer, the sidebar from 64rem
 * up). It is one list of links, the same on every page of the site but for the entries of the group the page is in: each
 * group is a disclosure that shows its entries only where it holds the page on screen, and its own page, "Overview of
 * ...", in every page (`site-rules.spec.ts` holds each page to that). So a rule that goes through every control of every
 * page goes through the tree on the first page of each part of the build's pages, and through the rest of each page on
 * every page: the tree's own links would otherwise be read again on each page, and the cost of such a rule would grow
 * with the square of the entries. The entries of the group of a part's first page are read with it, so that the groups
 * of the parts' first pages are the ones whose entries a rule has walked.
 *
 * Read by the rules that walk the controls of the pages (`site-rules.spec.ts`).
 */
export const PAGE_TREE_SELECTOR = '[data-blume-nav-drawer]'

/**
 * Says whether a rule that goes through the controls of a part of the build's pages goes through the page tree on this
 * page: on the first page of the part it does, on the other pages it leaves the tree out.
 *
 * Called by the rules for each page of a part, at each Tab stop that lies in the tree.
 *
 * @param addresses - The pages of the part, in the build's order.
 * @param address - The page that is about to be read.
 * @returns Whether the tree is read on this page.
 *
 * @example
 * ```ts
 * walksPageTree(['/atlas', '/atlas/color'], '/atlas') // => true
 * walksPageTree(['/atlas', '/atlas/color'], '/atlas/color') // => false
 * ```
 */
export function walksPageTree(
  addresses: readonly string[],
  address: string,
): boolean {
  return addresses[0] === address
}
