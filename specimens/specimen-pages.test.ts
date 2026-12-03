import { expect, test } from 'vitest'

import { buildCatalog } from '../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../lib/catalog.ts'

import { specimenPagePaths } from './specimen-pages.ts'

/** Modal as its file reads: a draft entry of the Components area. */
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
    checks: [
      'Escape closes the dialog.',
      'Focus returns.',
      'Tab stays inside.',
    ],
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

/** Drawer as its file reads, so that Modal's near entry exists. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    ...MODAL_FILE.frontmatter,
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page behind it' }],
    search: { keywords: ['panel', 'slides', 'right'] },
  },
}

/** Confirmation, a draft variant of Modal. */
const CONFIRM_FILE: VariantFile = {
  path: 'variants/modal/modal--confirm.json',
  data: {
    id: 'modal--confirm',
    entry: 'modal',
    title: 'Confirmation',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'One question, two answers.',
    prompt: 'Ask for the confirmation in a modal dialog with two buttons.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  },
}

test('builds a specimen page for each variant the review build shows, titled with its entry and variant', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const paths = specimenPagePaths(catalog, ['modal--confirm'])

  // Assert
  expect(paths).toEqual([
    {
      params: { id: 'modal--confirm' },
      props: {
        page: {
          variantId: 'modal--confirm',
          stillState: 'open',
          title: 'Modal, Confirmation variant - Design World',
          still: null,
          withoutScriptsWords:
            'Scripts are off in this browser, and the specimen runs only as a script: no still of it is taken yet to show in its place.',
        },
      },
    },
  ])
})

test("gives a specimen page its variant's picture, which stands in for a specimen whose script has not come", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [{ ...CONFIRM_FILE, hasStill: true }],
    showDrafts: true,
  })

  // Act
  const paths = specimenPagePaths(catalog, ['modal--confirm'])

  // Assert
  expect(paths[0]?.props.page.still).toEqual({
    address: '/stills/modal--confirm.png',
    description: 'Modal, the Confirmation variant, in its open state',
    window: { widthPx: 1024, heightPx: 576 },
  })
})

test("a specimen page read without scripts says that it shows the still in the specimen's place, once its variant has one", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [{ ...CONFIRM_FILE, hasStill: true }],
    showDrafts: true,
  })

  // Act
  const paths = specimenPagePaths(catalog, ['modal--confirm'])

  // Assert
  expect(paths[0]?.props.page.withoutScriptsWords).toBe(
    'Scripts are off in this browser, so this page shows a still of the specimen: the specimen itself runs only as a script.',
  )
})

test('a specimen page read without scripts promises no still while its variant awaits its first one, and says only that the specimen runs as a script', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const page = specimenPagePaths(catalog, ['modal--confirm'])[0]?.props.page

  // Assert
  expect([page?.still, page?.withoutScriptsWords]).toEqual([
    null,
    'Scripts are off in this browser, and the specimen runs only as a script: no still of it is taken yet to show in its place.',
  ])
})

test('builds no specimen page of a draft in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
    showDrafts: false,
  })

  // Act
  const paths = specimenPagePaths(catalog, ['modal--confirm'])

  // Assert
  expect(paths).toEqual([])
})

test('fails the build on a shown variant that no specimen runs, naming its file', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const build = () => specimenPagePaths(catalog, [])

  // Assert
  expect(build).toThrow(
    'No specimen in lib/specimen-files.ts runs variants/modal/modal--confirm.json.',
  )
})
