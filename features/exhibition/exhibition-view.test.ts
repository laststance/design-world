import { expect, test } from 'vitest'

import { buildCatalog, readCatalogFiles } from '../../lib/catalog.ts'
import type { Catalog, ContentFile } from '../../lib/catalog.ts'

import {
  exhibitionPageView,
  exhibitionPieceView,
  exhibitionsIndexView,
  exhibitionTile,
  publishedLabel,
} from './exhibition-view.ts'

/** The content the site holds today: the entries the fixtures name. */
const REAL_FILES = readCatalogFiles(process.cwd())

/** The source every fixture names: the schema asks for three, each written whole. */
const SOURCE = {
  title: 'A source',
  url: 'https://example.com/a',
  publisher: 'Example',
  kind: 'Article',
  lookFor: 'the thing to look for',
}

/**
 * Writes an exhibition's page file with two pieces, the keys a valid one has; a test replaces the keys it is about.
 *
 * @param slug - The exhibition's file name, which is its id.
 * @param overrides - The keys to set or replace.
 * @returns The page file.
 */
function exhibitionFile(
  slug: string,
  overrides: Record<string, unknown> = {},
): ContentFile {
  return {
    path: `content/exhibitions/${slug}.mdx`,
    frontmatter: {
      title: `The ${slug} exhibition`,
      description: 'A short exhibition.',
      type: 'exhibition',
      kind: 'motion',
      published: '2026-12-05',
      art: 'waiting',
      pieces: [
        {
          id: `${slug}--first`,
          title: 'First piece',
          specimen: 'exhibitions/waiting/Five.tsx',
          summary: 'What the first piece shows.',
          tryThis: 'Press the first button.',
        },
        {
          id: `${slug}--second`,
          title: 'Second piece',
          specimen: 'exhibitions/waiting/Which.tsx',
          summary: 'What the second piece shows.',
          tryThis: 'Press the second button.',
        },
      ],
      entries: ['spinner', 'skeleton'],
      read: [SOURCE, SOURCE, SOURCE],
      ...overrides,
    },
  }
}

/**
 * Builds a catalog of the real entries and the exhibitions given.
 *
 * @param extra - The exhibitions' page files.
 * @returns The catalog.
 */
function catalogWith(extra: readonly ContentFile[]): Catalog {
  return buildCatalog({
    contentFiles: [
      ...REAL_FILES.contentFiles.filter(
        ({ path }) => !path.startsWith('content/exhibitions/'),
      ),
      {
        path: 'content/exhibitions/index.mdx',
        frontmatter: { title: 'Exhibitions', description: 'Long pages.' },
      },
      ...extra,
    ],
    variantFiles: REAL_FILES.variantFiles,
    exhibitionSpecimens: REAL_FILES.exhibitionSpecimens,
  })
}

test('writes a day the way a tile reads it, in UTC, so that no time zone moves the day', () => {
  // Arrange
  const published = '2026-12-05'

  // Act
  const label = publishedLabel(published)

  // Assert
  expect(label).toBe('Dec 5, 2026')
})

test('gives a tile the kind’s name, the day in words and the number of pieces, for the index and the foot of a page', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])
  const [exhibition] = catalog.exhibitions

  // Act
  const tile = exhibition ? exhibitionTile(exhibition) : undefined

  // Assert
  expect(tile).toEqual({
    id: 'five-ways',
    title: 'The five-ways exhibition',
    address: '/exhibitions/five-ways',
    art: 'waiting',
    kindLabel: 'Motion',
    publishedLabel: 'Dec 5, 2026',
    pieceCount: '2\u00a0pieces',
  })
})

test('puts the newest exhibition as the lead of the index, the next two beside it and the rest in the grid', () => {
  // Arrange
  const catalog = catalogWith([
    exhibitionFile('a-one', { published: '2026-12-05' }),
    exhibitionFile('b-two', { published: '2026-12-04' }),
    exhibitionFile('c-three', { published: '2026-12-03' }),
    exhibitionFile('d-four', { published: '2026-12-02' }),
    exhibitionFile('e-five', { published: '2026-12-01' }),
  ])

  // Act
  const view = exhibitionsIndexView(catalog)

  // Assert
  expect(view.lead?.id).toBe('a-one')
  expect(view.side.map(({ id }) => id)).toEqual(['b-two', 'c-three'])
  expect(view.rest.map(({ id }) => id)).toEqual(['d-four', 'e-five'])
})

test('has no lead and nothing beside it on an index with no exhibition, so that the page links nowhere empty', () => {
  // Arrange
  const catalog = catalogWith([])

  // Act
  const view = exhibitionsIndexView(catalog)

  // Assert
  expect(view).toEqual({ lead: undefined, side: [], rest: [] })
})

test('shows an exhibition page its kind, its day, how much there is to see and read, and the entries it touches linked through the catalog', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const view = exhibitionPageView(catalog, '/exhibitions/five-ways', null)

  // Assert
  expect(view.kindLabel).toBe('Motion')
  expect(view.publishedLabel).toBe('Dec 5, 2026')
  expect(view.facts).toEqual([
    '2\u00a0pieces',
    '2\u00a0entries',
    '3\u00a0sources',
  ])
  expect(view.factsLine).toBe(
    'Dec 5, 2026 · 2\u00a0pieces · 2\u00a0entries · 3\u00a0sources',
  )
  expect(view.touchedEntries.map(({ address }) => address)).toEqual([
    '/atlas/components/spinner',
    '/atlas/components/skeleton',
  ])
  expect(view.touchedCount).toBe('2 entries')
  expect(view.sourceSection).toMatchObject({
    heading: 'Read',
    id: 'read',
    count: '3 sources',
  })
})

test('offers the foot of an exhibition page the other exhibitions and never the page itself', () => {
  // Arrange
  const catalog = catalogWith([
    exhibitionFile('a-one', { published: '2026-12-05' }),
    exhibitionFile('b-two', { published: '2026-12-04' }),
  ])

  // Act
  const view = exhibitionPageView(catalog, '/exhibitions/a-one', null)

  // Assert
  expect(view.keepLooking.map(({ id }) => id)).toEqual(['b-two'])
})

test('points "Report a problem" at a new issue that names the exhibition and its page', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const view = exhibitionPageView(
    catalog,
    '/exhibitions/five-ways',
    'https://design-world.example',
  )

  // Assert
  expect(view.reportProblemAddress).toContain(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20The%20five-ways%20exhibition',
  )
  expect(decodeURIComponent(view.reportProblemAddress)).toContain(
    'Page: https://design-world.example/exhibitions/five-ways',
  )
})

test('refuses the exhibition tag on a page that is no exhibition’s, naming the address', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const read = (): unknown =>
    exhibitionPageView(catalog, '/atlas/components/spinner', null)

  // Assert
  expect(read).toThrow(
    "<ExhibitionPage> is on /atlas/components/spinner, which is no exhibition's page.",
  )
})

test('numbers a piece among its exhibition’s pieces and gives it the anchor its id makes', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const second = exhibitionPieceView(
    catalog,
    '/exhibitions/five-ways',
    'five-ways--second',
  )

  // Assert
  expect(second.position).toBe('Piece 2 of 2')
  expect(second.anchor).toBe('five-ways--second')
  expect(second.piece.title).toBe('Second piece')
})

test('refuses a piece the exhibition’s frontmatter does not hold, so that an article cannot place one that does not run', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const read = (): unknown =>
    exhibitionPieceView(catalog, '/exhibitions/five-ways', 'five-ways--third')

  // Assert
  expect(read).toThrow(
    '<ExhibitionPiece id="five-ways--third" /> is in content/exhibitions/five-ways.mdx, which has no piece with that id under pieces.',
  )
})

test('refuses the piece tag on a page that is no exhibition’s', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const read = (): unknown =>
    exhibitionPieceView(catalog, '/decisions/anything', 'five-ways--first')

  // Assert
  expect(read).toThrow(
    "<ExhibitionPiece> is on /decisions/anything, which is no exhibition's page.",
  )
})
