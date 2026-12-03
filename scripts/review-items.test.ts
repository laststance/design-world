import { expect, test } from 'vitest'

import { useReviewHash, variantReviewHash } from '../lib/review-hash.ts'

import { itemName, waitingItems } from './review-items.ts'
import type { ProjectFiles } from './review-items.ts'

/** The day the reviews below run on. */
const TODAY = new Date('2026-12-03T09:00:00Z')

/** The frontmatter of Drawer without its sources: a draft entry of the Components area. */
const DRAWER = {
  title: 'Drawer',
  description: 'A drawer is a panel anchored to an edge of the screen.',
  type: 'term',
  draft: true,
  area: 'components',
  otherNames: ['side panel'],
  describedAs: [
    'panel that slides in from the right',
    'slides in from the right',
  ],
  notTheSameAs: [
    { entry: 'modal', difference: 'blocks the page behind it until closed' },
  ],
  prompt: 'Open the details in a drawer anchored to the right edge.',
  checks: [
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
  ],
  search: { keywords: ['side panel', 'slides', 'right'] },
}

/** The frontmatter of Modal, the near entry Drawer names: a draft with no source. */
const MODAL = {
  title: 'Modal',
  description: 'A modal is a dialog that blocks the page behind it.',
  type: 'term',
  draft: true,
  area: 'components',
  otherNames: ['dialog'],
  describedAs: ['popup that blocks the page', 'blocks the page'],
  notTheSameAs: [
    { entry: 'drawer', difference: 'is anchored to an edge of the screen' },
  ],
  prompt: 'Ask for the confirmation in a modal dialog centred on the screen.',
  checks: [
    'With the dialog open, Tab never reaches the page behind it.',
    'Escape closes the dialog.',
    'Focus returns to the control that opened the dialog.',
  ],
  read: [],
  see: [],
  search: { keywords: ['dialog', 'popup', 'blocks', 'page'] },
}

/** The JSON of Drawer's Push variant, a draft made for the site. */
const PUSH = {
  id: 'drawer--push',
  entry: 'drawer',
  title: 'Push',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The list stays usable while one row is edited.',
  prompt: 'Open the details in a drawer that pushes the list narrower.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  status: 'draft',
}

/**
 * Gives a project that holds Drawer with the sources and the variants given.
 *
 * @param sources - Drawer's `read` and `see` lists.
 * @param variants - The JSON of each of Drawer's variants, with its own code.
 * @returns The project's files, as the catalog's reader gives them.
 */
function projectWith(
  sources: {
    readonly read: readonly object[]
    readonly see: readonly object[]
  },
  variants: readonly {
    readonly data: { readonly id: string } & Readonly<Record<string, unknown>>
    readonly ownCode: string
  }[],
): ProjectFiles {
  return {
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      {
        path: 'content/atlas/components/index.mdx',
        frontmatter: { title: 'Components' },
      },
      {
        path: 'content/atlas/components/drawer.mdx',
        frontmatter: { ...DRAWER, ...sources },
      },
      { path: 'content/atlas/components/modal.mdx', frontmatter: MODAL },
    ],
    sourceFiles: [
      {
        path: 'content/sources/m3-side-sheets-overview.yaml',
        data: {
          title: 'Side sheets',
          url: 'https://m3.material.io/components/side-sheets/overview',
          publisher: 'Material Design 3',
          kind: 'Guidelines',
        },
      },
      {
        path: 'content/sources/mdn-dialog-element.yaml',
        data: {
          title: 'The Dialog element',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog',
          publisher: 'MDN',
          kind: 'Reference',
        },
      },
    ],
    variantFiles: variants.map(({ data, ownCode }) => ({
      path: `variants/drawer/${data.id}.json`,
      data,
      ownCode,
    })),
    checkedVariantsFile: {
      path: 'content/checked-variants.json',
      data: variants.map(({ data }) => data.id),
    },
  }
}

test('a link nobody has opened waits, with the page, its place in the page’s list, the source and what to look for there', () => {
  // Arrange
  const files = projectWith(
    {
      read: [
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'the two kinds of side sheet',
        },
      ],
      see: [
        { source: 'mdn-dialog-element', lookFor: 'show() against showModal()' },
      ],
    },
    [],
  )

  // Act
  const items = waitingItems(files, TODAY)

  // Assert
  expect(items).toEqual([
    {
      kind: 'link',
      reviewHash:
        'b0f8639fce77cc097950fa44df7d8726d54fd1dbec7b323dacf8fd07f3b8d08d',
      file: 'content/atlas/components/drawer.mdx',
      list: 'read',
      index: 0,
      page: 'Drawer',
      source: {
        title: 'Side sheets',
        url: 'https://m3.material.io/components/side-sheets/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the two kinds of side sheet',
      },
      waits: 'new',
    },
    {
      kind: 'link',
      reviewHash:
        '290b89914bda536c9ee16fc3ef4f6fb3b4c65c16cdb32bc752d7c34da30baf62',
      file: 'content/atlas/components/drawer.mdx',
      list: 'see',
      index: 0,
      page: 'Drawer',
      source: {
        title: 'The Dialog element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog',
        publisher: 'MDN',
        kind: 'Reference',
        lookFor: 'show() against showModal()',
      },
      waits: 'new',
    },
  ])
})

test('a link the owner saw within 180 days does not wait; one seen longer ago waits again, and so does one whose address or what to look for changed since its review', () => {
  // Arrange
  const sideSheets = 'https://m3.material.io/components/side-sheets/overview'
  const dialog =
    'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog'
  const files = projectWith(
    {
      read: [
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'the two kinds of side sheet',
          lastSeen: '2026-11-24',
          reviewHash: useReviewHash({
            url: sideSheets,
            lookFor: 'the two kinds of side sheet',
          }),
        },
        {
          source: 'mdn-dialog-element',
          lookFor: 'show() against showModal()',
          lastSeen: '2026-03-01',
          reviewHash: useReviewHash({
            url: dialog,
            lookFor: 'show() against showModal()',
          }),
        },
      ],
      see: [
        {
          source: 'mdn-dialog-element',
          lookFor: 'what closes a dialog',
          lastSeen: '2026-11-24',
          reviewHash: useReviewHash({
            url: dialog,
            lookFor: 'the closing of a dialog',
          }),
        },
      ],
    },
    [],
  )

  // Act
  const waiting = waitingItems(files, TODAY).map(
    (item) => `${itemName(item)}: ${item.waits}`,
  )

  // Assert
  expect(waiting).toEqual([
    'content/atlas/components/drawer.mdx, read[1]: stale',
    'content/atlas/components/drawer.mdx, see[0]: changed',
  ])
})

test('a draft variant waits, with the page that runs it, what it promises and its entry’s checks; a checked one does not', () => {
  // Arrange
  const pushCode = 'export default function Push() {\n  return null\n}\n'
  const overlay = { ...PUSH, id: 'drawer--overlay', title: 'Overlay' }
  const files = projectWith({ read: [], see: [] }, [
    { data: PUSH, ownCode: pushCode },
    {
      data: {
        ...overlay,
        status: 'checked',
        reviewHash: variantReviewHash({ data: overlay, code: 'overlay' }),
      },
      ownCode: 'overlay',
    },
  ])

  // Act
  const items = waitingItems(files, TODAY)

  // Assert
  expect(items).toEqual([
    {
      kind: 'variant',
      reviewHash:
        'a1bd3a269899adcac8ccc727716e9744cc37ec2fb5ae2cffd96975365954a980',
      file: 'variants/drawer/drawer--push.json',
      id: 'drawer--push',
      title: 'Push',
      entry: 'Drawer',
      address: '/atlas/components/drawer?variant=drawer--push',
      specimen: '/specimens/drawer--push',
      prompt: 'Open the details in a drawer that pushes the list narrower.',
      keptBecause: 'The list stays usable while one row is edited.',
      credit: 'Made for this site, November 2026',
      isRebuild: false,
      checks: [
        'Escape closes the drawer.',
        'Focus returns to the control that opened the drawer.',
        'The drawer has a visible close button with an accessible name.',
      ],
      waits: 'new',
    },
  ])
})

test('a checked variant whose own code or text changed since its review waits again, and a change of nothing but its place among the variants leaves it reviewed', () => {
  // Arrange
  const reviewedCode = 'export default function Push() {\n  return null\n}\n'
  const reviewed = {
    ...PUSH,
    status: 'checked',
    reviewHash: variantReviewHash({ data: PUSH, code: reviewedCode }),
  }
  const projects = [
    [{ data: reviewed, ownCode: reviewedCode }],
    [{ data: reviewed, ownCode: `${reviewedCode}// one line more\n` }],
    [
      {
        data: { ...reviewed, prompt: 'Open the details beside the list.' },
        ownCode: reviewedCode,
      },
    ],
    [{ data: { ...reviewed, position: 3 }, ownCode: reviewedCode }],
  ].map((variants) => projectWith({ read: [], see: [] }, variants))

  // Act
  const waiting = projects.map((files) =>
    waitingItems(files, TODAY).map((item) => `${item.file}: ${item.waits}`),
  )

  // Assert
  expect(waiting).toEqual([
    [],
    ['variants/drawer/drawer--push.json: changed'],
    ['variants/drawer/drawer--push.json: changed'],
    [],
  ])
})

test('a variant found elsewhere or tried in a session is a rebuild, and one made for the site is not', () => {
  // Arrange
  const sourceHash =
    '4c0d6f0e3a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b'
  const files = projectWith({ read: [], see: [] }, [
    { data: PUSH, ownCode: '' },
    {
      data: { ...PUSH, id: 'drawer--found', origin: 'found', sourceHash },
      ownCode: '',
    },
    {
      data: {
        ...PUSH,
        id: 'drawer--tried',
        origin: 'trial',
        sourceHash,
        chosen: true,
      },
      ownCode: '',
    },
  ])

  // Act
  const rebuilds = waitingItems(files, TODAY).map((item) =>
    item.kind === 'variant' ? `${item.id}: ${String(item.isRebuild)}` : null,
  )

  // Assert
  expect(rebuilds.toSorted()).toEqual([
    'drawer--found: true',
    'drawer--push: false',
    'drawer--tried: true',
  ])
})
