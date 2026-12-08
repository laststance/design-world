import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import {
  addressParts,
  areaEntryLinks,
  areaListLead,
  areaNamed,
  areaTitleStyles,
  browseAllEntriesLink,
  entriesInAreasLine,
  entryPageDirections,
  homeAreaRows,
  linkRowLayouts,
  liveAreaLinks,
} from './index-lists.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Drawer as its file reads: an entry of the Components area. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    usedFor: DRAWER_USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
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

/** Modal as its file reads: an entry of the Components area. */
const MODAL_FILE: ContentFile = {
  path: 'content/atlas/components/modal.mdx',
  frontmatter: {
    title: 'Modal',
    description: 'A modal is a dialog that blocks the page behind it.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [{ entry: 'drawer', difference: 'is anchored to an edge' }],
    usedFor: MODAL_USED_FOR,
    checks: ['Tab stays inside.', 'Escape closes it.', 'Focus returns.'],
    read: [],
    see: [],
    search: {
      keywords: [
        'popup',
        'blocks',
        'page',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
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

test('links each live area with its sentence and its number of entries, and no section name', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const links = liveAreaLinks(catalog)

  // Assert
  expect(links).toEqual([
    {
      id: 'components',
      label: 'Components',
      address: '/atlas/components',
      description:
        'The parts an interface is built from, such as buttons, menus, dialogs and tables.',
      entryCount: '2 entries',
      titleStyle:
        'view-transition-name: area-title-components; view-transition-class: site-shared',
    },
  ])
})

test('counts the entries and the areas that hold them, so that a front door says how much there is', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const line = entriesInAreasLine(catalog)

  // Assert
  expect(line).toBe('2 entries in 1 area')
})

test('counts nothing while the site has no entry, so that no front door boasts of an empty library', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const line = entriesInAreasLine(catalog)

  // Assert
  expect(line).toBeNull()
})

test('links no area while the site has no entry, even with the index pages of its areas', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const links = liveAreaLinks(catalog)

  // Assert
  expect(links).toEqual([])
})

test('the home page gives its directions about an entry page, beginning "On an entry page", while its library lists an area, and promises only what every entry page gives, as an entry with no variant shown and no source to read: what it is used for and its checks', () => {
  // Arrange
  // Entries that have no variant (no stage) and no source (no Read)
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const directions = entryPageDirections(catalog)

  // Assert
  expect(directions).toBe(
    'On an entry page, read what the thing is used for and its checks.',
  )
})

test('the home page gives no directions about an entry page while the site has no entry: there is no entry page to go to', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const directions = entryPageDirections(catalog)

  // Assert
  expect(directions).toBeNull()
})

test('the home page leads into its list of areas with one paragraph that holds the step a row leads to and the directions about an entry page, so that no sentence stands loose above the heading', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const lead = areaListLead(catalog)

  // Assert
  expect(lead).toBe(
    'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.',
  )
})

test('the home page leads into no list of areas while the site has no entry, since the page says that nothing is published and no more', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const lead = areaListLead(catalog)

  // Assert
  expect(lead).toBeNull()
})

test("the home page's rows for the areas carry no shared title name, while the Atlas's links to the same areas still carry area-title-components, so that the name stands on one front door only", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const homeRows = homeAreaRows(catalog)
  const atlasLinks = liveAreaLinks(catalog)

  // Assert
  expect(homeRows).toEqual([
    {
      title: 'Components',
      address: '/atlas/components',
      note: 'The parts an interface is built from, such as buttons, menus, dialogs and tables.',
      meta: '2 entries',
      titleStyle: '',
    },
  ])
  expect(atlasLinks.map((link) => link.titleStyle)).toEqual([
    'view-transition-name: area-title-components; view-transition-class: site-shared',
  ])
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
  })

  // Act
  const list = () => areaEntryLinks(catalog, 'components', '/atlas/layout')

  // Assert
  expect(list).toThrow(
    '<AreaEntries area="components" /> is on /atlas/layout; it belongs on /atlas/components.',
  )
})

test('lists no entry of an area that has an index page and no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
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

test('links the A to Z index from the Atlas index while an entry is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const link = browseAllEntriesLink(catalog)

  // Assert
  expect(link).toEqual({ label: 'Browse all entries', address: '/atlas/a-z' })
})

test('links no A to Z index while the site has no entry, so that the Atlas never leads to an empty page', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const link = browseAllEntriesLink(catalog)

  // Assert
  expect(link).toBeNull()
})

test('cuts an address after each slash, so that a line breaks between folders and keeps the file name whole', () => {
  // Arrange
  const address = '/api/docs/pages/atlas/components/drawer.json'

  // Act
  const parts = addressParts(address)

  // Assert
  expect(parts).toEqual([
    '/',
    'api/',
    'docs/',
    'pages/',
    'atlas/',
    'components/',
    'drawer.json',
  ])
})

test('an address with no slash is one part, and an address that ends in a slash has no empty part', () => {
  // Arrange
  const addresses = ['llms.txt', '/atlas/']

  // Act
  const parts = addresses.map(addressParts)

  // Assert
  expect(parts).toEqual([['llms.txt'], ['/', 'atlas/']])
})

test('balances thirteen two-column link rows across three-wide and two-wide rows so no area stands alone on the last row', () => {
  // Arrange
  const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm']

  // Act
  const twoColumn = linkRowLayouts(rows, 2)
  const oneColumn = linkRowLayouts(rows.slice(0, 2), 1)

  // Assert
  expect(twoColumn.map(({ rowStyle }) => rowStyle)).toEqual([
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 4',
    '--row-span: 6',
    '--row-span: 6',
    '--row-span: 6',
    '--row-span: 6',
  ])
  expect(twoColumn.map(({ isFirstRow }) => isFirstRow)).toEqual([
    true,
    true,
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ])
  expect(oneColumn).toEqual([
    { row: 'a', rowStyle: undefined, isFirstRow: false },
    { row: 'b', rowStyle: undefined, isFirstRow: false },
  ])
})
