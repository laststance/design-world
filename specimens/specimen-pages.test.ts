import { expect, test } from 'vitest'

import { buildCatalog } from '../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../lib/catalog.ts'

import { specimenCanonical, specimenPagePaths } from './specimen-pages.ts'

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
    describedAs: ['popup that blocks the page'],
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

/** Drawer as its file reads, so that Modal's near entry exists. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    ...MODAL_FILE.frontmatter,
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    describedAs: ['panel that slides in from the right'],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
          entryAddress: '/atlas/components/modal',
        },
      },
    },
  ])
})

test('builds no specimen page of a draft in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const build = () => specimenPagePaths(catalog, [])

  // Assert
  expect(build).toThrow(
    'No specimen in specimens/registry.ts runs variants/modal/modal--confirm.json.',
  )
})

test("names the specimen's entry as its canonical address, absolute once the site has one", () => {
  // Arrange
  const page = { entryAddress: '/atlas/components/modal' }

  // Act
  const canonicals = [
    specimenCanonical(page, undefined),
    specimenCanonical(page, new URL('https://design-world.example')),
  ]

  // Assert
  expect(canonicals).toEqual([
    '/atlas/components/modal',
    'https://design-world.example/atlas/components/modal',
  ])
})
