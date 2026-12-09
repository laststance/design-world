import type { NavNode, UIStrings } from 'blume'
import { expect, test } from 'vitest'

import { loadCatalog } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'

import {
  atlasFragmentPaths,
  siteNavTreeProps,
  siteTree,
  siteTreeIds,
} from './site-tree.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Makes a page row of Blume's tree.
 *
 * @param label - The row's words.
 * @param route - The page's address.
 * @returns The row.
 */
function page(label: string, route: string): NavNode {
  return { kind: 'page', label, route, pageId: route }
}

/**
 * Makes a group of Blume's tree.
 *
 * @param label - The group's name.
 * @param path - The group's folder address.
 * @returns The group, with no row inside.
 */
function group(label: string, path: string): NavNode {
  return { kind: 'group', label, path, display: 'group', children: [] }
}

/** The first level of the tree as Blume hands it over: loose pages by name, then the folders by name. */
const BLUMES_TREE: NavNode[] = [
  page('Design World', '/'),
  page('Changelog', '/changelog'),
  page('For agents', '/agents'),
  page('Licence', '/licence'),
  page('Principles', '/about'),
  group('Atlas', '/atlas'),
  group('Decisions', '/decisions'),
  group('Exhibitions', '/exhibitions'),
  group('Galleries', '/galleries'),
  group('Systems', '/systems'),
]

test('lists the sections in the order of the top bar, with Variants among them and About last', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const labels = siteTree(tree).map((node) => node.label)

  // Assert
  expect(labels).toEqual([
    'Decisions',
    'Atlas',
    'Variants',
    'Systems',
    'Galleries',
    'Exhibitions',
    'About',
  ])
})

test('files the loose pages of the About section under one group, in the footer’s order', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const about = siteTree(tree).find((node) => node.label === 'About')

  // Assert
  expect(about?.kind).toBe('group')
  expect(
    about?.kind === 'group' ? about.children.map((node) => node.label) : [],
  ).toEqual(['Principles', 'For agents', 'Changelog', 'Licence'])
})

test('leaves the home page out of the tree, keeping only the Variants index as a top-level page row', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const routes = siteTree(tree).flatMap((node) =>
    node.kind === 'page' ? [node.route] : [],
  )

  // Assert
  expect(routes).toEqual(['/variants'])
})

test('gives Decisions its overview route and prepends A to Z inside Atlas when those index pages are live', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const ordered = siteTree(tree)
  const decisions = ordered.find((node) => node.label === 'Decisions')
  const atlas = ordered.find((node) => node.label === 'Atlas')

  // Assert
  expect(decisions?.kind).toBe('group')
  expect(decisions?.kind === 'group' ? decisions.route : undefined).toBe(
    '/decisions',
  )
  expect(atlas?.kind).toBe('group')
  expect(atlas?.kind === 'group' ? atlas.children[0] : undefined).toEqual({
    kind: 'page',
    label: 'A to Z',
    route: '/atlas/a-z',
    pageId: '/atlas/a-z',
  })
})

test('omits Decisions overview, A to Z and Variants when none of those index pages are live', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const ordered = siteTree(tree, {
    decisions: false,
    aToZ: false,
    variants: false,
  })
  const decisions = ordered.find((node) => node.label === 'Decisions')
  const atlas = ordered.find((node) => node.label === 'Atlas')

  // Assert
  expect(ordered.map((node) => node.label)).toEqual([
    'Decisions',
    'Atlas',
    'Systems',
    'Galleries',
    'Exhibitions',
    'About',
  ])
  expect(decisions?.kind === 'group' ? decisions.route : undefined).toBe(
    undefined,
  )
  expect(atlas?.kind === 'group' ? atlas.children : []).toEqual([])
})

test('keeps a loose page that is none of the About pages above the groups, where Blume puts it', () => {
  // Arrange
  const tree = [page('Press', '/press'), ...BLUMES_TREE]

  // Act
  const labels = siteTree(tree).map((node) => node.label)

  // Assert
  expect(labels.slice(0, 2)).toEqual(['Press', 'Decisions'])
})

test('puts a group that is no section after the sections, in the order Blume gave it', () => {
  // Arrange
  const tree = [
    group('Zeta', '/zeta'),
    group('Alpha', '/alpha'),
    ...BLUMES_TREE,
  ]

  // Act
  const labels = siteTree(tree).map((node) => node.label)

  // Assert
  expect(labels.slice(-2)).toEqual(['Zeta', 'Alpha'])
})

test('hands back the same tree for the same tree of Blume, so that its cache of rendered groups is hit', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const first = siteTree(tree)
  const second = siteTree(tree)

  // Assert
  expect(second).toBe(first)
})

test('keeps unchanged groups and area nodes as the same objects, preserves Decisions’s deferred fragment id and maps Atlas to its custom fragment id', () => {
  // Arrange
  const components = group('Components', '/atlas/components')
  const atlas = {
    kind: 'group' as const,
    label: 'Atlas',
    path: '/atlas',
    display: 'group' as const,
    children: [components],
  }
  const decisions = group('Decisions', '/decisions')
  const systems = group('Systems', '/systems')
  const tree: NavNode[] = [atlas, decisions, systems]
  const ids = new Map<NavNode, string>([
    [atlas, 'n.0'],
    [components, 'n.0.0'],
    [decisions, 'n.1'],
    [systems, 'n.2'],
  ])

  // Act
  const ordered = siteTree(tree)
  const mappedIds = siteTreeIds(tree, ordered, ids)
  const orderedAtlas = ordered.find((node) => node.label === 'Atlas')
  const orderedDecisions = ordered.find((node) => node.label === 'Decisions')

  // Assert
  expect(ordered.find((node) => node.label === 'Systems')).toBe(systems)
  expect(
    orderedAtlas?.kind === 'group' ? orderedAtlas.children[1] : undefined,
  ).toBe(components)
  expect(orderedDecisions ? mappedIds?.get(orderedDecisions) : undefined).toBe(
    'n.1',
  )
  expect(orderedAtlas ? mappedIds?.get(orderedAtlas) : undefined).toBe('atlas')
  expect(mappedIds?.get(components)).toBe('n.0.0')
})

test('prepares root SiteNavTree props via siteTree and passes fragment renders straight through without reordering', () => {
  // Arrange
  const catalog = catalogOnce()
  const components = group('Components', '/atlas/components')
  const atlas = {
    kind: 'group' as const,
    label: 'Atlas',
    path: '/atlas',
    display: 'group' as const,
    children: [components],
  }
  const ids = new Map<NavNode, string>([
    [atlas, 'g0'],
    [components, 'g1'],
  ])

  // Act
  const rootProps = siteNavTreeProps(
    { currentRoute: '/', ids, items: [atlas] },
    catalog,
  )
  const fragmentProps = siteNavTreeProps(
    { currentRoute: '', ids, items: [components], root: false },
    catalog,
  )

  // Assert
  expect(rootProps.items.map((node) => node.label)).toEqual([
    'Atlas',
    'Variants',
  ])
  expect(fragmentProps).toEqual({ ids, items: [components] })
})

test('builds one deferred Atlas fragment path per variant with A to Z first and original area fragment ids preserved', () => {
  // Arrange
  const catalog = catalogOnce()
  const components = group('Components', '/atlas/components')
  const atlas = {
    kind: 'group' as const,
    label: 'Atlas',
    path: '/atlas',
    display: 'group' as const,
    children: [components],
  }
  const navStrings: UIStrings['nav'] = {
    back: 'Back',
    breadcrumb: 'Breadcrumb',
    closeNavigation: 'Close navigation',
    deprecated: 'deprecated',
    featured: 'Featured',
    githubRepository: 'GitHub repository',
    navigation: 'Navigation',
    opensInNewTab: 'Opens in a new tab',
    primary: 'Primary',
    sections: 'Sections',
    toggleNavigation: 'Toggle navigation',
    toggleTheme: 'Toggle theme',
  }
  const ui = { nav: navStrings }

  // Act
  const paths = atlasFragmentPaths(
    {
      config: {
        basePath: '/',
        i18n: {
          defaultLocale: 'en',
          fallbackLocale: null,
          hideDefaultLocalePrefix: true,
          locales: [{ code: 'en', dir: 'ltr', label: 'English' }],
          routeByBrowserLanguage: false,
        },
      },
      navigation: { sidebar: [atlas] },
      navigationByLocale: {
        en: { sidebar: [atlas] },
        ja: { sidebar: [atlas] },
      },
      navigationByVersion: {
        v1: { '': { sidebar: [group('Systems', '/systems')] } },
      },
      ui,
      uiByLocale: {},
    },
    catalog,
  )

  // Assert
  expect(paths.map((entry) => entry.params)).toEqual([
    { locale: 'default', version: 'current' },
    { locale: 'ja', version: 'current' },
  ])
  expect(paths[0]?.props.fragmentBase).toBe('/blume-nav/current/default')
  expect(paths[0]?.props.idPrefix).toBe('g0')
  expect(paths[0]?.props.items.map((node) => node.label)).toEqual([
    'A to Z',
    'Components',
  ])
  expect(paths[0]?.props.ids?.get(components)).toBe('g1')
})
