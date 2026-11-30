import { expect, test } from 'vitest'

import { isPageFile } from './page-files.ts'

test('takes a Markdown or MDX file for a page, anywhere under the content root', () => {
  // Arrange
  const paths = [
    'index.mdx',
    'atlas/components/drawer.mdx',
    'atlas/components/tabindex.md',
  ]

  // Act
  const pages = paths.map((path) => isPageFile(path))

  // Assert
  expect(pages).toEqual([true, true, true])
})

test('takes no partial, no hidden file and no file of another kind for a page, as Blume leaves them out', () => {
  // Arrange
  const paths = [
    'atlas/components/_notes.mdx',
    'atlas/_drafts/drawer.mdx',
    'atlas/components/.drawer.mdx',
    '.hidden/index.md',
    'atlas/components/drawer.json',
    'atlas/components/drawer.mdx.orig',
  ]

  // Act
  const pages = paths.map((path) => isPageFile(path))

  // Assert
  expect(pages).toEqual([false, false, false, false, false, false])
})
