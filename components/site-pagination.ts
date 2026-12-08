import type { NavNode } from 'blume'

import { siteTree } from './site-tree.ts'
import type { LiveIndexPages } from './site-tree.ts'

/** A page the pager leads to: the words of its row in the page tree and its address. */
export interface PagerPage {
  /** The words of the page's row, which the pager shows as the page's name. */
  readonly label: string
  /** The page's address. */
  readonly route: string
}

/** The home page's route: the top bar's name leads there, so the tree has no row for it, and the pager starts there. */
const HOME_ROUTE = '/'

/**
 * Lists the pages of the page tree in the order a reader sees them down the tree: a group's own page ("Overview")
 * first, then the rows inside it, one group after another.
 *
 * It reads the tree the way Blume's own pager does (a group with an address leads its rows, a link with no page behind
 * it is left out, a page that stands twice stands once), so that the only difference from Blume's pager is the order
 * of the tree it is handed.
 *
 * @param items - The first level of a page tree.
 * @returns Every page of the tree, in reading order.
 */
function pagesDownTheTree(items: readonly NavNode[]): PagerPage[] {
  const pages: PagerPage[] = []
  const seen = new Set<string>()
  // A page stands in the list once, where it first appears
  const add = (page: PagerPage): void => {
    // A page stands in the list once, where it first appears
    if (seen.has(page.route)) {
      return
    }
    seen.add(page.route)
    pages.push(page)
  }
  const walk = (nodes: readonly NavNode[]): void => {
    // Each row of the tree, in the order the reader sees them
    for (const node of nodes) {
      // A group leads its rows with its own page, when it has one
      if (node.kind === 'group') {
        // A group leads its rows with its own page, when it has one
        if (node.route) {
          add({ label: node.label, route: node.route })
        }
        walk(node.children)
      } else if (node.pageId) {
        // A row with no page behind it (an external link) has nothing to turn to
        add({ label: node.label, route: node.route })
      }
    }
  }
  walk(items)
  return pages
}

/** The pages before and after a page; `null` at either end. */
interface Pager {
  /** The page before, or `null` at the start. */
  readonly prev: PagerPage | null
  /** The page after, or `null` at the end. */
  readonly next: PagerPage | null
}

/**
 * Finds the pages before and after a page in the order of the page tree the reader sees.
 *
 * Blume's pager walks Blume's own tree, which lists the pages that stand loose at the root (Principles, For agents, the
 * Changelog, the Licence) above every group, sorted by name, and the groups by name too: "Next" on the Licence led back
 * up to Principles, and "Previous" on the Galleries page led to the last exhibition. The page tree of the site puts the
 * groups in the order of the top bar's sections and files the About pages in a group of their own ({@link siteTree}), and
 * the pager follows that one order, so that Next is always the row under the one the reader is on. The home page, which
 * has no row in the tree, stands first.
 *
 * {@link SitePagination} (Blume's `layout.Pagination`) calls it for each page it renders.
 *
 * @param items - The first level of Blume's page tree.
 * @param pathname - The address of the page being rendered, with or without the slash that ends it.
 * @param blumesPager - What Blume found for the page in its own tree, which stands for a page the site's tree does not
 *   hold (Blume finds nothing for such a page either).
 * @param live - Which hand-built index pages outside `content/` are live in this build.
 * @returns The page before and the page after; `null` at either end.
 *
 * @example
 * ```ts
 * pagerAround(blumeSidebar, '/licence/', blumesPager) // => { prev: { label: 'Changelog', route: '/changelog' }, next: null }
 * ```
 */
export function pagerAround(
  items: readonly NavNode[],
  pathname: string,
  blumesPager: Pager,
  live?: LiveIndexPages,
): Pager {
  // An address ends in no slash in the tree, whichever way the page was asked for
  const route = pathname.length > 1 ? pathname.replace(/\/$/u, '') : pathname
  const home = items.find(
    (node) => node.kind === 'page' && node.route === HOME_ROUTE,
  )
  const pages = [
    // The home page has no row in the tree, so it is added where the reader starts
    ...(home ? [{ label: home.label, route: HOME_ROUTE }] : []),
    ...pagesDownTheTree(siteTree(items, live)),
  ]
  const index = pages.findIndex((page) => page.route === route)
  // A page the tree does not hold keeps Blume's answer
  if (index === -1) {
    return blumesPager
  }
  return {
    prev: pages[index - 1] ?? null,
    next: pages[index + 1] ?? null,
  }
}
