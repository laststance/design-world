import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'

import {
  stillPaths,
  VARIANT_RECORD_VERSION,
  variantIndexRecord,
  variantRecord,
  variantRecordPaths,
} from './variant-record.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Drawer as its file reads: a draft entry with three checks. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page behind it' }],
    usedFor: DRAWER_USED_FOR,
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
    ],
    read: [],
    see: [],
    search: {
      keywords: [
        'panel',
        'slides',
        'right',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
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
    area: 'components',
    otherNames: [],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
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

/** Push, a draft variant of Drawer with its still and its tree recorded. */
const PUSH_FILE: VariantFile = {
  path: 'variants/drawer/drawer--push.json',
  data: {
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    added: '2026-12-05',
    keptBecause: 'The list stays readable and usable while one row is edited.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'drawer/Push.tsx',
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
    added: '2026-12-05',
    keptBecause: 'One question, two answers.',
    platform: 'web',
    movesByItself: false,
    stillState: 'open',
    specimen: 'modal/Confirmation.tsx',
  },
}

test("gives an agent a variant's facts, what its entry is used for, its entry's checks and its two addresses", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE],
  })
  const [path] = variantRecordPaths(catalog)

  // Act
  const record = path
    ? variantRecord(path.props.entry, path.props.variant, null)
    : null

  // Assert
  expect(record).toEqual({
    version: 1,
    id: 'drawer--push',
    entry: 'drawer',
    title: 'Push',
    origin: 'original',
    credit: 'Made for this site, November 2026',
    keptBecause: 'The list stays readable and usable while one row is edited.',
    choice: null,
    usedFor:
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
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

// protects=a variant's JSON file tells an agent which variant of a trial the product chose, and that none was recorded
// where the trial named none (#479: production's /variants/applied-filters--preset-bar.json dropped the field);
// fails_when=a trial's record leaves its choice out or says the wrong one; no_claim=the Markdown copy, which
// entry-markdown.test.ts reads
test('says in the file of each variant kept from a trial whether the product chose it, and that no choice was recorded where the trial named none', () => {
  // Arrange
  const trialVariant = (
    id: string,
    chosen: boolean | undefined,
  ): VariantFile => ({
    path: `variants/drawer/${id}.json`,
    data: {
      id,
      entry: 'drawer',
      title: id,
      origin: 'trial',
      credit:
        'Made for this site, December 2026, from an idea tried in a product',
      added: '2026-12-06',
      keptBecause: 'The list stays in view.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Push.tsx',
      ...(chosen === undefined ? {} : { chosen }),
      sourceHash:
        'bf154bd54be89ab3a3d4d9d18ba56c5c1cd28a837a77ba529631dbd2a130cf97',
    },
  })
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      trialVariant('drawer--rail', true),
      trialVariant('drawer--sheet', false),
      trialVariant('drawer--tray', undefined),
    ],
  })

  // Act
  const choices = variantRecordPaths(catalog).map(({ props }) => {
    const record = variantRecord(props.entry, props.variant, null)
    return [record.id, record.choice]
  })

  // Assert
  expect(choices).toEqual([
    ['drawer--rail', 'Chosen in the product'],
    ['drawer--sheet', 'Not chosen in the product'],
    ['drawer--tray', 'No choice was recorded'],
  ])
})

test("makes a record's addresses absolute once the site has a base address", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE],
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
  })

  // Act
  const ids = variantRecordPaths(catalog).map((path) => path.params.id)

  // Assert
  expect(ids).toEqual(['drawer--push', 'modal--confirm'])
})

test('copies each still of the shown variants that have them, the narrow one under an id of its own', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [{ ...PUSH_FILE, hasNarrowStill: true }, CONFIRM_FILE],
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

test('lists every shown variant in a versioned index with its entry and JSON address, and makes addresses absolute with a site URL', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE, CONFIRM_FILE],
  })

  // Act
  const relative = variantIndexRecord(catalog, null)
  const absolute = variantIndexRecord(catalog, 'https://design-world.example')

  // Assert
  expect(VARIANT_RECORD_VERSION).toBe(1)
  expect(relative).toEqual({
    version: 1,
    variants: [
      {
        id: 'drawer--push',
        entry: 'drawer',
        title: 'Push',
        origin: 'original',
        platform: 'web',
        dataAddress: '/variants/drawer--push.json',
        address: '/atlas/components/drawer?variant=drawer--push',
        specimenAddress: '/specimens/drawer--push',
      },
      {
        id: 'modal--confirm',
        entry: 'modal',
        title: 'Confirmation',
        origin: 'original',
        platform: 'web',
        dataAddress: '/variants/modal--confirm.json',
        address: '/atlas/components/modal?variant=modal--confirm',
        specimenAddress: '/specimens/modal--confirm',
      },
    ],
  })
  expect(absolute.variants[0]).toMatchObject({
    dataAddress: 'https://design-world.example/variants/drawer--push.json',
    address:
      'https://design-world.example/atlas/components/drawer?variant=drawer--push',
    specimenAddress: 'https://design-world.example/specimens/drawer--push',
  })
})

test('lists no variants in the versioned index when the build shows none', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const index = variantIndexRecord(catalog, undefined)

  // Assert
  expect(index).toEqual({ version: 1, variants: [] })
})
