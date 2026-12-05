import type { NavNode } from 'blume'

import { ABOUT_PAGES, LICENCE_PAGE, SECTIONS } from '../lib/site.ts'

/** A group of Blume's page tree. */
type NavGroup = Extract<NavNode, { kind: 'group' }>

/** A page of Blume's page tree. */
type NavPage = Extract<NavNode, { kind: 'page' }>

/** The label of the group the About section's loose pages are filed under: the section's name in the top bar. */
const ABOUT_GROUP_LABEL = 'About'

/** The home page's route: the top bar's name leads there, so the tree has no row for it. */
const HOME_ROUTE = '/'

/**
 * The routes of the pages that stand loose at the root of the content and belong to the About section, in the order the
 * footer lists them: the pages of {@link ABOUT_PAGES}, then the licence.
 */
const ABOUT_ROUTES: readonly string[] = [...ABOUT_PAGES, LICENCE_PAGE].map(
  (page) => page.path,
)

/** The trees already ordered, by the tree Blume handed over: a page renders the same tree twice (menu and sidebar). */
const orderedTrees = new WeakMap<readonly NavNode[], NavNode[]>()

/**
 * Says where a group of the tree stands among the top bar's sections.
 *
 * @param group - A group at the root of the tree.
 * @returns The index of the section whose address the group has (its folder, or the page that heads it); the number of
 *   sections when the group is none of them, so that it stands after every section, in the order Blume gave it.
 */
function sectionRankOf(group: NavGroup): number {
  const address = group.path ?? group.route
  const rank = SECTIONS.findIndex((section) => section.path === address)
  return rank === -1 ? SECTIONS.length : rank
}

/**
 * Orders the page tree's first level the way the top bar orders the sections, and files the About section's loose
 * pages under a group of their own.
 *
 * Blume lists the pages that stand loose at the root of the content (the home page, Principles, For agents, the
 * Changelog, the Licence) above the groups, sorted by name, and sorts the groups by name too: the tree then began with five
 * rows under no heading and its sections stood in another order than the top bar's and the menu's. This puts the
 * section links' order ({@link SECTIONS}) in one place for all three: the groups stand in the order of the
 * sections they are, the About section's pages stand in a group "About" after them, in the footer's order, and the home page
 * has no row (the name in the top bar is its link). A page that is none of those stays loose above the groups, where
 * Blume puts it.
 *
 * {@link SiteNavTree} calls it on each page it renders, for the sidebar and for the menu, so the result is kept for the
 * tree Blume hands over: Blume caches a group's rendered rows by the group's identity, and a new group on every call would
 * never hit it.
 *
 * @param items - The first level of Blume's page tree.
 * @returns The first level of the tree to render; the groups of Blume's tree are the same objects, in the sections' order.
 *
 * @example
 * ```ts
 * siteTree(blumeSidebar).map((node) => node.label)
 * // => ['Decisions', 'Atlas', 'Systems', 'Galleries', 'Exhibitions', 'About']
 * ```
 */
export function siteTree(items: readonly NavNode[]): NavNode[] {
  const kept = orderedTrees.get(items)
  // The same tree handed over again (the menu and the sidebar of a page, and every page after it) has its order
  if (kept) {
    return kept
  }
  const loose: NavNode[] = []
  const groups: NavGroup[] = []
  const aboutPages: NavPage[] = []
  // Each row of the first level goes to the part of the tree it belongs to
  for (const item of items) {
    // A group stands among the sections
    if (item.kind === 'group') {
      groups.push(item)
    } else if (item.route === HOME_ROUTE) {
      // The home page has no row: the top bar's name leads there
      continue
    } else if (ABOUT_ROUTES.includes(item.route)) {
      aboutPages.push(item)
    } else {
      loose.push(item)
    }
  }
  const sorted = [...groups]
  // The About section stands where the top bar puts it, as a group of its own
  if (aboutPages.length > 0) {
    sorted.push({
      kind: 'group',
      label: ABOUT_GROUP_LABEL,
      display: 'group',
      path: SECTIONS.find((section) => section.label === ABOUT_GROUP_LABEL)
        ?.path,
      children: aboutPages.toSorted(
        (first, second) =>
          ABOUT_ROUTES.indexOf(first.route) -
          ABOUT_ROUTES.indexOf(second.route),
      ),
    })
  }
  // Array's sort is stable, so groups of the same rank (none today) keep Blume's order
  sorted.sort((first, second) => sectionRankOf(first) - sectionRankOf(second))
  const ordered = [...loose, ...sorted]
  orderedTrees.set(items, ordered)
  return ordered
}
