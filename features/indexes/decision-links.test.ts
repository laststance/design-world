import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import {
  DECISIONS_SHOWN,
  decisionLinks,
  hasMoreDecisions,
} from './index-lists.ts'

/** The Drawer entry as its file reads, which the decisions compare two variants of. */
function drawerFile(): ContentFile {
  const describedAs = ['panel that slides in', 'slides in from the side']
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: 'content/atlas/components/drawer.mdx',
    frontmatter: {
      title: 'Drawer',
      description: 'A drawer is a panel anchored to an edge of the screen.',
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

/** The sources a decision names, each written whole. */
const SOURCES = [
  [
    'React Drawer',
    'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
  ],
  ['Side sheets', 'https://m3.material.io/components/side-sheets/guidelines'],
  ['Drawer', 'https://atlassian.design/components/drawer/usage'],
  [
    'inert',
    'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
  ],
].map(([title, url]) => ({
  title,
  url,
  publisher: 'A publisher',
  kind: 'Guidelines',
  lookFor: 'when to use it',
}))

/** A decision of the two Drawer variants, set apart by its slug and its day. */
function decisionFile(slug: string, date: string): ContentFile {
  return {
    path: `content/decisions/${slug}.mdx`,
    frontmatter: {
      title: `Question of ${slug}?`,
      description: `The answer of ${slug} in one sentence.`,
      type: 'decision',
      date,
      question: 'Does the page behind stay usable?',
      variants: [
        { id: 'drawer--overlay', chooseWhen: 'One task to finish.' },
        { id: 'drawer--push', chooseWhen: 'Back and forth.' },
      ],
      read: SOURCES,
      checks: [
        'Escape closes it.',
        'Focus returns.',
        'It has a close button.',
        'No part of the list lies under the drawer.',
        'The drawer is inside a window 390px wide.',
      ],
    },
  }
}

/** The two Drawer variants the decisions compare. */
const VARIANT_FILES = ['drawer--overlay', 'drawer--push'].map((id) => ({
  path: `variants/drawer/${id}.json`,
  data: {
    id,
    entry: 'drawer',
    title: id,
    origin: 'original',
    credit: 'Made for this site, December 2026',
    added: '2026-12-05',
    keptBecause: 'The page stays in view but dimmed.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Overlay.tsx',
  },
}))

test('lists the newest decision first with its sentence and its day, its variants and its checks in one line of facts', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      drawerFile(),
      decisionFile('older', '2026-11-20'),
      decisionFile('newer', '2026-12-03'),
    ],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const links = decisionLinks(catalog)

  // Assert
  expect(links).toEqual([
    {
      title: 'Question of newer?',
      address: '/decisions/newer',
      description: 'The answer of newer in one sentence.',
      facts: 'Dec 3, 2026 · 2 variants · 5 checks',
    },
    {
      title: 'Question of older?',
      address: '/decisions/older',
      description: 'The answer of older in one sentence.',
      facts: 'Nov 20, 2026 · 2 variants · 5 checks',
    },
  ])
})

test('lists no decision while none is published, so that the home page and the Atlas show no empty section', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawerFile()],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const links = decisionLinks(catalog)

  // Assert
  expect(links).toEqual([])
})

test('lists no more than three decisions and says the Decisions index holds more, so that the page links on to it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      drawerFile(),
      decisionFile('one', '2026-12-01'),
      decisionFile('two', '2026-12-02'),
      decisionFile('three', '2026-12-03'),
      decisionFile('four', '2026-12-04'),
    ],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const titles = decisionLinks(catalog).map((link) => link.title)

  // Assert
  expect(DECISIONS_SHOWN).toBe(3)
  expect(titles).toEqual([
    'Question of four?',
    'Question of three?',
    'Question of two?',
  ])
  expect(hasMoreDecisions(catalog)).toBe(true)
})

test('says the Decisions index holds nothing more while every decision is listed', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      drawerFile(),
      decisionFile('one', '2026-12-01'),
    ],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const hasMore = hasMoreDecisions(catalog)

  // Assert
  expect(hasMore).toBe(false)
})
