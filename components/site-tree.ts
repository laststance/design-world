import type { NavNode } from 'blume'

import {
  A_TO_Z_ADDRESS,
  ATLAS_ADDRESS,
  DECISIONS_ADDRESS,
  isLive,
  VARIANTS_ADDRESS,
} from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'
import { ABOUT_PAGES, LICENCE_PAGE, SECTIONS } from '../lib/site.ts'

/** A group of Blume's page tree. */
type NavGroup = Extract<NavNode, { kind: 'group' }>

/** A page of Blume's page tree. */
type NavPage = Extract<NavNode, { kind: 'page' }>

/**
 * Which of the three hand-built index pages outside `content/` (Decisions, A to Z, Variants) hold published content in
 * this build and therefore take a row in the page tree and a stop in the pager.
 */
export interface LiveIndexPages {
  /** Whether `/decisions` holds a published decision. */
  readonly decisions: boolean
  /** Whether `/atlas/a-z` holds a published entry. */
  readonly aToZ: boolean
  /** Whether `/variants` holds a published variant. */
  readonly variants: boolean
}

/** The label of the group the About section's loose pages are filed under: the section's name in the top bar. */
const ABOUT_GROUP_LABEL = 'About'

/** The label of the Atlas's alphabetical index row, matching its page title. */
const A_TO_Z_LABEL = 'A to Z'

/** The label of the Variants index row, matching its section link in the top bar. */
const VARIANTS_LABEL = 'Variants'

/** The home page's route: the top bar's name leads there, so the tree has no row for it. */
const HOME_ROUTE = '/'

/** Default live state when a caller omits {@link LiveIndexPages}: every index page is live. */
const ALL_LIVE_INDEX_PAGES: LiveIndexPages = {
  decisions: true,
  aToZ: true,
  variants: true,
}

/**
 * The routes of the pages that stand loose at the root of the content and belong to the About section, in the order the
 * footer lists them: the pages of {@link ABOUT_PAGES}, then the licence.
 */
const ABOUT_ROUTES: readonly string[] = [...ABOUT_PAGES, LICENCE_PAGE].map(
  (page) => page.path,
)

/**
 * The trees already ordered, by the tree Blume handed over and the live-index key: a page renders the same tree twice
 * (menu and sidebar), and every page after it reuses the same node identities.
 */
const orderedTrees = new WeakMap<readonly NavNode[], Map<string, NavNode[]>>()

/**
 * Reads which of the three index pages outside `content/` are live in a catalog, so {@link siteTree} and
 * {@link pagerAround} include only the ones that hold published work.
 *
 * {@link SiteNavTree} and {@link SitePagination} call it once per rendered page.
 *
 * @param catalog - The loaded site catalog.
 * @returns Flags saying whether Decisions, A to Z and Variants are live.
 *
 * @example
 * ```ts
 * liveIndexPagesOf(loadCatalog()) // => { decisions: true, aToZ: true, variants: true }
 * ```
 */
export function liveIndexPagesOf(catalog: Catalog): LiveIndexPages {
  return {
    decisions: isLive(catalog, DECISIONS_ADDRESS),
    aToZ: isLive(catalog, A_TO_Z_ADDRESS),
    variants: isLive(catalog, VARIANTS_ADDRESS),
  }
}

/**
 * Says where a top-level node of the tree stands among the top bar's sections.
 *
 * @param node - A group or section page at the root of the tree.
 * @returns The index of the section whose address the node has; the number of sections when the node is none of them,
 *   so that it stands after every section, in the order Blume gave it.
 */
function sectionRankOf(node: NavNode): number {
  const address = node.kind === 'group' ? (node.path ?? node.route) : node.route
  const rank = SECTIONS.findIndex((section) => section.path === address)
  return rank === -1 ? SECTIONS.length : rank
}

/**
 * Augments a Blume group when one of the hand-built index pages belongs to it: Decisions takes its index route so Blume
 * draws an "Overview" row inside it, and Atlas prepends its "A to Z" index row above the area groups.
 *
 * @param group - A first-level group from Blume's tree.
 * @param live - Which hand-built index pages are live in this build.
 * @returns The original group when unchanged, or a shallow copy carrying the index page.
 */
function withIndexRow(group: NavGroup, live: LiveIndexPages): NavGroup {
  // Decisions has its index under pages/decisions/index.astro rather than content/decisions/index.mdx
  if (group.path === DECISIONS_ADDRESS && live.decisions && !group.route) {
    return { ...group, route: DECISIONS_ADDRESS }
  }
  // Atlas has its A to Z index under pages/atlas/a-z.astro, which belongs at the top of the Atlas group
  if (
    group.path === ATLAS_ADDRESS &&
    live.aToZ &&
    !group.children.some(
      (child) => child.kind === 'page' && child.route === A_TO_Z_ADDRESS,
    )
  ) {
    const aToZ: NavPage = {
      kind: 'page',
      label: A_TO_Z_LABEL,
      route: A_TO_Z_ADDRESS,
      pageId: A_TO_Z_ADDRESS,
    }
    return { ...group, children: [aToZ, ...group.children] }
  }
  return group
}

/**
 * Orders the page tree's first level the way the top bar orders the sections, adds the live hand-built index pages
 * (Decisions overview, Atlas A to Z, Variants), and files the About section's loose pages under a group of their own.
 *
 * Blume lists the pages that stand loose at the root of the content (the home page, Principles, For agents, the
 * Changelog, the Licence) above the groups, sorted by name, and knows only pages under `content/`, leaving `/decisions`,
 * `/atlas/a-z` and `/variants` out of both the tree and the pager. This puts the section links' order ({@link SECTIONS})
 * in one place for the top bar, the tree and the pager, and keeps the home page out of the tree (the top bar's name is
 * its link).
 *
 * {@link SiteNavTree} and {@link pagerAround} call it on each page, so the result is cached by the tree Blume hands
 * over and the live-index flags: Blume caches a group's rendered rows by the group's identity, and a new object on
 * every call would miss it.
 *
 * @param items - The first level of Blume's page tree.
 * @param live - Which hand-built index pages are live; defaults to all three live.
 * @returns The first level of the tree to render, in the sections' order.
 *
 * @example
 * ```ts
 * siteTree(blumeSidebar).map((node) => node.label)
 * // => ['Decisions', 'Atlas', 'Variants', 'Systems', 'Galleries', 'Exhibitions', 'About']
 * ```
 */
export function siteTree(
  items: readonly NavNode[],
  live: LiveIndexPages = ALL_LIVE_INDEX_PAGES,
): NavNode[] {
  const key = `${String(live.decisions)}|${String(live.aToZ)}|${String(live.variants)}`
  const byKey = orderedTrees.get(items)
  const kept = byKey?.get(key)
  // The same tree handed over again (the menu and the sidebar of a page, and every page after it) keeps its identities
  if (kept) {
    return kept
  }
  const loose: NavNode[] = []
  const sections: NavNode[] = []
  const aboutPages: NavPage[] = []
  // Each row of the first level goes to the part of the tree it belongs to
  for (const item of items) {
    // A group stands among the sections, carrying its hand-built index page when live
    if (item.kind === 'group') {
      sections.push(withIndexRow(item, live))
    } else if (item.route === HOME_ROUTE) {
      // The home page has no row: the top bar's name leads there
      continue
    } else if (ABOUT_ROUTES.includes(item.route)) {
      aboutPages.push(item)
    } else if (item.route === VARIANTS_ADDRESS) {
      // If Blume already knows the Variants page, rank it among the sections rather than leaving it loose
      sections.push(item)
    } else {
      loose.push(item)
    }
  }
  // Variants stands as a top-level section row between Atlas and Systems whenever a variant is published
  if (
    live.variants &&
    !sections.some(
      (node) => node.kind === 'page' && node.route === VARIANTS_ADDRESS,
    )
  ) {
    sections.push({
      kind: 'page',
      label: VARIANTS_LABEL,
      route: VARIANTS_ADDRESS,
      pageId: VARIANTS_ADDRESS,
    })
  }
  // The About section stands where the top bar puts it, as a group of its own
  if (aboutPages.length > 0) {
    sections.push({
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
  sections.sort((first, second) => sectionRankOf(first) - sectionRankOf(second))
  const ordered = [...loose, ...sections]
  const map = byKey ?? new Map<string, NavNode[]>()
  map.set(key, ordered)
  orderedTrees.set(items, map)
  return ordered
}

/**
 * Maps Blume's deferred fragment ids onto the tree returned by {@link siteTree}.
 *
 * A group whose `children` array is unchanged (such as Decisions, which gained only its inline "Overview" route) keeps
 * its original fragment id so its children stay deferred across the site. A group whose `children` changed (Atlas,
 * which gained its "A to Z" row) stays out of the map so its new first child is never hidden behind a stale Blume
 * fragment, while every area group inside it keeps its original object identity and fragment id.
 *
 * {@link SiteNavTree} calls it before rendering Blume's `NavTree`.
 *
 * @param blumeItems - The original first-level nodes Blume handed over.
 * @param orderedItems - The ordered nodes returned by {@link siteTree}.
 * @param ids - Blume's map of group nodes to fragment ids, if deferred sections are enabled.
 * @returns A map carrying fragment ids for every unchanged or children-identical group, or `undefined` when `ids` is absent.
 *
 * @example
 * ```ts
 * const ordered = siteTree(items, live)
 * const mappedIds = siteTreeIds(items, ordered, ids)
 * ```
 */
export function siteTreeIds(
  blumeItems: readonly NavNode[],
  orderedItems: readonly NavNode[],
  ids?: Map<NavNode, string>,
): Map<NavNode, string> | undefined {
  // Without deferred ids from Blume there is nothing to remap
  if (!ids) {
    return undefined
  }
  const mapped = new Map(ids)
  // Attach the original fragment id to any shallow-copied group whose children are identical to Blume's fragment
  for (const node of orderedItems) {
    // Only shallow-copied groups lack their own entry in Blume's map
    if (node.kind === 'group' && !mapped.has(node)) {
      const original = blumeItems.find(
        (item): item is NavGroup =>
          item.kind === 'group' &&
          item.path === node.path &&
          item.children === node.children,
      )
      const id = original ? ids.get(original) : undefined
      // Keep Decisions deferred because Blume renders a group's Overview link outside its fetched fragment
      if (id !== undefined) {
        mapped.set(node, id)
      }
    }
  }
  return mapped
}
