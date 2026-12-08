import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, System } from '../../lib/catalog.ts'
import type { InventoryRow } from '../../lib/inventory.ts'

import { atlasNamesOf, rowsCalled } from './system-atlas.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** Drawer as its file reads: an entry of the Components area with the other name "side panel". */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [],
    usedFor: DRAWER_USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
    search: {
      keywords: [
        'side panel',
        'slides',
        'right',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
  },
}

/** The index pages the entry needs: the Atlas's and the one of its area. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** The inventory's row for Drawer: Material 3 writes it "Side sheets", and the Atlassian system holds it as it is. */
const DRAWER_ROW: InventoryRow = {
  name: 'Drawer',
  category: 'components',
  spellings: ['side sheet'],
  sources: [
    {
      source: 'material-3',
      name: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/overview',
    },
    { source: 'atlassian', url: 'https://atlassian.design/components/drawer' },
  ],
}

/** A row that no entry of the site goes by yet. */
const BREADCRUMBS_ROW: InventoryRow = {
  name: 'Breadcrumbs',
  category: 'components',
  spellings: [],
  sources: [
    {
      source: 'material-3',
      url: 'https://m3.material.io/components/breadcrumbs',
    },
  ],
}

/** A system as the catalog reads it, with the two keys that decide which names count. */
function systemWith(
  inventorySource: string | undefined,
  names: readonly { name: string; url: string }[],
): System {
  return {
    id: 'material-design',
    address: '/systems/material-design',
    file: 'content/systems/material-design.mdx',
    title: 'Material Design',
    description: 'A design system.',
    maker: 'Google',
    whatItIs: 'A system.',
    servesWhom: 'Teams.',
    principles: [],
    tokens: [],
    inventorySource,
    names,
    read: [],
  }
}

/** The catalog of the site with one entry, Drawer. */
const CATALOG = buildCatalog({
  contentFiles: [...INDEX_FILES, DRAWER_FILE],
  variantFiles: [],
})

test('a system lists the entry that its source’s row leads to, under the name its own documents give it', () => {
  // Arrange
  const system = systemWith('material-3', [])

  // Act
  const names = atlasNamesOf(CATALOG, [DRAWER_ROW, BREADCRUMBS_ROW], system)

  // Assert
  expect(names).toEqual([
    {
      entryId: 'drawer',
      entryTitle: 'Drawer',
      address: '/atlas/components/drawer',
      calledBy: 'Side sheets',
    },
  ])
})

test('a row that only another source holds is no name of the system: a system lists only what its own source has a name for', () => {
  // Arrange
  const system = systemWith('bootstrap', [])

  // Act
  const names = atlasNamesOf(CATALOG, [DRAWER_ROW], system)

  // Assert
  expect(names).toEqual([])
})

test('a system with no source of its own lists an entry by a name its file gives one of its parts, whatever the spelling’s letter case', () => {
  // Arrange
  const system = systemWith(undefined, [
    { name: 'Side Panel', url: 'https://system.example/side-panel' },
  ])

  // Act
  const names = atlasNamesOf(CATALOG, [], system)

  // Assert
  expect(names).toEqual([
    {
      entryId: 'drawer',
      entryTitle: 'Drawer',
      address: '/atlas/components/drawer',
      calledBy: 'Side Panel',
    },
  ])
})

test('a name in a system’s file leads through the inventory when a source spells a row so: "Side sheets" reaches Drawer', () => {
  // Arrange
  const system = systemWith(undefined, [
    { name: 'Side sheets', url: 'https://system.example/side-sheets' },
  ])

  // Act
  const names = atlasNamesOf(CATALOG, [DRAWER_ROW], system)

  // Assert
  expect(
    names.map(({ entryTitle, calledBy }) => [entryTitle, calledBy]),
  ).toEqual([['Drawer', 'Side sheets']])
})

test('an entry is listed once, under the first name found: the source’s own spelling comes before a name of the file', () => {
  // Arrange
  const system = systemWith('material-3', [
    { name: 'Side panel', url: 'https://system.example/side-panel' },
  ])

  // Act
  const names = atlasNamesOf(CATALOG, [DRAWER_ROW], system)

  // Assert
  expect(
    names.map(({ entryTitle, calledBy }) => [entryTitle, calledBy]),
  ).toEqual([['Drawer', 'Side sheets']])
})

test('a row is called by its own name, by one of its other spellings, and by the name a source gives its page', () => {
  // Arrange
  const rows = [DRAWER_ROW, BREADCRUMBS_ROW]

  // Act
  const byName = rowsCalled(rows, 'drawer').map((row) => row.name)
  const bySpelling = rowsCalled(rows, 'Side-Sheet').map((row) => row.name)
  const bySourceName = rowsCalled(rows, 'SIDE SHEETS').map((row) => row.name)

  // Assert
  expect([byName, bySpelling, bySourceName]).toEqual([
    ['Drawer'],
    ['Drawer'],
    ['Drawer'],
  ])
})

test('no row is called by a name that no row or source holds', () => {
  // Arrange
  const rows = [DRAWER_ROW, BREADCRUMBS_ROW]

  // Act
  const found = rowsCalled(rows, 'Tooltip')

  // Assert
  expect(found).toEqual([])
})

test('does not match an all-caps acronym spelling such as CART against a mixed-case system part name such as Cart', () => {
  // Arrange
  const captionsRow: InventoryRow = {
    name: 'Captions',
    category: 'accessibility',
    spellings: ['CART'],
    sources: [{ source: 'vocab-design', url: 'https://vocab.design/captions' }],
  }

  // Act
  const mixedCaseMatch = rowsCalled([captionsRow], 'Cart')
  const acronymMatch = rowsCalled([captionsRow], 'CART')

  // Assert
  expect(mixedCaseMatch).toEqual([])
  expect(acronymMatch.map((row) => row.name)).toEqual(['Captions'])
})
