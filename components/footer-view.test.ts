import { expect, test } from 'vitest'

import { buildCatalog } from '../lib/catalog.ts'
import type { ContentFile } from '../lib/catalog.ts'
import { deriveSearchKeywords } from '../lib/search-keywords.ts'

import { footerColumns } from './footer-view.ts'

/** The Drawer entry's file, as the Components area holds it: one published entry makes the Atlas live. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: ['panel that slides in', 'slides in from the right'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [],
    usedFor:
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
    checks: ['One.', 'Two.', 'Three.'],
    read: [],
    see: [],
    search: {
      keywords: deriveSearchKeywords(
        [],
        ['panel that slides in', 'slides in from the right'],
        ['画面に出る部品', '名前を知らない部品'],
      ),
    },
  },
}

/** The index pages the Components area needs to be built. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

test('lists three columns, Browse, About and Project, in that order, once an entry is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE],
    variantFiles: [],
  })

  // Act
  const columns = footerColumns(catalog)

  // Assert
  expect(columns.map((column) => column.heading)).toEqual([
    'Browse',
    'About',
    'Project',
  ])
})

test('links in Browse only the sections that have something published: the Atlas and About while a build holds one entry and no decision, variant, system, gallery or exhibition', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE],
    variantFiles: [],
  })

  // Act
  const browse = footerColumns(catalog).find(
    (column) => column.heading === 'Browse',
  )

  // Assert
  expect(browse?.links).toEqual([
    { label: 'Atlas', href: '/atlas' },
    { label: 'About', href: '/about' },
  ])
})

test('links in About the pages of the About section and then the licence, in that order', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const about = footerColumns(catalog).find(
    (column) => column.heading === 'About',
  )

  // Assert
  expect(about?.links).toEqual([
    { label: 'Principles', href: '/about' },
    { label: 'For agents', href: '/agents' },
    { label: 'Changelog', href: '/changelog' },
    { label: 'Licence', href: '/licence' },
  ])
})

test('links in Project the repository on GitHub and its issues, outside the site', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const project = footerColumns(catalog).find(
    (column) => column.heading === 'Project',
  )

  // Assert
  expect(project?.links).toEqual([
    { label: 'GitHub', href: 'https://github.com/laststance/design-world' },
    {
      label: 'Issues',
      href: 'https://github.com/laststance/design-world/issues',
    },
  ])
})

test('leaves out the Browse column, heading and all, while none of the sections it is asked about is live', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })
  const atlasAlone = [{ label: 'Atlas', path: '/atlas' }] as const

  // Act
  const columns = footerColumns(catalog, atlasAlone)

  // Assert
  expect(columns.map((column) => column.heading)).toEqual(['About', 'Project'])
})
