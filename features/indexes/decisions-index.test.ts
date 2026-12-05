import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { dayLabel, decisionRows } from './decisions-index.ts'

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

/** The four sources a decision names, each written whole. */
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

/** A decision of the two variants that the tests set apart by their frontmatter. */
function decisionFile(
  slug: string,
  settings: Readonly<Record<string, unknown>>,
): ContentFile {
  return {
    path: `content/decisions/${slug}.mdx`,
    frontmatter: {
      title: `Question of ${slug}?`,
      description: `The answer of ${slug} in one sentence.`,
      type: 'decision',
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
      ...settings,
    },
  }
}

/** Two variants of Drawer, which the decisions compare. */
const VARIANT_FILES = ['drawer--overlay', 'drawer--push'].map((id) => ({
  path: `variants/drawer/${id}.json`,
  data: {
    id,
    entry: 'drawer',
    title: id,
    origin: 'original',
    credit: 'Made for this site, December 2026',
    keptBecause: 'The page stays in view but dimmed.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Overlay.tsx',
  },
}))

test('writes a day with the month’s short name, the day without a zero and the year', () => {
  // Arrange
  const days = ['2026-12-03', '2026-01-31', '2025-11-20']

  // Act
  const labels = days.map(dayLabel)

  // Assert
  expect(labels).toEqual(['Dec 3, 2026', 'Jan 31, 2026', 'Nov 20, 2025'])
})

test('leaves a text that is no day as it was written, so that nothing is made up', () => {
  // Arrange
  const texts = ['soon', '2026-13-05', '2026']

  // Act
  const labels = texts.map(dayLabel)

  // Assert
  expect(labels).toEqual(['soon', '2026-13-05', '2026'])
})

test('lists each decision with its day, what it compares and checks, its question and its sentence, the newest first', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer'),
      decisionFile('older', { date: '2026-11-20' }),
      decisionFile('newer', { date: '2026-12-03' }),
    ],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const rows = decisionRows(catalog)

  // Assert
  expect(rows).toEqual([
    {
      id: 'newer',
      address: '/decisions/newer',
      title: 'Question of newer?',
      description: 'The answer of newer in one sentence.',
      day: '2026-12-03',
      dayLabel: 'Dec 3, 2026',
      facts: '2 variants · 5 checks',
    },
    {
      id: 'older',
      address: '/decisions/older',
      title: 'Question of older?',
      description: 'The answer of older in one sentence.',
      day: '2026-11-20',
      dayLabel: 'Nov 20, 2026',
      facts: '2 variants · 5 checks',
    },
  ])
})

test('lists a decision that names no day with no day, and before the dated ones', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer'),
      decisionFile('dated', { date: '2026-12-03' }),
      decisionFile('undated', {}),
    ],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const rows = decisionRows(catalog).map((row) => [
    row.id,
    row.day,
    row.dayLabel,
  ])

  // Assert
  expect(rows).toEqual([
    ['undated', null, null],
    ['dated', '2026-12-03', 'Dec 3, 2026'],
  ])
})

test('lists nothing while no decision is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const rows = decisionRows(catalog)

  // Assert
  expect(rows).toEqual([])
})
