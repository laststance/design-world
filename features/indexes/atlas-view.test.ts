import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import {
  buildCatalog,
  loadCatalog,
  readFrontmatter,
  shownEntries,
} from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import {
  ATLAS_DESCRIPTION,
  ATLAS_TITLE,
  atlasOpening,
  atlasTiles,
  coverOf,
  SYSTEMS_COVER_VARIANT_ID,
} from './atlas-view.ts'

// The test files sit in features/indexes/, two levels under the project root
const PROJECT_ROOT = join(import.meta.dirname, '..', '..')

/** An entry of an area as its file reads. */
function entryFile(id: string, title: string, area: string): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/${area}/${id}.mdx`,
    frontmatter: {
      title,
      description: `A ${title.toLowerCase()} is a part of an interface.`,
      type: 'term',
      mode: 'wide',
      area,
      otherNames: [],
      describedAs,
      describedAsJa,
      notTheSameAs: [],
      usedFor:
        'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      checks: ['One.', 'Two.', 'Three.'],
      read: [],
      see: [],
      search: {
        keywords: deriveSearchKeywords([], describedAs, describedAsJa),
      },
    },
  }
}

/** The index pages the two areas need. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
  { path: 'content/atlas/layout/index.mdx', frontmatter: { title: 'Layout' } },
]

/** A variant file of an entry, set apart by what the test names. */
function variantFile(
  id: string,
  entry: string,
  settings: Readonly<Record<string, unknown>> = {},
  hasStill = true,
): VariantFile {
  return {
    path: `variants/${entry}/${id}.json`,
    hasStill,
    data: {
      id,
      entry,
      title: 'States',
      origin: 'original',
      credit: 'Made for this site, December 2026',
      added: '2026-12-05',
      keptBecause: 'It shows the part in its states.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: `${entry}/States.tsx`,
      ...settings,
    },
  }
}

test('the Atlas index says the title and the description of content/atlas/index.mdx, so that the page and its Markdown copy agree', () => {
  // Arrange
  const text = readFileSync(
    join(PROJECT_ROOT, 'content', 'atlas', 'index.mdx'),
    'utf8',
  )

  // Act
  const frontmatter = readFrontmatter('content/atlas/index.mdx', text)

  // Assert
  expect(frontmatter.description).toBe(
    'The patterns of interface design, one entry for each, grouped into areas.',
  )
  expect(ATLAS_DESCRIPTION).toBe(frontmatter.description)
  expect([frontmatter.title, ATLAS_TITLE]).toEqual(['Atlas', 'Atlas'])
})

test('stands the area on the still of its entry with the most variants, the first of them that has a still', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('button', 'Button', 'components'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('button--only', 'button'),
      variantFile('drawer--first', 'drawer', { position: 1 }, false),
      variantFile('drawer--second', 'drawer', { position: 2 }),
      variantFile('drawer--third', 'drawer', { position: 3 }),
    ],
  })

  // Act
  const cover = coverOf(catalog, shownEntries(catalog, 'components'))

  // Assert
  expect([cover?.entry.id, cover?.variant.id]).toEqual([
    'drawer',
    'drawer--second',
  ])
})

test('prefers a wide still to a phone’s upright one, which would stand small in a wide tile', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [
      variantFile('drawer--phone', 'drawer', {
        platform: 'mobile',
        position: 1,
      }),
      variantFile('drawer--wide', 'drawer', { position: 2 }),
    ],
  })

  // Act
  const cover = coverOf(catalog, shownEntries(catalog, 'components'))

  // Assert
  expect(cover?.variant.id).toBe('drawer--wide')
})

test('stands the area on the variant marked areaCover, even where another entry has more variants', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('button', 'Button', 'components'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('button--only', 'button', { areaCover: true }),
      variantFile('drawer--first', 'drawer', { position: 1 }),
      variantFile('drawer--second', 'drawer', { position: 2 }),
      variantFile('drawer--third', 'drawer', { position: 3 }),
    ],
  })

  // Act
  const cover = coverOf(catalog, shownEntries(catalog, 'components'))

  // Assert
  expect([cover?.entry.id, cover?.variant.id]).toEqual([
    'button',
    'button--only',
  ])
})

test('stands the area on the first marked variant by entry title when two entries of the area carry a mark, so that every run gives the same cover', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components'),
      entryFile('button', 'Button', 'components'),
    ],
    variantFiles: [
      variantFile('drawer--marked', 'drawer', { areaCover: true }),
      variantFile('button--marked', 'button', { areaCover: true }),
    ],
  })

  // Act
  const cover = coverOf(catalog, shownEntries(catalog, 'components'))

  // Assert
  expect(cover?.variant.id).toBe('button--marked')
})

test('stands the area on the marked variant that comes first in its entry when two variants of one entry carry a mark', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [
      variantFile('drawer--later', 'drawer', { position: 2, areaCover: true }),
      variantFile('drawer--earlier', 'drawer', {
        position: 1,
        areaCover: true,
      }),
    ],
  })

  // Act
  const cover = coverOf(catalog, shownEntries(catalog, 'components'))

  // Assert
  expect(cover?.variant.id).toBe('drawer--earlier')
})

test('passes over a mark on a variant with no still and on a phone’s variant, and falls back to the entry with the most variants', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('button', 'Button', 'components'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('button--no-still', 'button', { areaCover: true }, false),
      variantFile('drawer--phone', 'drawer', {
        areaCover: true,
        platform: 'mobile',
        position: 1,
      }),
      variantFile('drawer--wide', 'drawer', { position: 2 }),
    ],
  })

  // Act
  const cover = coverOf(catalog, shownEntries(catalog, 'components'))

  // Assert
  expect([cover?.entry.id, cover?.variant.id]).toEqual([
    'drawer',
    'drawer--wide',
  ])
})

test('draws the tile’s picture from the marked variant of each area', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('grid', 'Grid', 'layout'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('grid--plain', 'grid', { position: 1 }),
      variantFile('grid--marked', 'grid', { position: 2, areaCover: true }),
      variantFile('drawer--states', 'drawer'),
    ],
  })

  // Act
  const stills = atlasTiles(catalog).map((tile) => [tile.id, tile.cover?.still])

  // Assert
  expect(stills).toEqual([
    ['components', '/stills/drawer--states.png'],
    ['layout', '/stills/grid--marked.png'],
  ])
})

test('gives the tile’s picture the style of the marked variant’s crop, and none to a cover that is shown whole', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('grid', 'Grid', 'layout'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('grid--marked', 'grid', {
        areaCover: true,
        areaCrop: { x: 256, y: 144, width: 512 },
      }),
      variantFile('drawer--states', 'drawer'),
    ],
  })

  // Act
  const styles = atlasTiles(catalog).map((tile) => [tile.id, tile.coverStyle])

  // Assert
  expect(styles).toEqual([
    ['components', ''],
    ['layout', '--crop-zoom:2;--crop-left:0.5;--crop-top:0.28125'],
  ])
})

test('gives an area whose entries have no still no picture, and still a tile with its name, count and sentence', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [variantFile('drawer--states', 'drawer', {}, false)],
  })

  // Act
  const [tile] = atlasTiles(catalog)

  // Assert
  expect(tile).toMatchObject({
    id: 'components',
    label: 'Components',
    count: '1 entry',
    cover: null,
  })
})

test('makes one tile for each live area in the Atlas order, the first ones loading their picture at once', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('grid', 'Grid', 'layout'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('grid--twelve', 'grid'),
      variantFile('drawer--states', 'drawer'),
    ],
  })

  // Act
  const tiles = atlasTiles(catalog).map((tile) => [
    tile.id,
    tile.cover?.title,
    tile.cover?.loading,
  ])

  // Assert
  expect(tiles).toEqual([
    ['components', 'Drawer · States', 'eager'],
    ['layout', 'Grid · States', 'eager'],
  ])
})

test('opens with the count of entries and areas and the link to every entry by name, which stands only while an entry is published', () => {
  // Arrange
  const withEntries = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [],
  })
  const withoutEntries = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const opened = atlasOpening(withEntries)
  const empty = atlasOpening(withoutEntries)

  // Assert
  expect(opened).toEqual({
    counts: '1 entry in 1 area',
    mainAction: { label: 'Browse all entries', address: '/atlas/a-z' },
  })
  expect(empty).toEqual({ counts: null, mainAction: null })
})

test('gives each Atlas tile balanced twelve-column spans for three-wide and four-wide grids', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('grid', 'Grid', 'layout'),
      entryFile('drawer', 'Drawer', 'components'),
    ],
    variantFiles: [
      variantFile('grid--twelve', 'grid'),
      variantFile('drawer--states', 'drawer'),
    ],
  })

  // Act
  const styles = atlasTiles(catalog).map((tile) => tile.tileStyle)

  // Assert
  expect(styles).toEqual([
    '--span-3: 6; --span-4: 6',
    '--span-3: 6; --span-4: 6',
  ])
})

/** A system as its file reads, which makes the systems' index live. */
const SYSTEM_FILE: ContentFile = {
  path: 'content/systems/primer.mdx',
  frontmatter: {
    title: 'Primer',
    description: 'The design system of a code host.',
    type: 'system',
    maker: 'A code host',
    whatItIs: 'Guidelines, components and tools for building an interface.',
    servesWhom: 'Designers and engineers who build for the web.',
    principles: [
      { name: 'Clarity', says: 'Say one thing at a time.' },
      { name: 'Craft', says: 'Finish the details.' },
      { name: 'Care', says: 'Build for everyone.' },
    ],
    tokens: [
      { name: 'base', says: 'The raw values.' },
      { name: 'functional', says: 'The roles.' },
      { name: 'component', says: 'The parts.' },
    ],
    read: [
      {
        title: 'Primer',
        url: 'https://primer.example/',
        publisher: 'Primer',
        kind: 'Website',
        lookFor: 'the sections',
      },
      {
        title: 'Tokens',
        url: 'https://primer.example/tokens',
        publisher: 'Primer',
        kind: 'Guidelines',
        lookFor: 'the token names',
      },
    ],
  },
}

test('stands Systems last on the Atlas while a system is published: its name, the number of systems, its sentence, a link to the systems’ index and the crop of the cover’s still', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components'),
      entryFile('color-token', 'Token', 'layout'),
      SYSTEM_FILE,
    ],
    variantFiles: [
      variantFile('drawer--states', 'drawer'),
      variantFile('color-token--accent', 'color-token', {
        areaCrop: { x: 524, y: 156, width: 352 },
      }),
    ],
  })

  // Act
  const systems = atlasTiles(catalog).at(-1)

  // Assert
  expect(systems).toMatchObject({
    id: 'systems',
    label: 'Systems',
    address: '/systems',
    description: 'The design systems, one page for each.',
    count: '1 system',
    titleStyle: '',
    coverStyle: '--crop-zoom:2.90909;--crop-left:1.48864;--crop-top:0.44318',
  })
  expect(systems?.cover?.address).toBe(
    '/atlas/layout/color-token?variant=color-token--accent',
  )
})

test('draws no Systems tile while no system is published, so that the Atlas links no empty page', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [variantFile('drawer--states', 'drawer')],
  })

  // Act
  const ids = atlasTiles(catalog).map((tile) => tile.id)

  // Assert
  expect(ids).toEqual(['components'])
})

test('lays out the Systems tile with the areas: three tiles stand in one row at both widths, the wider rows first', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('grid', 'Grid', 'layout'),
      entryFile('drawer', 'Drawer', 'components'),
      SYSTEM_FILE,
    ],
    variantFiles: [],
  })

  // Act
  const styles = atlasTiles(catalog).map((tile) => [tile.id, tile.tileStyle])

  // Assert
  expect(styles).toEqual([
    ['components', '--span-3: 4; --span-4: 4'],
    ['layout', '--span-3: 4; --span-4: 4'],
    ['systems', '--span-3: 4; --span-4: 4'],
  ])
})

test('the Systems tile of the real catalog stands last, counts every system and shows a crop of the published color token’s still, its three tiers on the dark ground (#814)', () => {
  // Arrange
  const catalog = loadCatalog()

  // Act
  const systems = atlasTiles(catalog).at(-1)
  const cover = catalog.variants.find(
    (variant) => variant.id === SYSTEMS_COVER_VARIANT_ID,
  )

  // Assert
  expect(SYSTEMS_COVER_VARIANT_ID).toBe('color-token--accent')
  expect([cover?.hasStill, cover?.areaCrop]).toEqual([
    true,
    { x: 524, y: 156, width: 352 },
  ])
  expect([systems?.label, systems?.count, systems?.cover?.still]).toEqual([
    'Systems',
    '8 systems',
    '/stills/color-token--accent.png',
  ])
})
