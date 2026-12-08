import type { BlumeData, NavNode, UIStrings } from 'blume'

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

/**
 * The deferred fragment id for the Atlas group once {@link siteTree} prepends its hand-built "A to Z" index row.
 * `blume.config.ts` mounts `pages/_nav/atlas.astro` at `/blume-nav/[version]/[locale]/atlas` so every page outside the
 * Atlas keeps the Atlas group closed and deferred, while opening it fetches the A to Z row above the area groups.
 */
export const ATLAS_FRAGMENT_ID = 'atlas'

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
 * which gained its "A to Z" row) takes {@link ATLAS_FRAGMENT_ID} so its children stay deferred behind the custom
 * fragment route that includes "A to Z", while every area group inside it keeps its original object identity and
 * fragment id.
 *
 * {@link SiteNavTree} calls it before rendering Blume's `NavTree`.
 *
 * @param blumeItems - The original first-level nodes Blume handed over.
 * @param orderedItems - The ordered nodes returned by {@link siteTree}.
 * @param ids - Blume's map of group nodes to fragment ids, if deferred sections are enabled.
 * @returns A map carrying fragment ids for every deferred group, or `undefined` when `ids` is absent.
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
  // Attach each shallow-copied group's fragment id: Blume's own when children match, or the Atlas fragment when A to Z was prepended
  for (const node of orderedItems) {
    // Only shallow-copied groups lack their own entry in Blume's map
    if (node.kind === 'group' && !mapped.has(node)) {
      const original = blumeItems.find(
        (item): item is NavGroup =>
          item.kind === 'group' && item.path === node.path,
      )
      const id = original ? ids.get(original) : undefined
      // Keep Decisions deferred with Blume's fragment and Atlas deferred with the custom fragment that includes A to Z
      if (id !== undefined) {
        mapped.set(
          node,
          original?.children === node.children ? id : ATLAS_FRAGMENT_ID,
        )
      }
    }
  }
  return mapped
}

/** The props {@link SiteNavTree} takes: Blume's `NavTree` props, with optional fragment depth, prefix and root flag. */
export interface SiteNavTreeInput {
  /** The page tree (full tree at root, or already-ordered fragment children when `root` is `false`). */
  readonly items: NavNode[]
  /** The route of the page being rendered (`""` inside a deferred fragment). */
  readonly currentRoute: string
  /** Nesting depth inside the tree; omitted at the root. */
  readonly depth?: number
  /** Where Blume's deferred tree sections are fetched from. */
  readonly fragmentBase?: string
  /** Stable id prefix for nested panels; omitted at the root. */
  readonly idPrefix?: string
  /** Stable ids of the tree's groups. */
  readonly ids?: Map<NavNode, string>
  /** `false` when rendering a deferred fragment partial; omitted at the root. */
  readonly root?: boolean
  /** The navigation's words. */
  readonly strings?: UIStrings['nav']
}

/** The props {@link SiteNavTree} hands to Blume's `NavTree`, once root calls are ordered and remapped. */
interface SiteNavTreeOutput {
  /** The ordered items to render. */
  readonly items: NavNode[]
  /** The deferred fragment id map for the rendered items. */
  readonly ids: Map<NavNode, string> | undefined
}

/**
 * Prepares the `items` and `ids` that {@link SiteNavTree} passes to Blume's `NavTree`: root renders order the tree via
 * {@link siteTree} and remap fragment ids via {@link siteTreeIds}, while fragment renders (`root === false`) pass their
 * already-prepared children and ids straight through.
 *
 * @param input - The props received by {@link SiteNavTree}.
 * @param catalog - The loaded site catalog.
 * @returns The items and deferred-fragment map to pass to `NavTree`.
 *
 * @example
 * ```ts
 * const { items, ids } = siteNavTreeProps(Astro.props, loadCatalog())
 * ```
 */
export function siteNavTreeProps(
  input: SiteNavTreeInput,
  catalog: Catalog,
): SiteNavTreeOutput {
  // Deferred fragment renders already pass the ordered Atlas children and remapped area ids
  if (input.root === false) {
    return { items: input.items, ids: input.ids }
  }
  const ordered = siteTree(input.items, liveIndexPagesOf(catalog))
  return {
    items: ordered,
    ids: siteTreeIds(input.items, ordered, input.ids),
  }
}

/**
 * Assigns Blume's stable pre-order group ids (`g0`, `g1`, …) to every group in a sidebar tree, matching Blume's
 * `navGroupIds` so deferred area fragments inside the Atlas partial use the exact ids Blume generated.
 *
 * @param nodes - The raw sidebar tree from Blume.
 * @returns A map from each group node to its pre-order id.
 */
function groupIdsOf(nodes: readonly NavNode[]): Map<NavNode, string> {
  const ids = new Map<NavNode, string>()
  const walk = (list: readonly NavNode[]): void => {
    // Visit every node in pre-order to match Blume's fragment numbering
    for (const node of list) {
      // Only group nodes receive deferred fragment ids
      if (node.kind === 'group') {
        ids.set(node, `g${String(ids.size)}`)
        walk(node.children)
      }
    }
  }
  walk(nodes)
  return ids
}

/** One static path entry returned by {@link atlasFragmentPaths} for `pages/_nav/atlas.astro`. */
export interface AtlasFragmentPath {
  /** Route parameters (`version` and `locale`) for `/blume-nav/[version]/[locale]/atlas`. */
  readonly params: { readonly locale: string; readonly version: string }
  /** Props forwarded to {@link SiteNavTree} with `root={false}`. */
  readonly props: {
    readonly fragmentBase: string
    readonly idPrefix: string
    readonly ids: Map<NavNode, string> | undefined
    readonly items: NavNode[]
    readonly strings: UIStrings['nav']
  }
}

/** The slice of a navigation tree that {@link atlasFragmentPaths} reads. */
interface SidebarHolder {
  readonly sidebar: readonly NavNode[]
}

/** The slice of {@link BlumeData} that {@link atlasFragmentPaths} reads. */
interface AtlasFragmentData {
  readonly config: Pick<BlumeData['config'], 'basePath' | 'i18n'>
  readonly navigation: SidebarHolder
  readonly navigationByLocale: Readonly<Record<string, SidebarHolder>>
  readonly navigationByVersion: Readonly<
    Record<string, Readonly<Record<string, SidebarHolder>>>
  >
  readonly ui: Pick<UIStrings, 'nav'>
  readonly uiByLocale: Readonly<Record<string, Pick<UIStrings, 'nav'>>>
}

/**
 * Lists Blume's navigation variants in `/blume-nav/[version]/[locale]` order (default, non-hidden locales, and archived
 * versions), matching Blume's generated fragment routes.
 *
 * @param data - Blume's resolved site data.
 * @returns Each version/locale navigation tree.
 */
function variantsOf(data: AtlasFragmentData): {
  readonly locale: string
  readonly sidebar: readonly NavNode[]
  readonly version: string
}[] {
  const hiddenDefault = data.config.i18n?.hideDefaultLocalePrefix
    ? data.config.i18n.defaultLocale
    : null
  return [
    {
      locale: 'default',
      sidebar: data.navigation.sidebar,
      version: 'current',
    },
    ...Object.entries(data.navigationByLocale)
      .filter(([locale]) => locale !== hiddenDefault)
      .map(([locale, navigation]) => ({
        locale,
        sidebar: navigation.sidebar,
        version: 'current',
      })),
    ...Object.entries(data.navigationByVersion).flatMap(([version, byLocale]) =>
      Object.entries(byLocale).map(([locale, navigation]) => ({
        locale: locale !== '' && locale !== hiddenDefault ? locale : 'default',
        sidebar: navigation.sidebar,
        version,
      })),
    ),
  ]
}

/**
 * Builds the static path entries for `pages/_nav/atlas.astro`, one per Blume navigation variant that contains the Atlas
 * group, so opening Atlas on any page outside the Atlas fetches "A to Z" followed by the still-deferred area groups.
 *
 * @param data - Blume's resolved site data ({@link blumeData}).
 * @param catalog - The loaded site catalog.
 * @returns The Astro `getStaticPaths` entries for the Atlas fragment route.
 *
 * @example
 * ```ts
 * atlasFragmentPaths(blumeData, loadCatalog())
 * ```
 */
export function atlasFragmentPaths(
  data: AtlasFragmentData,
  catalog: Catalog,
): AtlasFragmentPath[] {
  const live = liveIndexPagesOf(catalog)
  const base = data.config.basePath.replace(/\/+$/u, '')
  return variantsOf(data).flatMap(({ locale, sidebar, version }) => {
    const blumeIds = groupIdsOf(sidebar)
    const ordered = siteTree(sidebar, live)
    const mappedIds = siteTreeIds(sidebar, ordered, blumeIds)
    const originalAtlas = sidebar.find(
      (node): node is NavGroup =>
        node.kind === 'group' && node.path === ATLAS_ADDRESS,
    )
    const orderedAtlas = ordered.find(
      (node): node is NavGroup =>
        node.kind === 'group' && node.path === ATLAS_ADDRESS,
    )
    const idPrefix = originalAtlas ? blumeIds.get(originalAtlas) : undefined
    // Skip any variant that has no Atlas group in its sidebar
    if (!orderedAtlas || idPrefix === undefined) {
      return []
    }
    const strings =
      locale === 'default'
        ? data.ui.nav
        : (data.uiByLocale[locale] ?? data.ui).nav
    return [
      {
        params: { locale, version },
        props: {
          fragmentBase: `${base}/blume-nav/${version}/${locale}`,
          idPrefix,
          ids: mappedIds,
          items: orderedAtlas.children,
          strings,
        },
      },
    ]
  })
}
