import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type * as CatalogModule from '../../lib/catalog.ts'
import type { Catalog, ContentFile } from '../../lib/catalog.ts'
import type { InventoryRow } from '../../lib/inventory.ts'

import {
  systemMarkdown,
  systemPageMarkdown,
  systemsIndexMarkdown,
  systemsList,
} from './system-markdown.ts'

// The checkout's own catalog, read once for this file. Outside a build each call of `loadCatalog` reads every file of the
// content again (a test may have changed one), and each serializer that Blume calls reads it afresh: a read of the whole
// content takes seconds under coverage on a runner of CI, once for each test. Nothing here changes a file, and the
// catalog holds no setting of the environment.
vi.mock('../../lib/catalog.ts', async (importOriginal) => {
  const catalog = await importOriginal<typeof CatalogModule>()
  let read: Catalog | undefined
  return {
    ...catalog,
    loadCatalog: (): Catalog => {
      read ??= catalog.loadCatalog()
      return read
    },
  }
})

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

/** A system as its file reads: Material Design, with a note on what it could not source. */
const MATERIAL_FILE: ContentFile = {
  path: 'content/systems/material-design.mdx',
  frontmatter: {
    title: 'Material Design',
    description: "Google's open-source design system.",
    type: 'system',
    maker: 'Google',
    whatItIs: 'Guidelines, components and tools for building an interface.',
    servesWhom: 'Designers and engineers who build for Android and the web.',
    limits: 'The design blog did not answer.',
    principles: [
      {
        name: 'Accessibility by default',
        says: 'It is built into components.',
      },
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
        title: 'Design tokens',
        url: 'https://m3.material.io/foundations/design-tokens/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the classes of tokens',
      },
      {
        title: 'Color system',
        url: 'https://m3.material.io/styles/color/system/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the colour roles',
      },
    ],
  },
}

test('the Markdown copy of a system carries its sentence, its maker, what it is and whom it serves, what it could not source, its principles and tokens, the Atlas entries it has a name for and its sources', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MATERIAL_FILE],
    variantFiles: [],
  })
  const [system] = catalog.systems

  // Act
  const markdown = system ? systemMarkdown(catalog, [DRAWER_ROW], system) : ''

  // Assert
  expect(markdown).toBe(
    [
      "Google's open-source design system.",
      '',
      'Maker: Google',
      '',
      '## Overview',
      '',
      'What it is: Guidelines, components and tools for building an interface.',
      '',
      'Whom it serves: Designers and engineers who build for Android and the web.',
      '',
      'Not sourced: The design blog did not answer.',
      '',
      '## Principles',
      '',
      '- **Accessibility by default**: It is built into components.',
      '- **Honor individuals**: People adapt the default.',
      '- **Learn before, not after**: Research comes first.',
      '',
      '## Tokens',
      '',
      '- `md.ref.*`: The menu of values.',
      '- `md.sys.*`: The decisions.',
      '- `md.comp.*`: The parts of a component.',
      '',
      '## Atlas',
      '',
      '- [Drawer](/atlas/components/drawer): Material Design calls it "Side sheets".',
      '',
      '## Read',
      '',
      '- [Design tokens](https://m3.material.io/foundations/design-tokens/overview) (Material Design 3, Guidelines). Look for: the classes of tokens.',
      '- [Color system](https://m3.material.io/styles/color/system/overview) (Material Design 3, Guidelines). Look for: the colour roles.',
    ].join('\n'),
  )
})

test('the Markdown copy of a system leaves out the Atlas and the note on what it could not source when it has none, and gives an entry’s address whole once the site has a base address', () => {
  // Arrange
  const { limits: _limits, ...frontmatter } = MATERIAL_FILE.frontmatter
  const withoutNote: ContentFile = { ...MATERIAL_FILE, frontmatter }
  const withoutEntries = buildCatalog({
    contentFiles: [withoutNote],
    variantFiles: [],
  })
  const withEntries = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MATERIAL_FILE],
    variantFiles: [],
  })
  const [bareSystem] = withoutEntries.systems
  const [fullSystem] = withEntries.systems

  // Act
  const bare = bareSystem
    ? systemMarkdown(withoutEntries, [DRAWER_ROW], bareSystem)
    : ''
  const hosted = fullSystem
    ? systemMarkdown(
        withEntries,
        [DRAWER_ROW],
        fullSystem,
        'https://design-world.example',
      )
    : ''

  // Assert
  expect(bare).not.toContain('## Atlas')
  expect(bare).not.toContain('Not sourced')
  expect(hosted).toContain(
    '- [Drawer](https://design-world.example/atlas/components/drawer): Material Design calls it "Side sheets".',
  )
})

test('the systems’ list in Markdown links each system with its maker, its sentence and its count of sources, below the sentence that says what the index is', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const list = systemsList(catalog)

  // Assert
  expect(list).toBe(
    [
      'One page for each design system: what it is, whom it serves, its principles and its tokens, the entries of the Atlas it has a name for, and the official pages to read.',
      '',
      "- [Material Design](/systems/material-design), Google: Google's open-source design system. (2 sources)",
    ].join('\n'),
  )
})

test('the systems’ list in Markdown says that nothing is published while no system is written', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const list = systemsList(catalog)

  // Assert
  expect(list).toBe('Nothing is published yet.')
})

test('the copy Blume writes of a system on disk holds its maker and takes the base address from the build’s SITE_URL', () => {
  // Arrange
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })
  const context = { frontmatter: { title: 'Primer' }, children: '' }

  // Act
  const lines = systemPageMarkdown(context).split('\n')

  // Assert
  expect(lines).toContain('Maker: GitHub')
  expect(lines).toContain(
    '- [Primer](https://primer.style/) (GitHub, Website). Look for: the split into Product UI, Brand UI, the Brand toolkit and the shared foundations.',
  )
})

test('refuses to write a system for a page whose title is no system’s', () => {
  // Arrange
  const context = { frontmatter: { title: 'Drawer' }, children: '' }

  // Act
  const serialize = () => systemPageMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<SystemPage> is on a page titled "Drawer", which is no system. It belongs in the files under content/systems/ with type: system.',
  )
})

test('refuses to write a system for a page without a title', () => {
  // Arrange
  const context = { frontmatter: {}, children: '' }

  // Act
  const serialize = () => systemPageMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<SystemPage> is on a page titled undefined, which is no system. It belongs in the files under content/systems/ with type: system.',
  )
})

test('the copy Blume writes of the systems’ index lists every system on disk, linked, in the order of their titles', () => {
  // Arrange
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  const lines = systemsIndexMarkdown()
    .split('\n')
    .filter((line) => line.startsWith('- ['))
    .map((line) => line.slice(0, line.indexOf(')') + 1))

  // Assert
  expect(lines).toEqual([
    '- [Airbnb Design Language System](https://design-world.example/systems/airbnb)',
    '- [Apple Human Interface Guidelines](https://design-world.example/systems/apple-hig)',
    '- [Astryx](https://design-world.example/systems/astryx)',
    '- [Atlassian Design System](https://design-world.example/systems/atlassian-design-system)',
    '- [Bootstrap](https://design-world.example/systems/bootstrap)',
    '- [Liquid Glass](https://design-world.example/systems/liquid-glass)',
    '- [Material Design](https://design-world.example/systems/material-design)',
    '- [Primer](https://design-world.example/systems/primer)',
  ])
})
