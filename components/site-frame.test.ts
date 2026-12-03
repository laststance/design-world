import { expect, test } from 'vitest'

import { frameLayoutOf } from './site-frame.ts'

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
