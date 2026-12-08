import { expect, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type * as CatalogModule from '../../lib/catalog.ts'
import type { Catalog, ContentFile } from '../../lib/catalog.ts'

import {
  galleryListMarkdown,
  pickListMarkdown,
  pickMarkdown,
  pickPageMarkdown,
} from './gallery-markdown.ts'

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

/** What Drawer is used for, as its file writes it: 3 sentences, 265 characters. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** Drawer as its file reads, with one other name. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['Side panel'],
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

/** The Galleries page as its file reads: two galleries. */
const GALLERIES_FILE: ContentFile = {
  path: 'content/galleries/index.mdx',
  frontmatter: {
    title: 'Galleries and picks',
    description: 'Where to look when you need to see one made.',
    type: 'galleries',
    galleries: [
      {
        id: 'first-gallery',
        name: 'First [Gallery]',
        url: 'https://first.example/',
        kind: 'Screens of shipped products',
        category: 'screens-and-flows',
        goodFor: 'Whole screens.',
        openWhen: 'You compare flows.',
      },
      {
        id: 'second-gallery',
        name: 'Second Gallery',
        url: 'https://second.example/',
        kind: 'Components to copy',
        category: 'components',
        goodFor: 'Parts you copy.',
        openWhen: 'You need code.',
      },
    ],
  },
}

/** A pick, with the name of one part an entry carries. */
const PICK_FILE: ContentFile = {
  path: 'content/galleries/picks/side-panels.mdx',
  frontmatter: {
    title: 'Side panels',
    description: 'Panels that open from the edge of a screen.',
    type: 'pick',
    mode: 'center',
    lookFor: [
      { title: 'Where it comes from', text: 'It opens from its edge.' },
      { title: 'How it closes', text: 'A control and Escape close it.' },
      { title: 'What is behind it', text: 'The page is dimmed or in use.' },
    ],
    findIn: [
      {
        gallery: 'first-gallery',
        title: 'Drawer screens',
        url: 'https://first.example/drawers',
        lookFor: 'How each one closes.',
      },
      {
        gallery: 'second-gallery',
        title: 'Drawer components',
        url: 'https://second.example/drawer',
        lookFor: 'How the panel is built.',
      },
    ],
    parts: ['drawer', 'Nothing carries this name'],
  },
}

test('writes the list of galleries as Markdown: the words that say each link leaves the site, then each gallery linked with what it holds, its site, what it is good for and when to open it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [GALLERIES_FILE],
    variantFiles: [],
  })

  // Act
  const markdown = galleryListMarkdown(catalog)

  // Assert
  expect(markdown).toBe(
    [
      'Each link leaves this site. What is written here is our own account of the gallery, and nothing of its own is copied.',
      '',
      '- [First \\[Gallery\\]](https://first.example/) (Screens of shipped products, first.example). Good for: Whole screens. Open it when: You compare flows.',
      '- [Second Gallery](https://second.example/) (Components to copy, second.example). Good for: Parts you copy. Open it when: You need code.',
    ].join('\n'),
  )
})

test('writes the list of picks as Markdown with absolute addresses once the site has a base address', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })

  // Act
  const markdown = pickListMarkdown(catalog, 'https://design-world.example')

  // Assert
  expect(markdown).toBe(
    [
      'Choose a kind of screen to see what to look for.',
      '',
      '- [Side panels](https://design-world.example/galleries/picks/side-panels): Panels that open from the edge of a screen.',
    ].join('\n'),
  )
})

test('writes the empty state alone for both lists while the site has none, with no words that lead into them', () => {
  // Arrange
  const catalog = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const galleries = galleryListMarkdown(catalog)
  const picks = pickListMarkdown(catalog)

  // Assert
  expect(galleries).toBe('Nothing is published yet.')
  expect(picks).toBe('Nothing is published yet.')
})

test('writes a pick page as Markdown: the sentence, what to look for, where to look with each gallery and the entries found through the catalog, and no component tag', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })
  const pick = catalog.picks[0]

  // Act
  const markdown = pick ? pickMarkdown(catalog, pick) : ''

  // Assert
  expect(markdown).toBe(
    [
      'Panels that open from the edge of a screen.',
      '## Look for',
      [
        '- **Where it comes from.** It opens from its edge.',
        '- **How it closes.** A control and Escape close it.',
        '- **What is behind it.** The page is dimmed or in use.',
      ].join('\n'),
      '## Where to look',
      [
        '- [Drawer screens](https://first.example/drawers) (First [Gallery], Gallery). Look for: How each one closes.',
        '- [Drawer components](https://second.example/drawer) (Second Gallery, Gallery). Look for: How the panel is built.',
      ].join('\n'),
      '## In the Atlas',
      '- [Drawer](/atlas/components/drawer): A drawer is a panel anchored to an edge of the screen.',
    ].join('\n\n'),
  )
})

test('leaves the Atlas section out of a pick’s Markdown while no entry carries a name of its parts', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })
  const pick = catalog.picks[0]

  // Act
  const markdown = pick ? pickMarkdown(catalog, pick) : ''

  // Assert
  expect(markdown).not.toContain('## In the Atlas')
  expect(markdown).toContain('## Where to look')
})

test('refuses to write the copy of a page whose title is no pick’s: the tag belongs on pick pages only', () => {
  // Arrange
  const context = { frontmatter: { title: 'Nothing' } }

  // Act
  const copy = () => pickPageMarkdown(context)

  // Assert
  expect(copy).toThrow(
    '<PickPage /> is on a page titled "Nothing", which is no pick. It belongs in the files under content/galleries/picks/ with type: pick.',
  )
})

test('writes the copy of a pick of the site’s own content, read from the files on disk: what to look for, where to look with its galleries, and no component tag', () => {
  // Arrange
  const context = { frontmatter: { title: 'Data tables' } }

  // Act
  const markdown = pickPageMarkdown(context)

  // Assert
  expect(markdown).toContain('## Look for')
  expect(markdown).toContain('(The Component Gallery, Gallery)')
  expect(markdown).not.toContain('<PickPage')
})
