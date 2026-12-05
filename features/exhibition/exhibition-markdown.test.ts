import { expect, test } from 'vitest'

import { buildCatalog, readCatalogFiles } from '../../lib/catalog.ts'
import type { Catalog, ContentFile, Exhibition } from '../../lib/catalog.ts'

import {
  exhibitionMarkdown,
  exhibitionPageMarkdown,
  exhibitionPieceMarkdown,
  exhibitionPieceText,
  exhibitionsIndexMarkdown,
  exhibitionsList,
} from './exhibition-markdown.ts'

/** The content the site holds today: the entries the fixtures name, and the exhibitions the serializers read. */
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
        lookFor: 'the first thing',
      },
      {
        title: 'B source',
        url: 'https://example.com/b',
        publisher: 'Example',
        kind: 'Guidelines',
        lookFor: 'the second thing',
      },
      {
        title: 'C source',
        url: 'https://example.com/c',
        publisher: 'Example',
        kind: 'Reference',
        lookFor: 'the third thing',
      },
    ],
  },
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

/**
 * Gives the one exhibition of the fixtures.
 *
 * @param catalog - A catalog that holds it.
 * @returns The exhibition.
 */
function theExhibition(catalog: Catalog): Exhibition {
  const [exhibition] = catalog.exhibitions
  // A fixture without its exhibition is a fault of the test
  if (exhibition === undefined) {
    throw new Error('The fixture catalog holds no exhibition.')
  }
  return exhibition
}

test('writes an exhibition as Markdown: its sentence, its kind and day, its article, the entries it touches with a link each, and the sources with what to look for', () => {
  // Arrange
  const catalog = catalogWith([EXHIBITION_FILE])

  // Act
  const markdown = exhibitionMarkdown(
    catalog,
    theExhibition(catalog),
    'The article.',
  ).split('\n\n')

  // Assert
  expect(markdown[0]).toBe('A short exhibition.')
  expect(markdown[1]).toBe('Kind: Motion. Published Dec 5, 2026.')
  expect(markdown[2]).toBe('The article.')
  expect(markdown[3]).toBe('## In the Atlas')
  expect(markdown[4]).toContain('- [Spinner](/atlas/components/spinner): ')
  expect(markdown[5]).toBe('## Read')
  expect(markdown[6]).toBe(
    [
      '- [A source](https://example.com/a) (Example, Article). Look for: the first thing.',
      '- [B source](https://example.com/b) (Example, Guidelines). Look for: the second thing.',
      '- [C source](https://example.com/c) (Example, Reference). Look for: the third thing.',
    ].join('\n'),
  )
})

test('writes the addresses of the entries absolute when the site has a base address', () => {
  // Arrange
  const catalog = catalogWith([EXHIBITION_FILE])

  // Act
  const markdown = exhibitionMarkdown(
    catalog,
    theExhibition(catalog),
    'The article.',
    'https://design-world.example',
  )

  // Assert
  expect(markdown).toContain(
    '[Spinner](https://design-world.example/atlas/components/spinner)',
  )
})

test('writes a piece as words, with what it shows and what to do with it, since the piece itself runs as a script', () => {
  // Arrange
  const catalog = catalogWith([EXHIBITION_FILE])

  // Act
  const text = exhibitionPieceText(theExhibition(catalog), 'five-ways--first')

  // Assert
  expect(text).toBe(
    [
      '### First piece',
      'What the piece shows. The piece runs on the page as a script.',
      'Try: Press the button.',
    ].join('\n\n'),
  )
})

test('refuses a piece the exhibition does not hold when it writes the copy', () => {
  // Arrange
  const catalog = catalogWith([EXHIBITION_FILE])

  // Act
  const write = (): string =>
    exhibitionPieceText(theExhibition(catalog), 'five-ways--missing')

  // Assert
  expect(write).toThrow(
    '<ExhibitionPiece id="five-ways--missing" /> is in content/exhibitions/five-ways.mdx, which has no piece with that id under pieces.',
  )
})

test('writes the index of the exhibitions as a list of links with the kind, the day and the number of pieces', () => {
  // Arrange
  const catalog = catalogWith([EXHIBITION_FILE])

  // Act
  const list = exhibitionsList(catalog)

  // Assert
  expect(list).toBe(
    '- [Five ways](/exhibitions/five-ways): Motion, Dec 5, 2026, 1 piece',
  )
})

test('says that nothing is published yet where the index has no exhibition', () => {
  // Arrange
  const catalog = catalogWith([])

  // Act
  const list = exhibitionsList(catalog)

  // Assert
  expect(list).toBe('Nothing is published yet.')
})

test('serializes the exhibition tag of a real page from its title, with the article inside it and no component tag', () => {
  // Arrange
  const context = {
    frontmatter: { title: 'Five ways to wait' },
    children: 'The article of the page.',
  }

  // Act
  const markdown = exhibitionPageMarkdown(context)

  // Assert
  expect(markdown).toContain('The article of the page.')
  expect(markdown).toContain('## In the Atlas')
  expect(markdown).not.toContain('<Exhibition')
})

test('refuses the exhibition tag on a page whose title is no exhibition’s', () => {
  // Arrange
  const context = { frontmatter: { title: 'Spinner' }, children: '' }

  // Act
  const write = (): string => exhibitionPageMarkdown(context)

  // Assert
  expect(write).toThrow(
    '<ExhibitionPage> is on a page titled "Spinner", which is no exhibition.',
  )
})

test('serializes a piece tag of a real page by the id the tag names', () => {
  // Arrange
  const context = {
    frontmatter: { title: 'Five ways to wait' },
    props: { id: 'five-ways-to-wait--five' },
  }

  // Act
  const markdown = exhibitionPieceMarkdown(context)

  // Assert
  expect(markdown.split('\n')[0]).toBe('### Five ways to wait, one button each')
})

test('refuses a piece tag that names no id', () => {
  // Arrange
  const context = {
    frontmatter: { title: 'Five ways to wait' },
    props: {},
  }

  // Act
  const write = (): string => exhibitionPieceMarkdown(context)

  // Assert
  expect(write).toThrow('has no id: write the id of one of its pieces')
})

test('serializes the index tag of the real exhibitions as a list that links each exhibition’s page', () => {
  // Arrange
  const address = '(/exhibitions/five-ways-to-wait)'

  // Act
  const markdown = exhibitionsIndexMarkdown()

  // Assert
  expect(markdown).toContain(address)
  expect(markdown).not.toContain('<ExhibitionsIndex')
})
