import { expect, test } from 'vitest'

import { buildCatalog, entryById } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'

import { entryDecisionsBlocks, entryDecisionsView } from './entry-decisions.ts'

/** Drawer as its file reads: two sources to read and none to see. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['side panel', 'slide-over'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [
      {
        entry: 'modal',
        difference: 'blocks the page behind it until it is closed',
      },
    ],
    usedFor:
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'Everything in the drawer can be reached and left with the keyboard alone.',
    ],
    read: [
      {
        title: 'Side sheets',
        url: 'https://m3.material.io/components/side-sheets/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the difference between a standard and a modal side sheet',
      },
    ],
    see: [],
    search: {
      keywords: [
        'side panel',
        'slide-over',
        'slides',
        'right',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
  },
}

/** Modal as its file reads: no other names, a place to see it. */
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
    notTheSameAs: [
      {
        entry: 'drawer',
        difference: 'is anchored to an edge and can leave the page usable',
      },
    ],
    usedFor:
      'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.',
    checks: [
      'With the dialog open, Tab never reaches the page behind it.',
      'Escape closes the dialog.',
      'Focus returns to the control that opened the dialog.',
    ],
    read: [],
    see: [
      {
        title: 'The Component Gallery',
        url: 'https://component.gallery/components/modal/',
        publisher: 'The Component Gallery',
        kind: 'Gallery',
        lookFor: 'the names each design system gives it',
      },
    ],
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

/** Two variants of Drawer and one of Modal. */
const VARIANT_FILES: VariantFile[] = [
  {
    path: 'variants/drawer/drawer--overlay.json',
    data: {
      id: 'drawer--overlay',
      entry: 'drawer',
      title: 'Overlay',
      origin: 'original',
      credit: 'Made for this site, November 2026',
      added: '2026-12-05',
      keptBecause: 'The page stays in view but dimmed.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Overlay.tsx',
    },
  },
  {
    path: 'variants/drawer/drawer--push.json',
    data: {
      id: 'drawer--push',
      entry: 'drawer',
      title: 'Push',
      origin: 'original',
      credit: 'Made for this site, November 2026',
      added: '2026-12-05',
      keptBecause:
        'The list stays readable and usable while one row is edited.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Push.tsx',
    },
  },
  {
    path: 'variants/modal/modal--confirm.json',
    data: {
      id: 'modal--confirm',
      entry: 'modal',
      title: 'Confirmation',
      origin: 'original',
      credit: 'Made for this site, November 2026',
      added: '2026-12-05',
      keptBecause: 'One question, two answers, nothing else on the screen.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'modal/Confirmation.tsx',
    },
  },
]

/** The sources a decision names, each written whole. */
const DECISION_SOURCES = [
  {
    title: 'React Drawer',
    url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
    publisher: 'Microsoft Fluent 2',
    kind: 'Guidelines',
    lookFor: 'when to use an inline drawer',
  },
  {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/guidelines',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'what the body area does',
  },
  {
    title: 'Drawer',
    url: 'https://atlassian.design/components/drawer/usage',
    publisher: 'Atlassian Design System',
    kind: 'Guidelines',
    lookFor: 'the section on covered UI',
  },
  {
    title: 'inert',
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
    publisher: 'MDN',
    kind: 'Reference',
    lookFor: 'what inert takes away',
  },
]

/** A decision that compares the two variants of Drawer. */
const DRAWER_DECISION_FILE: ContentFile = {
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
      {
        id: 'drawer--overlay',
        chooseWhen: 'The details are one task to finish or put away.',
      },
      {
        id: 'drawer--push',
        chooseWhen:
          'The reader goes back and forth between the list and the details.',
      },
    ],
    read: DECISION_SOURCES,
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the row that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'No part of the list lies under the drawer unless the list is dimmed.',
      'In a window 390px wide the drawer is inside the window.',
    ],
  },
}

/** A second decision that compares an overlay drawer with a modal's confirmation, so that Drawer has two. */
const DRAWER_OR_MODAL_DECISION_FILE: ContentFile = {
  path: 'content/decisions/drawer-or-modal.mdx',
  frontmatter: {
    title: 'A drawer or a modal?',
    description:
      'A drawer lets the person look away from the question and a modal holds the page until it is answered.',
    type: 'decision',
    date: '2026-12-03',
    question: 'Must the person answer before anything else happens?',
    variants: [
      {
        id: 'drawer--overlay',
        chooseWhen: 'The details can wait while the person looks at the list.',
      },
      {
        id: 'modal--confirm',
        chooseWhen: 'One question must be answered first.',
      },
    ],
    read: DECISION_SOURCES,
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened it.',
      'With the dialog open, Tab never reaches the page behind it.',
      'The dialog has a visible close button with an accessible name.',
      'In a window 390px wide the dialog is inside the window.',
    ],
  },
}

test('lists the decision that compares a variant of the entry with its title, its address and its one sentence', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      DRAWER_DECISION_FILE,
    ],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryById(catalog, 'drawer')

  // Act
  const view = drawer ? entryDecisionsView(catalog, drawer) : undefined

  // Assert
  expect(view).toEqual({
    rows: [
      {
        title: 'A drawer over the page or beside it?',
        address: '/decisions/drawer-over-or-beside',
        summary:
          'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
      },
    ],
    count: '1 decision',
  })
})

test('counts every decision that compares a variant of the entry, each decision once', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      DRAWER_DECISION_FILE,
      DRAWER_OR_MODAL_DECISION_FILE,
    ],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryById(catalog, 'drawer')

  // Act
  const view = drawer ? entryDecisionsView(catalog, drawer) : undefined

  // Assert
  expect(view?.count).toBe('2 decisions')
  expect(view?.rows.map((row) => row.address)).toEqual([
    '/decisions/drawer-or-modal',
    '/decisions/drawer-over-or-beside',
  ])
})

test('lists no decision for an entry whose variants no decision compares', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      DRAWER_DECISION_FILE,
    ],
    variantFiles: VARIANT_FILES,
  })
  const modal = entryById(catalog, 'modal')

  // Act
  const view = modal ? entryDecisionsView(catalog, modal) : undefined

  // Assert
  expect(view).toEqual({ rows: [], count: '0 decisions' })
})

test('writes the Markdown of the Decisions as a heading and a list of titles linked with their one sentence', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      DRAWER_DECISION_FILE,
    ],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryById(catalog, 'drawer')

  // Act
  const blocks = drawer ? entryDecisionsBlocks(catalog, drawer) : []

  // Assert
  expect(blocks).toEqual([
    '## Decisions',
    '- [A drawer over the page or beside it?](/decisions/drawer-over-or-beside): An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
  ])
})

test('writes every address of the Decisions as an absolute one once the site has a base address', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      DRAWER_DECISION_FILE,
      DRAWER_OR_MODAL_DECISION_FILE,
    ],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryById(catalog, 'drawer')

  // Act
  const blocks = drawer
    ? entryDecisionsBlocks(catalog, drawer, 'https://design-world.example')
    : []

  // Assert
  expect(blocks[1]?.split('\n')).toEqual([
    '- [A drawer or a modal?](https://design-world.example/decisions/drawer-or-modal): A drawer lets the person look away from the question and a modal holds the page until it is answered.',
    '- [A drawer over the page or beside it?](https://design-world.example/decisions/drawer-over-or-beside): An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
  ])
})

test('writes no Decisions heading for an entry that no decision compares: a heading with nothing under it would promise a list', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      DRAWER_DECISION_FILE,
    ],
    variantFiles: VARIANT_FILES,
  })
  const modal = entryById(catalog, 'modal')

  // Act
  const blocks = modal ? entryDecisionsBlocks(catalog, modal) : ['no modal']

  // Assert
  expect(blocks).toEqual([])
})
