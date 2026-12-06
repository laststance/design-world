import type { NavNode } from 'blume'
import { expect, test } from 'vitest'

import { siteTree } from './site-tree.ts'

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

test('lists the groups in the order of the top bar’s sections, and the About section last', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const labels = siteTree(tree).map((node) => node.label)

  // Assert
  expect(labels).toEqual([
    'Decisions',
    'Atlas',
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

test('leaves the home page out of the tree, since the top bar’s name is its link', () => {
  // Arrange
  const tree = BLUMES_TREE

  // Act
  const routes = siteTree(tree).flatMap((node) =>
    node.kind === 'page' ? [node.route] : [],
  )

  // Assert
  expect(routes).toEqual([])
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

test('keeps the groups of Blume’s tree as the same objects, so that the rows already rendered for them are used', () => {
  // Arrange
  const tree = BLUMES_TREE
  const atlas = tree.find((node) => node.label === 'Atlas')

  // Act
  const ordered = siteTree(tree)

  // Assert
  expect(ordered.find((node) => node.label === 'Atlas')).toBe(atlas)
})
