import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import { pickPageView } from './pick-view.ts'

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
        name: 'First Gallery',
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

/** A pick whose parts are named by a title in another case and by a name no entry carries. */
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

test('works out a pick page: the count of things to look for, the places as rows of sources led by their gallery, and the entries found through the catalog', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })

  // Act
  const view = pickPageView(
    catalog,
    '/galleries/picks/side-panels',
    'https://design-world.example',
  )

  // Assert
  expect(view.lookForCount).toBe('3 things')
  expect(view.findInSection).toEqual({
    heading: 'Where to look',
    id: 'where-to-look',
    count: '2 places',
    rows: [
      {
        title: 'Drawer screens',
        url: 'https://first.example/drawers',
        publisher: 'First Gallery',
        kind: 'Gallery',
        lookFor: 'How each one closes.',
      },
      {
        title: 'Drawer components',
        url: 'https://second.example/drawer',
        publisher: 'Second Gallery',
        kind: 'Gallery',
        lookFor: 'How the panel is built.',
      },
    ],
  })
  expect(view.partRows).toEqual([
    {
      title: 'Drawer',
      address: '/atlas/components/drawer',
      note: 'A drawer is a panel anchored to an edge of the screen.',
      titleStyle:
        'view-transition-name: entry-title-drawer; view-transition-class: site-shared',
    },
  ])
  expect(view.partCount).toBe('1 entry')
})

test('names the page in the issue link: its title and its address as the site gives it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })

  // Act
  const view = pickPageView(
    catalog,
    '/galleries/picks/side-panels/',
    'https://design-world.example',
  )

  // Assert
  expect(view.reportProblemAddress).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Side%20panels&body=Page%3A%20https%3A%2F%2Fdesign-world.example%2Fgalleries%2Fpicks%2Fside-panels%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('has no entry to list while no entry carries a name of the parts, so that the page leaves its section out', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })

  // Act
  const view = pickPageView(catalog, '/galleries/picks/side-panels', null)

  // Assert
  expect(view.partRows).toEqual([])
  expect(view.partCount).toBe('0 entries')
})

test('refuses a page that is no pick’s, which the tag must not be put on', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [GALLERIES_FILE, PICK_FILE],
    variantFiles: [],
  })

  // Act
  const view = () => pickPageView(catalog, '/galleries/picks/nothing', null)

  // Assert
  expect(view).toThrow(
    "<PickPage /> is on /galleries/picks/nothing, which is no pick's page. It belongs in the files under content/galleries/picks/ with type: pick.",
  )
})
