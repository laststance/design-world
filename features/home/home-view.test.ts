import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { buildCatalog, readFrontmatter } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import {
  HOME_LEAD,
  HOME_STILL_IDS,
  HOME_TITLE,
  homeFacts,
  homeOpening,
  homeStills,
} from './home-view.ts'

// The test files sit in features/home/, two levels under the project root
const PROJECT_ROOT = join(import.meta.dirname, '..', '..')

/** An entry of the Components area as its file reads. */
function entryFile(id: string, title: string): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/components/${id}.mdx`,
    frontmatter: {
      title,
      description: `A ${title.toLowerCase()} is a part of an interface.`,
      type: 'term',
      mode: 'wide',
      area: 'components',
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

/** The index pages the Components area needs. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** A variant file of an entry, with a still unless the test says none. */
function variantFile(
  id: string,
  entry: string,
  title: string,
  hasStill = true,
): VariantFile {
  return {
    path: `variants/${entry}/${id}.json`,
    hasStill,
    data: {
      id,
      entry,
      title,
      origin: 'original',
      credit: 'Made for this site, December 2026',
      keptBecause: 'It shows the part in its states.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: `${entry}/States.tsx`,
    },
  }
}

test('the home page says the description of content/index.mdx under its headline, so that the page and its Markdown copy agree', () => {
  // Arrange
  const text = readFileSync(join(PROJECT_ROOT, 'content', 'index.mdx'), 'utf8')

  // Act
  const frontmatter = readFrontmatter('content/index.mdx', text)

  // Assert
  expect(frontmatter.description).toBe(
    'Interface patterns for developers who build UI with a coding agent. Each entry names a pattern, says what it is used for and runs the variants it has.',
  )
  expect(HOME_LEAD).toBe(frontmatter.description)
  expect([frontmatter.title, HOME_TITLE]).toEqual([
    'Design World',
    'Design World',
  ])
})

test('lists the entries and areas, the variants and the decisions from the catalog, never from a number written out', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer'),
      entryFile('modal', 'Modal'),
    ],
    variantFiles: [
      variantFile('drawer--states', 'drawer', 'States'),
      variantFile('modal--states', 'modal', 'States'),
      variantFile('modal--confirm', 'modal', 'Confirm'),
    ],
  })

  // Act
  const facts = homeFacts(catalog)

  // Assert
  expect(facts).toEqual(['2 entries in 1 area', '3 variants'])
})

test('lists no fact while the site has no entry, and offers no pill that leads nowhere', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const opening = homeOpening(catalog)

  // Assert
  expect(opening).toEqual({ facts: [], actions: [] })
})

test('opens with the Atlas as the one main action and the Variants index beside it, each only while it holds something', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [variantFile('drawer--states', 'drawer', 'States')],
  })

  // Act
  const { actions } = homeOpening(catalog)

  // Assert
  expect(actions).toEqual([
    { label: 'Browse the Atlas', address: '/atlas', isMain: true },
    { label: 'See every variant', address: '/variants', isMain: false },
  ])
})

test('offers only the Atlas while no variant is published, since the Variants index would be empty', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [],
  })

  // Act
  const labels = homeOpening(catalog).actions.map((action) => action.label)

  // Assert
  expect(labels).toEqual(['Browse the Atlas'])
})

test('shows the stills of the named variants in their order, each leading to its entry on that variant', () => {
  // Arrange
  expect(HOME_STILL_IDS).toHaveLength(3)
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('image-cropper', 'Image cropper'),
      entryFile('liquid-glass', 'Liquid glass'),
    ],
    variantFiles: [
      variantFile('liquid-glass--states', 'liquid-glass', 'Floating glass'),
      variantFile('image-cropper--crop-box', 'image-cropper', 'Crop box'),
    ],
  })

  // Act
  const tiles = homeStills(catalog).map((tile) => [tile.title, tile.address])

  // Assert
  expect(tiles).toEqual([
    [
      'Image cropper · Crop box',
      '/atlas/components/image-cropper?variant=image-cropper--crop-box',
    ],
    [
      'Liquid glass · Floating glass',
      '/atlas/components/liquid-glass?variant=liquid-glass--states',
    ],
  ])
})

test('leaves a variant without a still out of the picture, so that no tile is an empty ground', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('image-cropper', 'Image cropper')],
    variantFiles: [
      variantFile(
        'image-cropper--crop-box',
        'image-cropper',
        'Crop box',
        false,
      ),
    ],
  })

  // Act
  const tiles = homeStills(catalog)

  // Assert
  expect(tiles).toEqual([])
})
