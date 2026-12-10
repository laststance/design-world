import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'

import {
  variantsIndexList,
  variantsIndexMarkdown,
} from './variants-index-markdown.ts'

/** Minimal index files for a catalog fixture. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** Drawer entry fixture. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: ['panel that slides in from the right', 'slides in'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [],
    usedFor:
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
    checks: ['Escape closes it.', 'Focus returns.', 'Close button visible.'],
    read: [],
    see: [],
    search: {
      keywords: [
        'panel',
        'slides',
        'right',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
  },
}

/** Older web variant fixture. */
const PUSH_FILE: VariantFile = {
  path: 'variants/drawer/drawer--push.json',
  data: {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable.',
    platform: 'web',
    added: '2026-12-01',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Push.tsx',
  },
}

/** Newer mobile variant fixture. */
const EDGE_FILE: VariantFile = {
  path: 'variants/drawer/drawer--edge.json',
  data: {
    id: 'drawer--edge',
    entry: 'drawer',
    title: 'Edge',
    origin: 'found',
    sourceHash: 'a'.repeat(64),
    credit: 'Made for this site, December 2026',
    keptBecause: 'Shows a swipe handle.',
    platform: 'mobile',
    added: '2026-12-05',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/EdgeHandle.tsx',
  },
}

test('writes the Variants index as Markdown newest first with entry, area, origin, platform, the day each was added and JSON links', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE],
    variantFiles: [PUSH_FILE, EDGE_FILE],
  })

  // Act
  const markdown = variantsIndexList(catalog)

  // Assert
  expect(markdown).toBe(
    [
      'Every variant of every entry, the newest first. A tile opens its entry on that variant.',
      'JSON index: [/variants.json](/variants.json)',
      [
        '- [Drawer · Edge](/atlas/components/drawer?variant=drawer--edge): Components, found, mobile, added 2026-12-05. Data: /variants/drawer--edge.json',
        '- [Drawer · Push](/atlas/components/drawer?variant=drawer--push): Components, original, web, added 2026-12-01. Data: /variants/drawer--push.json',
      ].join('\n'),
    ].join('\n\n'),
  )
})

test('makes Variants index links absolute once the site has a base address, and shows the empty state without variants', () => {
  // Arrange
  const populated = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE],
    variantFiles: [PUSH_FILE],
  })
  const empty = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const withUrl = variantsIndexList(populated, 'https://design-world.example')
  const emptyCopy = variantsIndexList(empty)

  // Assert
  expect(withUrl).toContain(
    'JSON index: [/variants.json](https://design-world.example/variants.json)',
  )
  expect(withUrl).toContain(
    '- [Drawer · Push](https://design-world.example/atlas/components/drawer?variant=drawer--push): Components, original, web, added 2026-12-01. Data: https://design-world.example/variants/drawer--push.json',
  )
  expect(emptyCopy).toBe('Nothing is published yet.')
})

test('Blume serializer reads SITE_URL from the environment and emits no component tags', () => {
  // Arrange
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  const markdown = variantsIndexMarkdown()

  // Assert
  expect(markdown).toContain(
    'JSON index: [/variants.json](https://design-world.example/variants.json)',
  )
  expect(markdown).not.toContain('<VariantsIndex')
})
