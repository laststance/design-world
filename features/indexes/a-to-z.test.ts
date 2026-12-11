import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { aToZView, letterOf } from './a-to-z.ts'

/** An entry as its file reads, with the other names it goes by and the kinds its sources name. */
function entryFile(
  id: string,
  title: string,
  area: string,
  otherNames: readonly string[],
  kinds: readonly string[] = [],
): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/${area}/${id}.mdx`,
    frontmatter: {
      title,
      description: `A ${title.toLowerCase()} is a part of an interface.`,
      type: 'term',
      mode: 'wide',
      area,
      otherNames,
      kinds,
      describedAs,
      describedAsJa,
      notTheSameAs: [],
      usedFor:
        'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      checks: ['One.', 'Two.', 'Three.'],
      read: [],
      see: [],
      search: {
        keywords: deriveSearchKeywords(
          [...otherNames, ...kinds],
          describedAs,
          describedAsJa,
        ),
      },
    },
  }
}

/** The index pages the two areas need. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
  { path: 'content/atlas/layout/index.mdx', frontmatter: { title: 'Layout' } },
]

test('files a name under its first letter in capitals, without its accent, and a name that begins with a digit or a sign under #', () => {
  // Arrange
  const names = [
    'side panel',
    'Édition',
    '12 columns',
    '@media',
    ':focus-visible',
  ]

  // Act
  const letters = names.map(letterOf)

  // Assert
  expect(letters).toEqual(['S', 'E', '#', '#', '#'])
})

test('lists an entry’s other name under its own letter as a pointer to the entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', ['side panel', 'slide-over']),
    ],
    variantFiles: [],
  })

  // Act
  const view = aToZView(catalog)

  // Assert
  expect(view.groups.map((group) => [group.letter, group.rows])).toEqual([
    [
      'D',
      [
        {
          name: 'Drawer',
          address: '/atlas/components/drawer',
          kind: 'entry',
          note: 'Components',
        },
      ],
    ],
    [
      'S',
      [
        {
          name: 'side panel',
          address: '/atlas/components/drawer',
          kind: 'pointer',
          note: 'Drawer',
        },
        {
          name: 'slide-over',
          address: '/atlas/components/drawer',
          kind: 'pointer',
          note: 'Drawer',
        },
      ],
    ],
  ])
})

test('puts the entries of every area in one alphabetical order, each with the name of its area', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('modal', 'Modal', 'components', []),
      entryFile('grid', 'Grid', 'layout', []),
      entryFile('drawer', 'Drawer', 'components', []),
    ],
    variantFiles: [],
  })

  // Act
  const rows = aToZView(catalog).groups.flatMap((group) => group.rows)

  // Assert
  expect(rows.map((row) => `${row.name}, ${row.note}`)).toEqual([
    'Drawer, Components',
    'Grid, Layout',
    'Modal, Components',
  ])
})

test('keeps a pointer apart from the entry of the same name and lists the entry first, in a catalog handed over whole', () => {
  // Arrange
  // The catalog refuses an other name that is another entry's title (DW1209), so the sheet's "drawer" is set on the
  // catalog it built: the index must still order such a catalog, entry first, for its sort to be total
  const built = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', []),
      entryFile('sheet', 'Sheet', 'components', []),
    ],
    variantFiles: [],
  })
  const catalog = {
    ...built,
    entries: built.entries.map((entry) =>
      entry.id === 'sheet' ? { ...entry, otherNames: ['drawer'] } : entry,
    ),
  }

  // Act
  const group = aToZView(catalog).groups.find(({ letter }) => letter === 'D')

  // Assert
  expect(
    group?.rows.map((row) => `${row.kind}: ${row.name} -> ${row.note}`),
  ).toEqual(['entry: Drawer -> Components', 'pointer: drawer -> Sheet'])
})

test('lists no pointer for an other name that is the entry’s own title in other letters, and an other name once', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', [
        'DRAWER',
        'side panel',
        'Side Panel',
      ]),
    ],
    variantFiles: [],
  })

  // Act
  const names = aToZView(catalog)
    .groups.flatMap((group) => group.rows)
    .map((row) => row.name)

  // Assert
  expect(names).toEqual(['Drawer', 'side panel'])
})

test('lists no pointer for an other name that is only the entry’s title in its plural or with other spaces or hyphens, so Drawers never stands beside Drawer', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', [
        'Drawers',
        'Draw-er',
        'side panel',
      ]),
    ],
    variantFiles: [],
  })

  // Act
  const names = aToZView(catalog)
    .groups.flatMap((group) => group.rows)
    .map((row) => row.name)

  // Assert
  expect(names).toEqual(['Drawer', 'side panel'])
})

test('lists one pointer for two spellings of one other name, so Textbox never stands beside Text box nor Landmark beside Landmarks (#810)', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('text-input', 'Text input', 'components', [
        'Text field',
        'Text box',
        'Textbox',
      ]),
      entryFile('landmark-regions', 'Landmark regions', 'layout', [
        'Landmarks',
        'Landmark',
      ]),
    ],
    variantFiles: [],
  })

  // Act
  const names = aToZView(catalog)
    .groups.flatMap((group) => group.rows)
    .map((row) => row.name)

  // Assert
  expect(names).toEqual([
    'Landmark regions',
    'Landmarks',
    'Text box',
    'Text field',
    'Text input',
  ])
})

test('lists each kind of an entry under its own letter as a pointer to the entry, so a reader who knows only "Push drawer" finds Drawer', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile(
        'drawer',
        'Drawer',
        'components',
        ['side panel'],
        ['Push drawer'],
      ),
    ],
    variantFiles: [],
  })

  // Act
  const rows = aToZView(catalog).groups.flatMap((group) => group.rows)

  // Assert
  expect(rows).toEqual([
    {
      name: 'Drawer',
      address: '/atlas/components/drawer',
      kind: 'entry',
      note: 'Components',
    },
    {
      name: 'Push drawer',
      address: '/atlas/components/drawer',
      kind: 'pointer',
      note: 'Drawer',
    },
    {
      name: 'side panel',
      address: '/atlas/components/drawer',
      kind: 'pointer',
      note: 'Drawer',
    },
  ])
})

test('gives the letters that have a name a heading id of their own, # last-named "Numbers and symbols", and none for a letter without a name', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', ['12 columns']),
    ],
    variantFiles: [],
  })

  // Act
  const groups = aToZView(catalog).groups.map((group) => [
    group.id,
    group.letter,
    group.name,
  ])

  // Assert
  expect(groups).toEqual([
    ['letter-symbols', '#', 'Numbers and symbols'],
    ['letter-d', 'D', 'D'],
  ])
})

test('splits the names of each group in their order into the lists of at most three columns, as even as they can be with the longer lists first, and into no empty list: 1 name, 2 names, 4 names and 7 names', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', [
        'side a',
        'side b',
        'side c',
        'side d',
        'side e',
        'side f',
        'side g',
      ]),
      entryFile('menu', 'Menu', 'components', ['mega']),
      entryFile('tabs', 'Tabs', 'layout', ['tab a', 'tab b', 'tab c']),
    ],
    variantFiles: [],
  })

  // Act
  const groups = aToZView(catalog).groups.map((group) => [
    group.letter,
    group.columns.map((column) => column.length),
    group.columns.flat().map(({ name }) => name),
  ])

  // Assert
  expect(groups).toEqual([
    ['D', [1], ['Drawer']],
    ['M', [1, 1], ['mega', 'Menu']],
    [
      'S',
      [3, 2, 2],
      ['side a', 'side b', 'side c', 'side d', 'side e', 'side f', 'side g'],
    ],
    ['T', [2, 1, 1], ['tab a', 'tab b', 'tab c', 'Tabs']],
  ])
})

test('has no group, and so no letter to link to, for a letter that no name begins with', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', ['slide-over']),
      entryFile('modal', 'Modal', 'components', []),
    ],
    variantFiles: [],
  })

  // Act
  const { groups } = aToZView(catalog)

  // Assert
  // No name begins with X, so the letters row, which is made of the groups, never offers it
  expect(groups.map((group) => group.id)).toEqual([
    'letter-d',
    'letter-m',
    'letter-s',
  ])
  expect(groups.map((group) => group.letter)).not.toContain('X')
})

test('counts the entries and the other names in the sentence under the title', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', ['side panel', 'slide-over']),
      entryFile('modal', 'Modal', 'components', ['dialog']),
    ],
    variantFiles: [],
  })

  // Act
  const { lead } = aToZView(catalog)

  // Assert
  expect(lead).toBe('2 entries by name, and 3 other names that point to them.')
})

test('has no group while no entry is published', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const { groups } = aToZView(catalog)

  // Assert
  expect(groups).toEqual([])
})

test('emits balanced letter-column counts for every breakpoint so no letter stands alone on the last row', () => {
  // Arrange
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer', 'components', [
        '12 columns',
        ...letters.map((letter) => `${letter} example`),
      ]),
    ],
    variantFiles: [],
  })

  // Act
  const { letterColumnsStyle } = aToZView(catalog)

  // Assert
  expect(letterColumnsStyle).toBe(
    '--letters-5: 5; --letters-6: 6; --letters-11: 9; --letters-13: 9; --letters-18: 14',
  )
})
