import type { NavNode } from 'blume'
import { expect, test } from 'vitest'

import { pagerAround } from './site-pagination.ts'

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
 * @param children - The rows inside it.
 * @param route - The address of the group's own page, where it has one.
 * @returns The group.
 */
function group(
  label: string,
  path: string,
  children: NavNode[],
  route?: string,
): NavNode {
  return { kind: 'group', label, path, route, display: 'group', children }
}

/** What Blume's own pager would answer: the tests pass it and expect the tree's order instead. */
const BLUMES_ANSWER = { prev: null, next: null }

/** The first level of the tree as Blume hands it over: loose pages by name above the folders by name. */
const BLUMES_TREE: NavNode[] = [
  page('Design World', '/'),
  page('Changelog', '/changelog'),
  page('For agents', '/agents'),
  page('Licence', '/licence'),
  page('Principles', '/about'),
  group(
    'Atlas',
    '/atlas',
    [
      group(
        'Components',
        '/atlas/components',
        [page('Button', '/atlas/components/button')],
        '/atlas/components',
      ),
    ],
    '/atlas',
  ),
  group('Decisions', '/decisions', [page('Drawer', '/decisions/drawer')]),
  group('Exhibitions', '/exhibitions', [
    page('Five ways to wait', '/exhibitions/five-ways-to-wait'),
  ]),
  group(
    'Galleries',
    '/galleries',
    [page('Picks', '/galleries/picks/a')],
    '/galleries',
  ),
  group('Systems', '/systems', [page('Primer', '/systems/primer')]),
]

test('Next on the Licence page ends the pager: the Licence is the last row of the page tree, where Blume led back up to Principles', () => {
  // Arrange
  const route = '/licence'

  // Act
  const pager = pagerAround(BLUMES_TREE, route, BLUMES_ANSWER)

  // Assert
  expect(pager).toEqual({
    prev: { label: 'Changelog', route: '/changelog' },
    next: null,
  })
})

test('Principles, For agents and the Changelog follow one another in the order the tree and the footer list them', () => {
  // Arrange
  const routes = ['/about', '/agents', '/changelog']

  // Act
  const pagers = routes.map((route) =>
    pagerAround(BLUMES_TREE, route, BLUMES_ANSWER),
  )

  // Assert
  expect(pagers.map((pager) => [pager.prev?.label, pager.next?.label])).toEqual(
    [
      ['Five ways to wait', 'For agents'],
      ['Principles', 'Changelog'],
      ['For agents', 'Licence'],
    ],
  )
})

test('the Galleries page follows the Systems section and is followed by the Exhibitions section, as the tree lists them', () => {
  // Arrange
  const route = '/galleries'

  // Act
  const pager = pagerAround(BLUMES_TREE, route, BLUMES_ANSWER)

  // Assert
  expect(pager).toEqual({
    prev: { label: 'Primer', route: '/systems/primer' },
    next: { label: 'Picks', route: '/galleries/picks/a' },
  })
})

test('the first page of the tree has the home page before it, which the tree has no row for', () => {
  // Arrange
  const route = '/decisions/drawer'

  // Act
  const pager = pagerAround(BLUMES_TREE, route, BLUMES_ANSWER)

  // Assert
  expect(pager).toEqual({
    prev: { label: 'Design World', route: '/' },
    next: { label: 'Atlas', route: '/atlas' },
  })
})

test('a group leads its rows with its own page: the Atlas index comes before the first area, then the area index before its first entry', () => {
  // Arrange
  const route = '/atlas/components'

  // Act
  const pager = pagerAround(BLUMES_TREE, route, BLUMES_ANSWER)

  // Assert
  expect(pager).toEqual({
    prev: { label: 'Atlas', route: '/atlas' },
    next: { label: 'Button', route: '/atlas/components/button' },
  })
})

test('an address that ends in a slash finds the same neighbours', () => {
  // Arrange
  const route = '/licence/'

  // Act
  const pager = pagerAround(BLUMES_TREE, route, BLUMES_ANSWER)

  // Assert
  expect(pager.prev).toEqual({ label: 'Changelog', route: '/changelog' })
})

test('a page the tree does not hold keeps what Blume found for it', () => {
  // Arrange
  const blumesPager = {
    prev: null,
    next: { label: 'Elsewhere', route: '/elsewhere' },
  }

  // Act
  const pager = pagerAround(BLUMES_TREE, '/not-in-the-tree', blumesPager)

  // Assert
  expect(pager).toBe(blumesPager)
})
