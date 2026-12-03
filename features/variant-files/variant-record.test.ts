import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'

import {
  stillPaths,
  variantRecord,
  variantRecordPaths,
  variantsWithoutAccessibilityTree,
  variantsWithoutStill,
} from './variant-record.ts'

/** Drawer as its file reads: a draft entry with three checks. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page behind it' }],
    prompt: 'Open the details in a drawer anchored to the right edge.',
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
    ],
    read: [],
    see: [],
    search: { keywords: ['panel', 'slides', 'right'] },
  },
}

/** Modal as its file reads: a draft entry. */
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

/** Push, a draft variant of Drawer with its still and its tree recorded. */
const PUSH_FILE: VariantFile = {
  path: 'variants/drawer/drawer--push.json',
  data: {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable and usable while one row is edited.',
    prompt: 'Open the details in a drawer that pushes the list narrower.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    status: 'draft',
  },
  hasStill: true,
  accessibilityTree: '- main\n',
}

/** Confirmation, a draft variant of Modal with neither still nor tree yet. */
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

test("gives an agent a variant's facts, its Prompt, its entry's checks and its two addresses", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE],
    showDrafts: true,
  })
  const [path] = variantRecordPaths(catalog)

  // Act
  const record = path
    ? variantRecord(path.props.entry, path.props.variant, null)
    : null

  // Assert
  expect(record).toEqual({
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable and usable while one row is edited.',
    prompt: 'Open the details in a drawer that pushes the list narrower.',
    platform: 'web',
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
    ],
    address: '/atlas/components/drawer?variant=drawer--push',
    specimenAddress: '/specimens/drawer--push',
  })
})

test("makes a record's addresses absolute once the site has a base address", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE],
    showDrafts: true,
  })
  const [path] = variantRecordPaths(catalog)

  // Act
  const record = path
    ? variantRecord(
        path.props.entry,
        path.props.variant,
        'https://design-world.example',
      )
    : null

  // Assert
  expect([record?.address, record?.specimenAddress]).toEqual([
    'https://design-world.example/atlas/components/drawer?variant=drawer--push',
    'https://design-world.example/specimens/drawer--push',
  ])
})

test('writes a JSON file for every variant the review build shows and for no other id', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE, CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const ids = variantRecordPaths(catalog).map((path) => path.params.id)

  // Assert
  expect(ids).toEqual(['drawer--push', 'modal--confirm'])
})

test('writes no JSON file and copies no still of a draft in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE, CONFIRM_FILE],
    showDrafts: false,
  })

  // Act
  const files = [variantRecordPaths(catalog), stillPaths(catalog)]

  // Assert
  expect(files).toEqual([[], []])
})

test('copies each still of the shown variants that have them, the narrow one under an id of its own', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [{ ...PUSH_FILE, hasNarrowStill: true }, CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const stills = stillPaths(catalog).map((path) => [
    path.params.id,
    path.props.variant.id,
    path.props.size,
  ])

  // Assert
  expect(stills).toEqual([
    ['drawer--push', 'drawer--push', 'window'],
    ['drawer--push.narrow', 'drawer--push', 'narrow'],
  ])
})

test('names every shown variant that has no still or no committed accessibility tree', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [{ ...PUSH_FILE, hasNarrowStill: true }, CONFIRM_FILE],
    showDrafts: true,
  })

  // Act
  const missing = [
    variantsWithoutStill(catalog),
    variantsWithoutAccessibilityTree(catalog),
  ]

  // Assert
  expect(missing).toEqual([
    ['variants/modal/modal--confirm.json'],
    ['variants/modal/modal--confirm.json'],
  ])
})

test("names a shown variant that has no still for a phone's stage, unless its own window is a phone's", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      { ...PUSH_FILE, hasStill: true, hasNarrowStill: false },
      {
        ...CONFIRM_FILE,
        data: {
          id: 'modal--confirm',
          entry: 'modal',
          title: 'Confirmation',
          origin: 'original',
          credit: 'Made for this site, November 2026',
          keptBecause: 'It asks one question.',
          prompt: 'Ask for the confirmation in a modal dialog.',
          platform: 'mobile',
          movesByItself: false,
          stillState: 'open',
          status: 'draft',
        },
        hasStill: true,
        hasNarrowStill: false,
      },
    ],
    showDrafts: true,
  })

  // Act
  const withoutStill = variantsWithoutStill(catalog)

  // Assert
  expect(withoutStill).toEqual(['variants/drawer/drawer--push.json'])
})
