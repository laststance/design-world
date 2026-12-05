import { expect, test } from 'vitest'

import { buildCatalog, readCatalogFiles } from '../../lib/catalog.ts'
import type { Catalog, ContentFile } from '../../lib/catalog.ts'

import { exhibitionPagePaths } from './exhibition-pages.ts'

/** The content the site holds today: the entries the fixture names. */
const REAL_FILES = readCatalogFiles(process.cwd())

/** The one exhibition of the fixtures, with the keys a valid one has. */
const EXHIBITION_FILE: ContentFile = {
  path: 'content/exhibitions/five-ways.mdx',
  frontmatter: {
    title: 'Five ways',
    description: 'A short exhibition.',
    type: 'exhibition',
    kind: 'motion',
    published: '2026-12-05',
    art: 'waiting',
    pieces: [
      {
        id: 'five-ways--first',
        title: 'First piece',
        specimen: 'exhibitions/waiting/Five.tsx',
        summary: 'What the piece shows.',
        tryThis: 'Press the button.',
      },
    ],
    entries: ['spinner'],
    read: [
      {
        title: 'A source',
        url: 'https://example.com/a',
        publisher: 'Example',
        kind: 'Article',
        lookFor: 'the thing to look for',
      },
      {
        title: 'B source',
        url: 'https://example.com/b',
        publisher: 'Example',
        kind: 'Article',
        lookFor: 'the thing to look for',
      },
      {
        title: 'C source',
        url: 'https://example.com/c',
        publisher: 'Example',
        kind: 'Article',
        lookFor: 'the thing to look for',
      },
    ],
  },
}

/**
 * Builds a catalog of the real entries and the one exhibition.
 *
 * @returns The catalog.
 */
function catalogWithOneExhibition(): Catalog {
  return buildCatalog({
    contentFiles: [
      ...REAL_FILES.contentFiles.filter(
        ({ path }) => !path.startsWith('content/exhibitions/'),
      ),
      {
        path: 'content/exhibitions/index.mdx',
        frontmatter: { title: 'Exhibitions', description: 'Long pages.' },
      },
      EXHIBITION_FILE,
    ],
    variantFiles: REAL_FILES.variantFiles,
    exhibitionSpecimens: REAL_FILES.exhibitionSpecimens,
  })
}

test('lists one page for each exhibition, with the title, the description, the address and the content entry Blume renders it from', () => {
  // Arrange
  const catalog = catalogWithOneExhibition()
  const routes = [
    {
      path: '/exhibitions/five-ways',
      entryId: 'exhibitions/five-ways.mdx',
    },
  ]

  // Act
  const paths = exhibitionPagePaths(catalog, routes)

  // Assert
  expect(paths).toEqual([
    {
      params: { slug: 'five-ways' },
      props: {
        page: {
          title: 'Five ways',
          description: 'A short exhibition.',
          address: '/exhibitions/five-ways',
          entryId: 'exhibitions/five-ways.mdx',
        },
      },
    },
  ])
})

test('fails the build when Blume has no page at an exhibition’s address, since the catalog and Blume then disagree on what the site holds', () => {
  // Arrange
  const catalog = catalogWithOneExhibition()

  // Act
  const list = (): unknown => exhibitionPagePaths(catalog, [])

  // Assert
  expect(list).toThrow(
    'The catalog has the exhibition content/exhibitions/five-ways.mdx, but Blume has no page at /exhibitions/five-ways: the catalog and Blume disagree on what the site holds.',
  )
})
