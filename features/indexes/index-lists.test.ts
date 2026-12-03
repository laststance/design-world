import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import {
  areaEntryLinks,
  areaNamed,
  areaTitleStyles,
  entryPageDirections,
  liveAreaLinks,
} from './index-lists.ts'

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
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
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
    describedAs: ['popup that blocks the page', 'blocks the page'],
    notTheSameAs: [{ entry: 'drawer', difference: 'is anchored to an edge' }],
    prompt: 'Ask for the confirmation in a modal dialog.',
    checks: ['Tab stays inside.', 'Escape closes it.', 'Focus returns.'],
    read: [],
    see: [],
    search: { keywords: ['popup', 'blocks', 'page'] },
  },
}

/** The index pages every entry needs: the Atlas's and the one of its area. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

test('links each live area with its section and its number of entries', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const links = liveAreaLinks(catalog)

  // Assert
  expect(links).toEqual([
    {
      label: 'Components',
      address: '/atlas/components',
      section: 'Atlas',
      entryCount: '2 entries',
      titleStyle:
        'view-transition-name: area-title-components; view-transition-class: site-shared',
    },
  ])
})

test('links no area while every entry is a draft in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const links = liveAreaLinks(catalog)

  // Assert
  expect(links).toEqual([])
})

test('the home page gives its directions about an entry page, beginning "On an entry page", while its library lists an area, and promises only what every entry page gives, as an entry with no variant shown and no source to read: its Prompt and its checks', () => {
  // Arrange
  // Entries whose build shows no variant (no stage) and which have no source (no Read)
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const directions = entryPageDirections(catalog)

  // Assert
  expect(directions).toBe('On an entry page, copy the Prompt and its checks.')
})

test('the home page gives no directions about an entry page while nothing is published: there is no entry page to go to', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const directions = entryPageDirections(catalog)

  // Assert
  expect(directions).toBeNull()
})

test('reads an area index page that names one of the twelve areas', () => {
  // Arrange
  const area = 'components'

  // Act
  const areaId = areaNamed(area)

  // Assert
  expect(areaId).toBe('components')
})

test('refuses an area index page that names no area', () => {
  // Arrange
  const area = 'widgets'

  // Act
  const read = () => areaNamed(area)

  // Assert
  expect(read).toThrow(
    '<AreaEntries area="widgets" /> names no area of the Atlas.',
  )
})

test("lists an area's entries with their definitions on the area's own page", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const links = areaEntryLinks(catalog, 'components', '/atlas/components/')

  // Assert
  expect(links).toEqual([
    {
      title: 'Drawer',
      address: '/atlas/components/drawer',
      definition: 'A drawer is a panel anchored to an edge of the screen.',
      titleStyle:
        'view-transition-name: entry-title-drawer; view-transition-class: site-shared',
    },
    {
      title: 'Modal',
      address: '/atlas/components/modal',
      definition: 'A modal is a dialog that blocks the page behind it.',
      titleStyle:
        'view-transition-name: entry-title-modal; view-transition-class: site-shared',
    },
  ])
})

test("refuses to list an area's entries on another area's page", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const list = () => areaEntryLinks(catalog, 'components', '/atlas/layout')

  // Assert
  expect(list).toThrow(
    '<AreaEntries area="components" /> is on /atlas/layout; it belongs on /atlas/components.',
  )
})

test('lists no entry of an area whose entries are all drafts in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const links = areaEntryLinks(catalog, 'components')

  // Assert
  expect(links).toEqual([])
})

test("names the title of an area's index page after the area, as its row on the home page does", () => {
  // Arrange
  const area = 'components'

  // Act
  const styles = areaTitleStyles(area)

  // Assert
  expect(styles).toBe(
    '#blume-content article > h1 { width: fit-content; animation: none; view-transition-name: area-title-components; view-transition-class: site-shared; }',
  )
})

test('refuses to name the title of a page that names no area', () => {
  // Arrange
  const area = 'gadgets'

  // Act
  const name = () => areaTitleStyles(area)

  // Assert
  expect(name).toThrow(
    '<AreaEntries area="gadgets" /> names no area of the Atlas.',
  )
})
