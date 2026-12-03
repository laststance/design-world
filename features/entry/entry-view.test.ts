import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, SourceFile, VariantFile } from '../../lib/catalog.ts'
import { useReviewHash } from '../../lib/review-hash.ts'

import { entryPageView } from './entry-view.ts'

/** Drawer as its file reads: a draft with two sources to read and none to see. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: ['side panel', 'slide-over'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [
      {
        entry: 'modal',
        difference: 'blocks the page behind it until it is closed',
      },
    ],
    prompt: 'Open the details in a drawer anchored to the right edge.',
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the control that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'Everything in the drawer can be reached and left with the keyboard alone.',
    ],
    read: [
      {
        source: 'm3-side-sheets-overview',
        lookFor: 'the difference between a standard and a modal side sheet',
      },
      {
        source: 'mdn-dialog-element',
        lookFor: 'show() against showModal()',
        lastSeen: '2026-11-24',
        reviewHash: useReviewHash({
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog',
          lookFor: 'show() against showModal()',
        }),
      },
    ],
    see: [],
    search: { keywords: ['side panel', 'slide-over', 'slides', 'right'] },
  },
}

/** Modal as its file reads: published, with no other names and a place to see it. */
const MODAL_FILE: ContentFile = {
  path: 'content/atlas/components/modal.mdx',
  frontmatter: {
    title: 'Modal',
    description: 'A modal is a dialog that blocks the page behind it.',
    type: 'term',
    draft: false,
    mode: 'wide',
    area: 'components',
    otherNames: [],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    notTheSameAs: [
      {
        entry: 'drawer',
        difference: 'is anchored to an edge and can leave the page usable',
      },
    ],
    prompt: 'Ask for the confirmation in a modal dialog centred on the screen.',
    checks: [
      'With the dialog open, Tab never reaches the page behind it.',
      'Escape closes the dialog.',
      'Focus returns to the control that opened the dialog.',
    ],
    read: [],
    see: [
      {
        source: 'component-gallery-modal',
        lookFor: 'the names each design system gives it',
      },
    ],
    search: { keywords: ['popup', 'blocks', 'page'] },
  },
}

/** The files of the three sources the two entries name. */
const SOURCE_FILES: SourceFile[] = [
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
  {
    path: 'content/sources/component-gallery-modal.yaml',
    data: {
      title: 'The Component Gallery',
      url: 'https://component.gallery/components/modal/',
      publisher: 'The Component Gallery',
      kind: 'Gallery',
    },
  },
]

/** The index pages every entry needs: the Atlas's and the one of its area. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** Two draft variants of Drawer. */
const VARIANT_FILES: VariantFile[] = [
  {
    path: 'variants/drawer/drawer--overlay.json',
    data: {
      id: 'drawer--overlay',
      entry: 'drawer',
      title: 'Overlay',
      origin: 'original',
      credit: 'Made for this site, November 2026',
      keptBecause: 'The page stays in view but dimmed.',
      prompt: 'Open the details in a drawer from the right that dims the rest.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      status: 'draft',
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
      keptBecause:
        'The list stays readable and usable while one row is edited.',
      prompt: 'Open the details in a drawer that pushes the list narrower.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      status: 'draft',
    },
  },
]

test('shows the other names as plain text, joined by commas', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(view.otherNames).toBe('side panel, slide-over')
})

test('has no "Also called" text for an entry without other names', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/modal',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(view.otherNames).toBe('')
})

test('names each near entry with its difference and a link to its page', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(view.nearEntries).toEqual([
    {
      title: 'Modal',
      difference: 'blocks the page behind it until it is closed',
      address: '/atlas/components/modal',
    },
  ])
})

test('lists the variants the review build publishes in the Variants section, each linking the entry on it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect([
    view.variantRows.map((row) => [row.title, row.address]),
    view.variantCount,
  ]).toEqual([
    [
      ['Overlay', '/atlas/components/drawer?variant=drawer--overlay'],
      ['Push', '/atlas/components/drawer?variant=drawer--push'],
    ],
    '2 variants',
  ])
})

test("words each row's Copy after its variant: what completes its name and what it announces", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(
    view.variantRows.map((row) => [row.copyNameDetail, row.copiedAnnouncement]),
  ).toEqual([
    ['the Prompt for Overlay', 'Copied the Prompt for Overlay.'],
    ['the Prompt for Push', 'Copied the Prompt for Push.'],
  ])
})

test("names the page's title as the entry's row on its area's index names it", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(view.sharedTitleStyles).toBe(
    '#blume-content article > h1 { width: fit-content; animation: none; view-transition-name: entry-title-drawer; view-transition-class: site-shared; }',
  )
})

test('puts the variants the review build publishes on the stage of the first screen', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect([
    view.firstScreen.variants.map((variant) => variant.copyLabel),
    view.firstScreenStyles.includes('[data-entry-variant="drawer--push"]'),
  ]).toEqual([
    ['Copy prompt for Overlay + 4 checks', 'Copy prompt for Push + 4 checks'],
    true,
  ])
})

test('lists no variant and puts none on the stage when every variant of a published entry is a draft in production', () => {
  // Arrange
  const publishedDrawerFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, draft: false },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, publishedDrawerFile, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: false,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect([
    view.variantRows,
    view.firstScreen.variants,
    view.firstScreenStyles,
  ]).toEqual([[], [], ''])
})

test('gives each source to read its state with the owner, and leaves See out when it is empty', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(
    view.sourceSections.map((section) => ({
      heading: section.heading,
      id: section.id,
      count: section.count,
      states: section.rows.map((row) => row.state.words),
    })),
  ).toEqual([
    {
      heading: 'Read',
      id: 'read',
      count: '2 sources',
      states: ['Not yet opened by the owner', 'Seen Nov 24, 2026'],
    },
  ])
})

test('leaves Read out when it is empty and keeps See', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/modal',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(
    view.sourceSections.map((section) => [section.heading, section.count]),
  ).toEqual([['See', '1 place']])
})

test('counts the checks', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    null,
  )

  // Assert
  expect(view.checkCount).toBe('4 checks')
})

test('reports a problem with the full address of the page once the site has one', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    new Date('2026-11-30T09:00:00Z'),
    'https://design-world.example',
  )

  // Assert
  expect(view.reportProblemAddress).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Drawer&body=Page%3A%20https%3A%2F%2Fdesign-world.example%2Fatlas%2Fcomponents%2Fdrawer%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('refuses to render an entry on a page that is no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })

  // Act
  const render = () =>
    entryPageView(catalog, '/atlas', new Date('2026-11-30T09:00:00Z'), null)

  // Assert
  expect(render).toThrow(
    "<EntryPage /> is on /atlas, which is no entry's page.",
  )
})
