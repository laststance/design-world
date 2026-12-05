import { expect, test } from 'vitest'

import { frameLayoutOf, navFragmentBaseOf } from './site-frame.ts'

test('a page beside the page tree is laid out as a content page is, under the title the layout writes; a page of the whole width has no page tree and writes its own first heading', () => {
  // Arrange
  const frames = ['beside-the-page-tree', 'whole-width'] as const

  // Act
  const layouts = frames.map((frame) => frameLayoutOf(frame))

  // Assert
  expect(layouts).toEqual([
    { pageMode: 'wide', isHeadingTheLayouts: true },
    { pageMode: 'center', isHeadingTheLayouts: false },
  ])
})

// A card: protects = a page of the site's own leaves the rows of the tree's closed groups out of its HTML;
// fails_when = it names no base, renders every group in full and fills Blume's shared cache of rendered groups with
// the whole tree for the pages after it; no_claim = which pages Blume builds from content (they name the base themselves).
test('names, for a site at the root of its host, the address Blume writes the tree’s group fragments under', () => {
  // Arrange
  const baseOfASiteAtTheRoot = '/'

  // Act
  const base = navFragmentBaseOf(baseOfASiteAtTheRoot)

  // Assert
  expect(base).toBe('/blume-nav/current/default')
})

test('names the fragments’ address under a base path, with or without the slash at its end', () => {
  // Arrange
  const bases = ['/docs', '/docs/']

  // Act
  const addresses = bases.map((base) => navFragmentBaseOf(base))

  // Assert
  expect(addresses).toEqual([
    '/docs/blume-nav/current/default',
    '/docs/blume-nav/current/default',
  ])
})
