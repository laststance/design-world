import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import {
  areaEntriesList,
  areaEntriesMarkdown,
  atlasAreasList,
  liveContentsList,
} from './index-markdown.ts'

/** Drawer as its file reads: a draft of the Components area. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: ['panel that slides in from the right'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer anchored to the right edge.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
    search: { keywords: ['panel', 'slides', 'right'] },
  },
}

/** Modal as its file reads: a draft of the Components area. */
const MODAL_FILE: ContentFile = {
  path: 'content/atlas/components/modal.mdx',
  frontmatter: {
    title: 'Modal',
    description: 'A modal is a dialog that blocks the page behind it.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: ['popup that blocks the page'],
    notTheSameAs: [{ entry: 'drawer', difference: 'is anchored to an edge' }],
    prompt: 'Ask for the confirmation in a modal dialog.',
    checks: ['Tab stays inside.', 'Escape closes it.', 'Focus returns.'],
    read: [],
    see: [],
    search: { keywords: ['popup', 'blocks', 'page'] },
  },
}

test("writes the home page's list of what is live as Markdown links", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const markdown = liveContentsList(catalog)

  // Assert
  expect(markdown).toBe(
    '- [Components](/atlas/components), in the Atlas: 2 entries',
  )
})

test('writes the empty state on the home page while nothing is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const markdown = liveContentsList(catalog)

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test("writes the Atlas index's live areas with their number of entries", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const markdown = atlasAreasList(catalog)

  // Assert
  expect(markdown).toBe('- [Components](/atlas/components): 2 entries')
})

test('writes the empty state on the Atlas index while nothing is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const markdown = atlasAreasList(catalog)

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test("writes an area's entries with their definitions", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const markdown = areaEntriesList(catalog, 'components')

  // Assert
  expect(markdown).toBe(
    [
      '- [Drawer](/atlas/components/drawer): A drawer is a panel anchored to an edge of the screen.',
      '- [Modal](/atlas/components/modal): A modal is a dialog that blocks the page behind it.',
    ].join('\n'),
  )
})

test('writes the empty state on an area index while its entries are drafts', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const markdown = areaEntriesList(catalog, 'components')

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test('refuses to write the entries of an area that does not exist', () => {
  // Arrange
  const context = { props: { area: 'widgets' } }

  // Act
  const serialize = () => areaEntriesMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<AreaEntries area="widgets" /> names no area of the Atlas.',
  )
})
