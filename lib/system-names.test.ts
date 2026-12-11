import { expect, test } from 'vitest'

import { buildCatalog } from './catalog.ts'
import type { Catalog, ContentFile, System } from './catalog.ts'
import type { InventoryRow } from './inventory.ts'
import {
  entrySystemNamesOf,
  rowsCalled,
  systemNameQueries,
  systemsWithNoEquivalentOf,
} from './system-names.ts'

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

/** Material Design as its file reads, with the inventory's source of its own names. */
const MATERIAL_FILE: ContentFile = {
  path: 'content/systems/material-design.mdx',
  frontmatter: {
    title: 'Material Design',
    description: "Google's open-source design system.",
    type: 'system',
    maker: 'Google',
    whatItIs: 'Guidelines, components and tools for building an interface.',
    servesWhom: 'Designers and engineers who build for Android and the web.',
    principles: [
      { name: 'Accessibility by default', says: 'It is built in.' },
      { name: 'Honor individuals', says: 'People adapt the default.' },
      { name: 'Learn before, not after', says: 'Research comes first.' },
    ],
    tokens: [
      { name: 'md.ref.*', says: 'The menu of values.' },
      { name: 'md.sys.*', says: 'The decisions.' },
      { name: 'md.comp.*', says: 'The parts of a component.' },
    ],
    inventorySource: 'material-3',
    read: [
      {
        title: 'Material Design 3',
        url: 'https://m3.material.io/',
        publisher: 'Google',
        kind: 'Website',
        lookFor: 'the components',
      },
      {
        title: 'Design tokens',
        url: 'https://m3.material.io/foundations/design-tokens/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the classes of tokens',
      },
    ],
  },
}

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

test("an entry lists each design system that has a name for it, with the name and the system's own page, and none for a system with no name for it", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const drawerNames = entrySystemNamesOf(catalog, [DRAWER_ROW], {
    id: 'drawer',
  })
  const namesOfNoEntry = entrySystemNamesOf(catalog, [DRAWER_ROW], {
    id: 'modal',
  })

  // Assert
  expect(drawerNames).toEqual([
    {
      name: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/overview',
      systemTitle: 'Material Design',
    },
  ])
  expect(namesOfNoEntry).toEqual([])
})

/** Toast as its file reads: an entry looked for in every system's whole index, which goes by "Snackbar" too. */
const TOAST_FILE: ContentFile = {
  path: 'content/atlas/components/toast.mdx',
  frontmatter: {
    title: 'Toast',
    description: 'A toast is a short message over a corner of the page.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['Snackbar'],
    describedAs: ['message in the corner', 'goes away by itself'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [],
    usedFor: DRAWER_USED_FOR,
    checks: ['It leaves by itself.', 'It can be read.', 'It has a close.'],
    read: [],
    see: [],
    search: {
      keywords: [
        'snackbar',
        'message',
        'corner',
        'goes',
        'away',
        'itself',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
  },
}

/** Date picker as its file reads: an entry looked for in every system's whole index. */
const DATE_PICKER_FILE: ContentFile = {
  path: 'content/atlas/components/date-picker.mdx',
  frontmatter: {
    title: 'Date picker',
    description: 'A date picker is a field with a calendar of days.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: ['calendar to pick a day', 'month of days'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [],
    usedFor: DRAWER_USED_FOR,
    checks: ['A day can be typed.', 'Today is marked.', 'Arrows move a day.'],
    read: [],
    see: [],
    search: {
      keywords: [
        'calendar',
        'pick',
        'day',
        'month',
        'days',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
  },
}

/** Material Design 3's page for its snackbar, which goes by the row Toast. */
const TOAST_ROW: InventoryRow = {
  name: 'Toast',
  category: 'components',
  spellings: ['Snackbar'],
  sources: [
    {
      source: 'material-3',
      name: 'Snackbar',
      url: 'https://m3.material.io/components/snackbar/overview',
    },
  ],
}

/** Apple's page "Pickers", read to show date pickers beside the wheels that its name leads to. */
const PICKERS_ROW: InventoryRow = {
  name: 'Pickers',
  category: 'components',
  spellings: [],
  sources: [
    {
      source: 'apple-hig',
      url: 'https://developer.apple.com/design/human-interface-guidelines/pickers',
    },
  ],
}

/**
 * A design system as the catalog reads it, with the keys that decide which names count and whether its whole index is
 * read.
 *
 * @param id - The system's id.
 * @param title - The system's name.
 * @param inventorySource - The inventory's source of the system's whole index; none for a system with a list of names.
 * @param names - The names the system's file gives its parts.
 * @returns The system.
 */
function systemOf(
  id: string,
  title: string,
  inventorySource: string | undefined,
  names: readonly { name: string; url: string }[] = [],
): System {
  return {
    id,
    address: `/systems/${id}`,
    file: `content/systems/${id}.mdx`,
    title,
    description: 'A design system.',
    maker: 'A maker',
    whatItIs: 'A system.',
    servesWhom: 'Teams.',
    principles: [],
    tokens: [],
    inventorySource,
    names,
    read: [],
  }
}

/**
 * The catalog of Toast, Date picker and Drawer, with the design systems given.
 *
 * @param systems - The systems.
 * @returns The catalog.
 */
function catalogWithSystems(systems: readonly System[]): Catalog {
  return {
    ...buildCatalog({
      contentFiles: [...INDEX_FILES, TOAST_FILE, DATE_PICKER_FILE, DRAWER_FILE],
      variantFiles: [],
    }),
    systems,
  }
}

test('an entry looked for in every system says which systems whose whole index the inventory reads have no equivalent: Toast is Material Design\'s "Snackbar", and Primer has none (#827)', () => {
  // Arrange
  const catalog = catalogWithSystems([
    systemOf('material-design', 'Material Design', 'material-3'),
    systemOf('primer', 'Primer', 'primer'),
  ])

  // Act
  const noEquivalent = systemsWithNoEquivalentOf(catalog, [TOAST_ROW], {
    id: 'toast',
  })

  // Assert
  expect(noEquivalent).toEqual(['Primer'])
})

test('a system with a list of names and no whole index never says it has no equivalent, since nobody read all of it (#827)', () => {
  // Arrange
  const catalog = catalogWithSystems([
    systemOf('astryx', 'Astryx', undefined, [
      { name: 'Badge', url: 'https://system.example/badge' },
    ]),
  ])

  // Act
  const noEquivalent = systemsWithNoEquivalentOf(catalog, [], { id: 'toast' })

  // Assert
  expect(noEquivalent).toEqual([])
})

test('a page read to show the thing beside another counts as the system\'s equivalent: Apple\'s "Pickers" leads to Wheel picker and still holds date pickers, so Apple is no system without a date picker (#827)', () => {
  // Arrange
  const catalog = catalogWithSystems([
    systemOf('apple-hig', 'Apple Human Interface Guidelines', 'apple-hig'),
    systemOf('bootstrap', 'Bootstrap', 'bootstrap'),
  ])

  // Act
  const noEquivalent = systemsWithNoEquivalentOf(catalog, [PICKERS_ROW], {
    id: 'date-picker',
  })

  // Assert
  expect(noEquivalent).toEqual(['Bootstrap'])
})

test('an entry nobody looked for in every system says nothing of the systems that have no name for it: Drawer may stand on a page of another name (#827)', () => {
  // Arrange
  const catalog = catalogWithSystems([
    systemOf('primer', 'Primer', 'primer'),
    systemOf('bootstrap', 'Bootstrap', 'bootstrap'),
  ])

  // Act
  const noEquivalent = systemsWithNoEquivalentOf(catalog, [], { id: 'drawer' })

  // Assert
  expect(noEquivalent).toEqual([])
})

test("the search measure asks each system's name of an entry once, whatever its letter case, and marks whether the entry went by it already (#828)", () => {
  // Arrange
  const catalog = catalogWithSystems([
    systemOf('material-design', 'Material Design', 'material-3'),
    systemOf('astryx', 'Astryx', undefined, [
      { name: 'SNACKBAR', url: 'https://system.example/snackbar' },
      { name: 'Side sheet', url: 'https://system.example/side-sheet' },
    ]),
  ])

  // Act
  const { queries, namesOfTwoEntries } = systemNameQueries(catalog, [
    TOAST_ROW,
    DRAWER_ROW,
  ])

  // Assert
  expect(queries).toEqual([
    {
      typed: 'Side sheets',
      address: '/atlas/components/drawer',
      isNameOfEntry: false,
    },
    {
      typed: 'Side sheet',
      address: '/atlas/components/drawer',
      isNameOfEntry: false,
    },
    {
      typed: 'Snackbar',
      address: '/atlas/components/toast',
      isNameOfEntry: true,
    },
  ])
  expect(namesOfTwoEntries).toBe(0)
})

test('the search measure leaves out a name two systems give to two entries, since a reader who types it means either (#828)', () => {
  // Arrange
  const catalog = catalogWithSystems([
    systemOf('first', 'First system', undefined, [
      { name: 'Panel', url: 'https://first.example/panel' },
    ]),
    systemOf('second', 'Second system', undefined, [
      { name: 'Panel', url: 'https://second.example/panel' },
    ]),
  ])
  const firstPanel: InventoryRow = {
    name: 'Panel',
    category: 'components',
    spellings: [],
    sources: [{ source: 'first', url: 'https://first.example/panel' }],
  }

  // Act
  const { queries, namesOfTwoEntries } = systemNameQueries(catalog, [
    { ...firstPanel, name: 'Toast' },
    {
      ...firstPanel,
      name: 'Drawer',
      sources: [{ source: 'second', url: 'https://second.example/panel' }],
    },
  ])

  // Assert
  expect(queries).toEqual([])
  expect(namesOfTwoEntries).toBe(1)
})
