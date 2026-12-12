import { expect, test } from 'vitest'

import { buildCatalog } from '../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../lib/catalog.ts'

import { specimenPagePaths } from './specimen-pages.ts'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Modal as its file reads: an entry of the Components area. */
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
    describedAsJa: ['ページを止めるポップアップ', 'ページを止める'],
    notTheSameAs: [{ entry: 'drawer', difference: 'is anchored to an edge' }],
    usedFor: MODAL_USED_FOR,
    checks: [
      'Escape closes the dialog.',
      'Focus returns.',
      'Tab stays inside.',
    ],
    read: [],
    see: [],
    search: {
      keywords: [
        'popup',
        'blocks',
        'page',
        'ページを止めるポップアップ',
        'ページを止める',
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
    describedAsJa: ['右から出てくるパネル', '右から出てくる'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page behind it' }],
    search: {
      keywords: [
        'panel',
        'slides',
        'right',
        '右から出てくるパネル',
        '右から出てくる',
      ],
    },
  },
}

/** Confirmation, a variant of Modal. */
const CONFIRM_FILE: VariantFile = {
  path: 'variants/modal/modal--confirm.json',
  data: {
    id: 'modal--confirm',
    entry: 'modal',
    title: 'Confirmation',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    added: '2026-12-05',
    keptBecause: 'One question, two answers.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'modal/Confirmation.tsx',
  },
}

test('builds a specimen page for each variant, titled with its entry and variant, with a link to the entry on that variant (#492)', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
  })

  // Act
  const paths = specimenPagePaths(catalog)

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
            'Scripts are off in this browser, and the specimen runs only as a script: this variant has no still to show in its place.',
          entryLink: {
            title: 'Modal',
            address: '/atlas/components/modal?variant=modal--confirm',
          },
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
  })

  // Act
  const paths = specimenPagePaths(catalog)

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
  })

  // Act
  const paths = specimenPagePaths(catalog)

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
  })

  // Act
  const page = specimenPagePaths(catalog)[0]?.props.page

  // Assert
  expect([page?.still, page?.withoutScriptsWords]).toEqual([
    null,
    'Scripts are off in this browser, and the specimen runs only as a script: this variant has no still to show in its place.',
  ])
})
