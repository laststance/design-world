import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { metaPartGroups, variantsIndexView } from './variants-index-view.ts'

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

/** A variant file with the keys the tests set apart. */
function variantFile(
  id: string,
  entry: string,
  settings: Readonly<Record<string, unknown>>,
  hasStill = true,
): VariantFile {
  return {
    path: `variants/${entry}/${id}.json`,
    hasStill,
    data: {
      id,
      entry,
      title: 'Overlay',
      origin: 'original',
      credit: 'Made for this site, December 2026',
      added: '2026-12-05',
      keptBecause: 'The page stays in view but dimmed.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: `${entry}/Overlay.tsx`,
      ...settings,
    },
  }
}

test('makes one tile for each variant, the newest first, each leading to its entry on that variant', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components'),
      entryFile('grid', 'Grid', 'layout'),
    ],
    variantFiles: [
      variantFile('drawer--overlay', 'drawer', { added: '2026-12-02' }),
      variantFile('grid--twelve', 'grid', {
        added: '2026-12-05',
        title: 'Twelve',
      }),
    ],
  })

  // Act
  const tiles = variantsIndexView(catalog).tiles.map((tile) => [
    tile.id,
    tile.address,
  ])

  // Assert
  expect(tiles).toEqual([
    ['grid--twelve', '/atlas/layout/grid?variant=grid--twelve'],
    ['drawer--overlay', '/atlas/components/drawer?variant=drawer--overlay'],
  ])
})

test('names a tile by its entry and its variant, apart as two lines and together as one string, and gives it one meta line of the area, the origin and the platform', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [variantFile('drawer--overlay', 'drawer', {})],
  })

  // Act
  const [tile] = variantsIndexView(catalog).tiles

  // Assert
  expect([
    tile?.title,
    tile?.entryTitle,
    tile?.variantTitle,
    tile?.meta,
  ]).toEqual([
    'Drawer · Overlay',
    'Drawer',
    'Overlay',
    'Components · original · web',
  ])
})

// protects=a reader of /variants sees the order the page names, the newest first (the reviews' pr554-dr-101, pr554-wd-101,
// pr554-mi-101: no tile showed its day, and the next day's tiles started at A again with nothing to say why);
// fails_when=a tile carries no day, another day than its variant's, or a day written otherwise than the Decisions index
// writes one; no_claim=that the page shows it, which `tests/site/variants-index.spec.ts` reads
test('gives each tile the day its variant was added, as the Decisions index writes a day, beside the day for a machine', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components'),
      entryFile('grid', 'Grid', 'layout'),
    ],
    variantFiles: [
      variantFile('drawer--overlay', 'drawer', { added: '2026-11-30' }),
      variantFile('grid--twelve', 'grid', {
        added: '2026-12-06',
        title: 'Twelve',
      }),
    ],
  })

  // Act
  const days = variantsIndexView(catalog).tiles.map((tile) => [
    tile.id,
    tile.day,
    tile.dayLabel,
  ])

  // Assert
  expect(days).toEqual([
    ['grid--twelve', '2026-12-06', 'Dec 6, 2026'],
    ['drawer--overlay', '2026-11-30', 'Nov 30, 2026'],
  ])
})

test('gives the meta line as its three parts, the area, the origin and the platform, so that the page can wrap it between parts', () => {
  // Arrange
  const trial = {
    origin: 'trial',
    sourceHash: 'a'.repeat(64),
    credit: 'Tried in a session, November 2026',
    chosen: true,
    platform: 'mobile',
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [variantFile('drawer--chosen', 'drawer', trial)],
  })

  // Act
  const [tile] = variantsIndexView(catalog).tiles

  // Assert
  expect(tile?.metaParts).toEqual(['Components', 'trial, chosen', 'mobile'])
  expect(tile?.meta).toBe('Components · trial, chosen · mobile')
})

test('marks a trial that was chosen on its meta line, and no other variant', () => {
  // Arrange
  const trial = {
    origin: 'trial',
    sourceHash: 'a'.repeat(64),
    credit: 'Tried in a session, November 2026',
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [
      variantFile('drawer--chosen', 'drawer', {
        ...trial,
        chosen: true,
        added: '2026-12-05',
      }),
      variantFile('drawer--other', 'drawer', {
        ...trial,
        chosen: false,
        added: '2026-12-04',
      }),
    ],
  })

  // Act
  const metas = variantsIndexView(catalog).tiles.map((tile) => tile.meta)

  // Assert
  expect(metas).toEqual([
    'Components · trial, chosen · web',
    'Components · trial · web',
  ])
})

test('gives a phone variant the size of a phone’s still, any other the size of a laptop window’s, and the address of the still only where it has one', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [
      variantFile('drawer--phone', 'drawer', {
        platform: 'mobile',
        added: '2026-12-05',
      }),
      variantFile('drawer--window', 'drawer', { added: '2026-12-04' }, false),
    ],
  })

  // Act
  const tiles = variantsIndexView(catalog).tiles.map((tile) => [
    tile.still,
    tile.stillWidth,
    tile.stillHeight,
  ])

  // Assert
  expect(tiles).toEqual([
    ['/stills/drawer--phone.png', 390, 844],
    [null, 1024, 576],
  ])
})

test('loads the pictures of the first eight tiles at once and the rest as the page scrolls', () => {
  // Arrange
  const ids = Array.from({ length: 10 }, (_, index) => `drawer--v${index}`)
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: ids.map((id) => variantFile(id, 'drawer', {})),
  })

  // Act
  const loadings = variantsIndexView(catalog).tiles.map((tile) => tile.loading)

  // Assert
  expect(loadings).toEqual([
    ...Array.from({ length: 8 }, () => 'eager'),
    'lazy',
    'lazy',
  ])
})

test('offers only the values a variant has, in the order of the schema, with the number of entries the variants belong to', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components'),
      entryFile('grid', 'Grid', 'layout'),
    ],
    variantFiles: [
      variantFile('grid--twelve', 'grid', { platform: 'desktop' }),
      variantFile('drawer--overlay', 'drawer', {}),
      variantFile('drawer--push', 'drawer', {}),
    ],
  })

  // Act
  const view = variantsIndexView(catalog)

  // Assert
  expect([
    view.options.origin.map((option) => option.value),
    view.options.platform.map((option) => option.label),
    view.options.area.map((option) => option.label),
    view.entryCount,
  ]).toEqual([['original'], ['Web', 'Desktop'], ['Components', 'Layout'], 2])
})

test('gives the filters each tile’s origin, platform and area in the order of the tiles', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('grid', 'Grid', 'layout')],
    variantFiles: [
      variantFile('grid--twelve', 'grid', { platform: 'desktop' }),
    ],
  })

  // Act
  const { facets } = variantsIndexView(catalog)

  // Assert
  expect(facets).toEqual([
    { origin: 'original', platform: 'desktop', area: 'layout' },
  ])
})

test('has no tile and no option while no variant is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer', 'components')],
    variantFiles: [],
  })

  // Act
  const view = variantsIndexView(catalog)

  // Assert
  expect([view.tiles, view.options.origin, view.entryCount]).toEqual([
    [],
    [],
    0,
  ])
})

test('keeps the trailing origin and platform pair together so a narrow tile never strands the platform word alone', () => {
  // Arrange
  const threeParts = ['Navigation & IA', 'original', 'web']
  const singlePart = ['Components']

  // Act
  const grouped = metaPartGroups(threeParts)
  const ungrouped = metaPartGroups(singlePart)

  // Assert
  expect(grouped).toEqual({
    head: ['Navigation & IA'],
    tail: ['original', 'web'],
  })
  expect(ungrouped).toEqual({ head: ['Components'], tail: [] })
})
