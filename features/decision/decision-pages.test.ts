import { expect, test } from 'vitest'

import { buildCatalog, loadCatalog, shownDecisions } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'

import { decisionLayoutPagePaths, decisionPagePaths } from './decision-pages.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Drawer as its file reads: a draft entry with two variants. */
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
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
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

/** Modal as its file reads: the entry Drawer is not the same as. */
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

/** The two variants of Drawer the decision compares, drafts both. */
const VARIANT_FILES: VariantFile[] = ['overlay', 'push'].map((slug) => ({
  path: `variants/drawer/drawer--${slug}.json`,
  data: {
    id: `drawer--${slug}`,
    entry: 'drawer',
    title: slug,
    origin: 'original',
    credit: 'Made for this site, November 2026',
    added: '2026-12-05',
    keptBecause: 'It shows one way to open the details.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Components.tsx',
  },
}))

/** The four sources the decision names, each written whole. */
const READ_SOURCES = [
  'fluent2-drawer-usage',
  'm3-side-sheets-guidelines',
  'atlassian-drawer-usage',
  'mdn-inert',
].map((id) => ({
  title: id,
  url: `https://sources.example/${id}`,
  publisher: 'A publisher',
  kind: 'Guidelines',
  lookFor: 'what the page says of drawers',
}))

/** A decision as its file reads: Overlay against Push. */
const DECISION_FILE: ContentFile = {
  path: 'content/decisions/drawer-over-or-beside.mdx',
  frontmatter: {
    title: 'A drawer over the page or beside it?',
    description:
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
    type: 'decision',
    date: '2026-12-03',
    question:
      'Does the page behind the drawer stay usable while the drawer is open?',
    variants: [
      { id: 'drawer--overlay', chooseWhen: 'The details are one task.' },
      { id: 'drawer--push', chooseWhen: 'The reader goes back and forth.' },
    ],
    read: READ_SOURCES,
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the row that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'No part of the list lies under the drawer unless the list is dimmed.',
      'In a window 390px wide the drawer is inside the window.',
    ],
  },
}

/** The files of the site, as both builds read them. */
const FILES = {
  contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
  variantFiles: VARIANT_FILES,
}

/** The decision's page as Blume's snapshot of the site lists it. */
const DECISION_ROUTE = {
  path: '/decisions/drawer-over-or-beside',
  entryId: 'decisions/drawer-over-or-beside.mdx',
}

test('the decision route has one page for each decision the build shows, with its title, its sentence, its address and the content entry its body is rendered from', () => {
  // Arrange
  const catalog = buildCatalog({ ...FILES })
  const routes = [
    { path: '/', entryId: 'index.mdx' },
    DECISION_ROUTE,
    {
      path: '/atlas/components/drawer',
      entryId: 'atlas/components/drawer.mdx',
    },
  ]

  // Act
  const paths = decisionPagePaths(catalog, routes)

  // Assert
  expect(paths).toEqual([
    {
      params: { slug: 'drawer-over-or-beside' },
      props: {
        page: {
          title: 'A drawer over the page or beside it?',
          description:
            'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
          address: '/decisions/drawer-over-or-beside',
          entryId: 'decisions/drawer-over-or-beside.mdx',
        },
      },
    },
  ])
})

test('the route stops the build when Blume has no page at a shown decision’s address, naming the file and the address: the two would disagree on what the build shows', () => {
  // Arrange
  const catalog = buildCatalog({ ...FILES })
  const routesWithoutTheDecision = [{ path: '/', entryId: 'index.mdx' }]

  // Act
  const list = () => decisionPagePaths(catalog, routesWithoutTheDecision)

  // Assert
  expect(list).toThrow(
    'The catalog has the decision content/decisions/drawer-over-or-beside.mdx, but Blume has no page at /decisions/drawer-over-or-beside: the catalog and Blume disagree on what the site holds.',
  )
})

test('the layout route has one page for the folded layout of the page decision, at its own address, with the decision’s title, its sentence and the content entry the decision’s page renders', () => {
  // Arrange
  const catalog = loadCatalog()
  const routes = shownDecisions(catalog).map((decision) => ({
    path: decision.address,
    entryId: `decisions/${decision.id}.mdx`,
  }))

  // Act
  const paths = decisionLayoutPagePaths(catalog, routes)

  // Assert
  expect(paths).toEqual([
    {
      params: {
        slug: 'contents-beside-or-sections-folded',
        variant: 'accordion--help-list',
      },
      props: {
        page: {
          title: 'A long article: contents beside it, or its sections folded?',
          description:
            'Contents beside a long article keep every part of it in sight and in reach, and folded sections keep the page short for a reader who needs one part, so the choice follows how much of the article a reader needs.',
          address:
            '/decisions/contents-beside-or-sections-folded/accordion--help-list',
          entryId: 'decisions/contents-beside-or-sections-folded.mdx',
        },
      },
    },
  ])
})
