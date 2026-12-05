import { expect, test } from 'vitest'

import {
  buildCatalog,
  CatalogError,
  entriesOfExhibition,
  exhibitionAddress,
  exhibitionAtAddress,
  exhibitionTitled,
  isLive,
  readCatalogFiles,
  shownExhibitions,
  specimenFileOfPiece,
  unpublishedIndexPages,
} from './catalog.ts'
import type { ContentFile } from './catalog.ts'

/** The content the site holds today: the entries the fixtures name, and the index page of the exhibitions. */
const REAL_FILES = readCatalogFiles(process.cwd())

/** The index page of the exhibitions, as its file reads. */
const INDEX_FILE: ContentFile = {
  path: 'content/exhibitions/index.mdx',
  frontmatter: {
    title: 'Exhibitions',
    hidden: true,
    description: 'Long pages.',
  },
}

/** The source every fixture names: the schema asks for three, each written whole. */
const SOURCE = {
  title: 'A source',
  url: 'https://example.com/a',
  publisher: 'Example',
  kind: 'Article',
  lookFor: 'the thing to look for',
}

/**
 * Writes a piece as an exhibition's frontmatter holds it.
 *
 * @param id - The piece's id.
 * @param specimen - The piece's file under `specimens/`.
 * @returns The piece.
 */
function pieceOf(
  id: string,
  specimen = 'exhibitions/waiting/Five.tsx',
): Record<string, string> {
  return {
    id,
    title: 'First piece',
    specimen,
    summary: 'What the piece shows.',
    tryThis: 'Press the button.',
  }
}

/**
 * Writes an exhibition's page file as the catalog reads it, with the keys a valid one has; a test replaces the keys
 * it is about.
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
      pieces: [pieceOf(`${slug}--first`)],
      entries: ['spinner', 'skeleton'],
      read: [SOURCE, SOURCE, SOURCE],
      ...overrides,
    },
  }
}

/**
 * Builds a catalog from the real content plus the files given, so that a fixture can name real entries and real
 * specimen files.
 *
 * @param extra - The page files to add.
 * @param isIndexThere - Whether to add the exhibitions' index page.
 * @returns The catalog.
 */
function catalogWith(extra: readonly ContentFile[], isIndexThere = true) {
  return buildCatalog({
    contentFiles: [
      ...REAL_FILES.contentFiles.filter(
        ({ path }) => !path.startsWith('content/exhibitions/'),
      ),
      ...(isIndexThere ? [INDEX_FILE] : []),
      ...extra,
    ],
    variantFiles: REAL_FILES.variantFiles,
    exhibitionSpecimens: REAL_FILES.exhibitionSpecimens,
  })
}

/**
 * Builds a catalog that is meant to fail, and gives the lines of its error.
 *
 * @param extra - The page files to add.
 * @param isIndexThere - Whether to add the exhibitions' index page.
 * @returns The problems the error lists, one string for each.
 */
function problemsOf(
  extra: readonly ContentFile[],
  isIndexThere = true,
): string[] {
  try {
    catalogWith(extra, isIndexThere)
  } catch (error) {
    // Only the catalog's own error lists problems; any other is a fault of the test
    if (error instanceof CatalogError) {
      return error.problems.map(
        ({ code, file, key, message }) =>
          `${file}, ${key}: ${message} (${code})`,
      )
    }
    throw error
  }
  return []
}

test('reads an exhibition at content/exhibitions/<slug>.mdx: its address, its kind, its day, its pieces and the entries it touches', () => {
  // Arrange
  const file = exhibitionFile('five-ways')

  // Act
  const [exhibition] = catalogWith([file]).exhibitions

  // Assert
  expect(exhibition).toMatchObject({
    id: 'five-ways',
    address: '/exhibitions/five-ways',
    file: 'content/exhibitions/five-ways.mdx',
    title: 'The five-ways exhibition',
    kind: 'motion',
    published: '2026-12-05',
    art: 'waiting',
    entries: ['spinner', 'skeleton'],
  })
  expect(exhibition?.pieces.map(({ id }) => id)).toEqual(['five-ways--first'])
})

test('lists the exhibitions newest first, and by title for the same day', () => {
  // Arrange
  const files = [
    exhibitionFile('old-one', { published: '2026-10-30' }),
    exhibitionFile('new-one', { published: '2026-12-05' }),
    exhibitionFile('also-new', { published: '2026-12-05' }),
  ]

  // Act
  const ids = shownExhibitions(catalogWith(files)).map(({ id }) => id)

  // Assert
  expect(ids).toEqual(['also-new', 'new-one', 'old-one'])
})

test('makes the Exhibitions section live while the site holds an exhibition, and not before', () => {
  // Arrange
  const withExhibition = catalogWith([exhibitionFile('five-ways')])
  const withoutExhibition = catalogWith([], false)

  // Act
  const live = isLive(withExhibition, '/exhibitions')
  const empty = isLive(withoutExhibition, '/exhibitions')

  // Assert
  expect(live).toBe(true)
  expect(empty).toBe(false)
})

test('leaves the exhibitions index out of a build that holds no exhibition, and keeps it in one that does', () => {
  // Arrange
  const withExhibition = catalogWith([exhibitionFile('five-ways')])
  const withoutExhibition = catalogWith([], false)

  // Act
  const left = unpublishedIndexPages(withoutExhibition)
  const kept = unpublishedIndexPages(withExhibition)

  // Assert
  expect(left).toContain('exhibitions/index.{md,mdx}')
  expect(kept).not.toContain('exhibitions/index.{md,mdx}')
})

test('finds an exhibition by its address, ignoring a trailing slash, a query and a fragment, and by its title', () => {
  // Arrange
  const catalog = catalogWith([exhibitionFile('five-ways')])

  // Act
  const byAddress = exhibitionAtAddress(
    catalog,
    '/exhibitions/five-ways/?x=1#top',
  )
  const byTitle = exhibitionTitled(catalog, 'The five-ways exhibition')
  const unknown = exhibitionAtAddress(catalog, '/exhibitions/nothing')

  // Assert
  expect(byAddress?.id).toBe('five-ways')
  expect(byTitle?.id).toBe('five-ways')
  expect(unknown).toBeUndefined()
})

test('links the entries an exhibition touches through the catalog, in the order it names them', () => {
  // Arrange
  const catalog = catalogWith([
    exhibitionFile('five-ways', { entries: ['skeleton', 'spinner'] }),
  ])
  const [exhibition] = catalog.exhibitions

  // Act
  const addresses = exhibition
    ? entriesOfExhibition(catalog, exhibition).map(({ address }) => address)
    : []

  // Assert
  expect(addresses).toEqual([
    '/atlas/components/skeleton',
    '/atlas/components/spinner',
  ])
})

test('writes the address of an exhibition and the path of a piece’s file the one way', () => {
  // Arrange
  const slug = 'five-ways'
  const piece = { specimen: 'exhibitions/waiting/Five.tsx' }

  // Act
  const address = exhibitionAddress(slug)
  const file = specimenFileOfPiece(piece)

  // Assert
  expect(address).toBe('/exhibitions/five-ways')
  expect(file).toBe('specimens/exhibitions/waiting/Five.tsx')
})

test('fails on a page with type: exhibition that is not at content/exhibitions/<slug>.mdx, naming the file', () => {
  // Arrange
  const misplaced: ContentFile = {
    ...exhibitionFile('five-ways'),
    path: 'content/atlas/motion/five-ways.mdx',
  }

  // Act
  const problems = problemsOf([misplaced])

  // Assert
  expect(problems).toContain(
    "content/atlas/motion/five-ways.mdx, type: a page with type: exhibition lives at content/exhibitions/<slug>.mdx, its file name the exhibition's id: lowercase words joined by single hyphens. (DW1901)",
  )
})

test('fails on a page in the exhibitions’ folder that is no exhibition, which Blume would publish as it is', () => {
  // Arrange
  const notes: ContentFile = {
    path: 'content/exhibitions/notes.mdx',
    frontmatter: { title: 'Notes', description: 'Notes.' },
  }

  // Act
  const problems = problemsOf([notes])

  // Assert
  expect(problems).toEqual([
    "content/exhibitions/notes.mdx, type: is missing: a page in the exhibitions' folder is an exhibition, and only type: exhibition has its keys checked. (DW1902)",
  ])
})

test('fails on two exhibitions with one title, which the Markdown copy cannot tell apart', () => {
  // Arrange
  const first = exhibitionFile('one-way', { title: 'The same title' })
  const second = exhibitionFile('two-ways', { title: 'The same title' })

  // Act
  const problems = problemsOf([first, second])

  // Assert
  expect(problems).toEqual([
    'content/exhibitions/two-ways.mdx, title: "The same title" is also the title of content/exhibitions/one-way.mdx; exhibition titles are unique. (DW1903)',
  ])
})

test('fails on an entry that does not exist and on an entry named twice, each at its place in the list', () => {
  // Arrange
  const file = exhibitionFile('five-ways', {
    entries: ['spinner', 'no-such-entry', 'spinner'],
  })

  // Act
  const problems = problemsOf([file])

  // Assert
  expect(problems).toEqual([
    'content/exhibitions/five-ways.mdx, entries[1]: no entry "no-such-entry" exists: an entry id is the name of its file under content/atlas/<area>/. (DW1904)',
    'content/exhibitions/five-ways.mdx, entries[2]: is "spinner" again: an exhibition names each entry once. (DW1904)',
  ])
})

test('fails on a piece id that does not start with its exhibition, and on a piece id another exhibition has', () => {
  // Arrange
  const wrongPrefix = exhibitionFile('five-ways', {
    pieces: [pieceOf('other-name--first')],
  })
  const taken = exhibitionFile('two-ways', {
    pieces: [pieceOf('one-way--first')],
  })

  // Act
  const problems = problemsOf([wrongPrefix, exhibitionFile('one-way'), taken])

  // Assert
  expect(problems).toEqual([
    'content/exhibitions/five-ways.mdx, pieces[0].id: is "other-name--first", but its exhibition is "five-ways": a piece id is the exhibition id, two hyphens and a slug. (DW1905)',
    'content/exhibitions/two-ways.mdx, pieces[0].id: is "one-way--first", but its exhibition is "two-ways": a piece id is the exhibition id, two hyphens and a slug. (DW1905)',
  ])
})

test('fails on a piece whose specimen file is not under specimens/, naming the path', () => {
  // Arrange
  const file = exhibitionFile('five-ways', {
    pieces: [pieceOf('five-ways--first', 'exhibitions/waiting/Missing.tsx')],
  })

  // Act
  const problems = problemsOf([file])

  // Assert
  expect(problems).toEqual([
    'content/exhibitions/five-ways.mdx, pieces[0].specimen: names "exhibitions/waiting/Missing.tsx", but no such file is under specimens/: write the file, or correct the path. (DW1906)',
  ])
})

test('fails when the site holds an exhibition and its index page is missing, since the top bar links to it', () => {
  // Arrange
  const file = exhibitionFile('five-ways')

  // Act
  const problems = problemsOf([file], false)

  // Assert
  expect(problems).toEqual([
    'content/exhibitions/index.mdx, (whole file): is missing, and the site links to it because the exhibitions are published: copy the index page of the exhibitions and keep its body, <ExhibitionsIndex />. (DW1907)',
  ])
})

test('fails on a missing key of an exhibition, naming the file and the key, and on an unknown kind', () => {
  // Arrange
  const withoutKind = exhibitionFile('five-ways', { kind: undefined })
  const unknownKind = exhibitionFile('five-ways', { kind: 'sound' })

  // Act
  const missing = problemsOf([withoutKind])
  const unknown = problemsOf([unknownKind])

  // Assert
  expect(missing).toHaveLength(1)
  expect(missing[0]).toContain('content/exhibitions/five-ways.mdx, kind:')
  expect(unknown).toHaveLength(1)
  expect(unknown[0]).toContain('content/exhibitions/five-ways.mdx, kind:')
})

test('fails on an exhibition with fewer than three sources', () => {
  // Arrange
  const file = exhibitionFile('five-ways', { read: [SOURCE, SOURCE] })

  // Act
  const problems = problemsOf([file])

  // Assert
  expect(problems).toHaveLength(1)
  expect(problems[0]).toContain('content/exhibitions/five-ways.mdx, read:')
})
