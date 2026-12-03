import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, SourceFile, VariantFile } from '../../lib/catalog.ts'

import { decisionPagePaths } from './decision-pages.ts'

/** Drawer as its file reads: a draft entry with two variants. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer anchored to the right edge.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
    search: { keywords: ['side panel', 'slides', 'right'] },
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

/** The two variants of Drawer the decision compares, drafts both. */
const VARIANT_FILES: VariantFile[] = ['overlay', 'push'].map((slug) => ({
  path: `variants/drawer/drawer--${slug}.json`,
  data: {
    id: `drawer--${slug}`,
    entry: 'drawer',
    title: slug,
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'It shows one way to open the details.',
    prompt: 'Open the details in a drawer.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  },
}))

/** The files of the four sources the decision names. */
const SOURCE_FILES: SourceFile[] = [
  'fluent2-drawer-usage',
  'm3-side-sheets-guidelines',
  'atlassian-drawer-usage',
  'mdn-inert',
].map((id) => ({
  path: `content/sources/${id}.yaml`,
  data: {
    title: id,
    url: `https://sources.example/${id}`,
    publisher: 'A publisher',
    kind: 'Guidelines',
  },
}))

/** A draft decision as its file reads: Overlay against Push. */
const DECISION_FILE: ContentFile = {
  path: 'content/decisions/drawer-over-or-beside.mdx',
  frontmatter: {
    title: 'A drawer over the page or beside it?',
    description:
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
    type: 'decision',
    draft: true,
    question:
      'Does the page behind the drawer stay usable while the drawer is open?',
    variants: [
      { id: 'drawer--overlay', chooseWhen: 'The details are one task.' },
      { id: 'drawer--push', chooseWhen: 'The reader goes back and forth.' },
    ],
    read: [
      { source: 'fluent2-drawer-usage', lookFor: 'when to use each' },
      { source: 'm3-side-sheets-guidelines', lookFor: 'the body area' },
      { source: 'atlassian-drawer-usage', lookFor: 'covered UI' },
      { source: 'mdn-inert', lookFor: 'what inert takes away' },
    ],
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
  sourceFiles: SOURCE_FILES,
  variantFiles: VARIANT_FILES,
}

/** The decision's page as Blume's snapshot of the site lists it. */
const DECISION_ROUTE = {
  path: '/decisions/drawer-over-or-beside',
  entryId: 'decisions/drawer-over-or-beside.mdx',
}

test('the decision route has one page for each decision the build shows, with its title, its sentence, its address and the content entry its body is rendered from', () => {
  // Arrange
  const catalog = buildCatalog({ ...FILES, showDrafts: true })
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

test('a draft decision has no page in the production build, whatever pages Blume lists', () => {
  // Arrange
  const catalog = buildCatalog({ ...FILES, showDrafts: false })

  // Act
  const paths = decisionPagePaths(catalog, [DECISION_ROUTE])

  // Assert
  expect(paths).toEqual([])
})

test('the route stops the build when Blume has no page at a shown decision’s address, naming the file and the address: the two would disagree on what the build shows', () => {
  // Arrange
  const catalog = buildCatalog({ ...FILES, showDrafts: true })
  const routesWithoutTheDecision = [{ path: '/', entryId: 'index.mdx' }]

  // Act
  const list = () => decisionPagePaths(catalog, routesWithoutTheDecision)

  // Assert
  expect(list).toThrow(
    'The build shows the decision content/decisions/drawer-over-or-beside.mdx, but Blume has no page at /decisions/drawer-over-or-beside: the catalog and Blume disagree on what this build shows.',
  )
})
