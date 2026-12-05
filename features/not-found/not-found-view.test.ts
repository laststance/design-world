import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { notFoundView } from './not-found-view.ts'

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

test('gives a pill to each section that has something published, in the top bar’s order, and none to About, whose pages the footer lists: the Atlas alone while one entry is the whole build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      {
        path: 'content/atlas/components/index.mdx',
        frontmatter: { title: 'Components' },
      },
      DRAWER_FILE,
    ],
    variantFiles: [],
  })

  // Act
  const view = notFoundView(catalog)

  // Assert
  expect(view.sections).toEqual([{ label: 'Atlas', href: '/atlas' }])
})

test('leads into the row of pills with "Start from a section." while a section is live', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      {
        path: 'content/atlas/components/index.mdx',
        frontmatter: { title: 'Components' },
      },
      DRAWER_FILE,
    ],
    variantFiles: [],
  })

  // Act
  const view = notFoundView(catalog)

  // Assert
  expect(view.sections).toEqual([{ label: 'Atlas', href: '/atlas' }])
  expect(view.sectionsLead).toBe('Start from a section.')
})

test('says why the address may fail and points to the search under it', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const view = notFoundView(catalog)

  // Assert
  expect(view.eyebrow).toBe('404')
  expect(view.lead).toBe(
    'The address may have changed when a page was renamed or moved. Search for what you were looking for.',
  )
})

test('has no pill and no words above the pills while none of the sections it is asked about is live', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })
  const atlasAlone = [{ label: 'Atlas', path: '/atlas' }] as const

  // Act
  const view = notFoundView(catalog, atlasAlone)

  // Assert
  expect(view.sections).toEqual([])
  expect(view.sectionsLead).toBeNull()
})
