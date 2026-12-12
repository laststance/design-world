import { expect, test } from 'vitest'

import { buildCatalog, loadCatalog, shownEntries } from '../../lib/catalog.ts'
import type { Catalog, ContentFile, VariantFile } from '../../lib/catalog.ts'
import { readInventory } from '../../lib/inventory.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'

import { entryMarkdown } from './entry-markdown.ts'
import { entryNameFacts, entryPageView } from './entry-view.ts'

/** The site's catalog, read once for the file's tests that read the real content: each read takes seconds under coverage. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the site's catalog the first time a test asks, and hands the same catalog to every later test.
 *
 * @returns The catalog of the checkout's content.
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Drawer as its file reads: a draft with two sources to read and none to see. */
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
    usedFor: DRAWER_USED_FOR,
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
      {
        title: 'The Dialog element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog',
        publisher: 'MDN',
        kind: 'Reference',
        lookFor: 'show() against showModal()',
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

/** Modal as its file reads: published, with no other names and a place to see it. */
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
    usedFor: MODAL_USED_FOR,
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
]

test('shows the other names as plain text under "Also called"', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect(view.nameFacts).toEqual([
    { label: 'Also called', names: ['side panel', 'slide-over'] },
  ])
})

test('has no "Also called" text for an entry without other names', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/modal', null, [])

  // Assert
  expect(view.nameFacts).toEqual([])
})

test('shows the kinds the sources name under "Kinds" and not under "Also called", so the page never says a drawer is also called a push drawer', () => {
  // Arrange
  const drawerWithKinds: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      kinds: ['Push drawer', 'Overlay drawer'],
      search: {
        keywords: [
          'side panel',
          'slide-over',
          'push drawer',
          'overlay drawer',
          'slides',
          'right',
          '画面に出る部品',
          '名前を知らない部品',
        ],
      },
    },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawerWithKinds, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect(view.nameFacts).toEqual([
    { label: 'Also called', names: ['side panel', 'slide-over'] },
    { label: 'Kinds', names: ['Push drawer', 'Overlay drawer'] },
  ])
})

test('leaves out of "Also called" an other name that is only the title in its plural or with other spaces, hyphens or letters, so the page never says Drawer is also called Drawers', () => {
  // Arrange
  const drawerWithSpellings: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      otherNames: ['Drawers', 'side panel', 'draw-er', 'DRAWER'],
      search: {
        keywords: [
          'drawers',
          'side panel',
          'draw-er',
          'drawer',
          'slides',
          'right',
          '画面に出る部品',
          '名前を知らない部品',
        ],
      },
    },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawerWithSpellings, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect(view.nameFacts).toEqual([
    { label: 'Also called', names: ['side panel'] },
  ])
})

test('shows two spellings of one other name as one name under "Also called", the first the file writes, so the page never says Text box and Textbox (#810)', () => {
  // Arrange
  const otherNames = [
    'Text box',
    'side panel',
    'Textbox',
    'Landmarks',
    'Landmark',
    'Side-panel',
  ]
  const drawerWithTwoSpellings: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      otherNames,
      search: {
        keywords: deriveSearchKeywords(
          otherNames,
          ['panel that slides in from the right', 'slides in from the right'],
          ['画面に出る部品', '名前を知らない部品'],
        ),
      },
    },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawerWithTwoSpellings, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect(view.nameFacts).toEqual([
    { label: 'Also called', names: ['Text box', 'side panel', 'Landmarks'] },
  ])
})

test('no live entry shows two spellings of one name under "Also called", nor a spelling of its title: Text input, Select, Avatar group and Landmark regions each show one (#810)', () => {
  // Arrange
  const catalog = catalogOnce()
  /** One name written without its letter case, spaces, hyphens, underscores or a plural s. */
  const spellingOf = (name: string): string =>
    name
      .toLowerCase()
      .replaceAll(/[\s_-]+/gu, '')
      .replace(/(?<=[a-z])(?<!s)s$/u, '')

  // Act
  const entriesWithTwoSpellings = shownEntries(catalog).flatMap((entry) => {
    const shown = entryNameFacts(entry).find(
      (fact) => fact.label === 'Also called',
    )
    const spellings = [entry.title, ...(shown?.names ?? [])].map(spellingOf)
    return new Set(spellings).size < spellings.length ? [entry.id] : []
  })

  // Assert
  expect(entriesWithTwoSpellings).toEqual([])
})

// protects=a reader who knows a design system sees on the entry page that the system has no such thing, as the copy
// says (#833); fails_when=the page leaves out a system read to have none, or says it of an entry nobody looked for in
// every system; no_claim=how the rows look, which tests/site/entry-page.spec.ts reads in the built page
test('Toast\'s page says under "In design systems" that Apple\'s guidelines and Primer have no equivalent, and Drawer\'s page, not looked for in every system, says it of none (#833)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const toast = entryPageView(catalog, '/atlas/components/toast', null, rows)
  const drawer = entryPageView(catalog, '/atlas/components/drawer', null, rows)

  // Assert
  expect(toast.systemsWithNoEquivalent).toEqual([
    'Apple Human Interface Guidelines',
    'Primer',
  ])
  expect(drawer.systemsWithNoEquivalent).toEqual([])
})

// protects=an agent that reads an entry's copy and a reader who reads its page are told the same of each design system
// (#833); fails_when=the page and the copy list different systems' names or different systems with no equivalent, for
// any live entry; no_claim=the words of a row, which the copy's own tests hold
test('every live entry\'s page lists under "In design systems" the same rows as its Markdown copy, the names and the systems with no equivalent alike (#833)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const entriesThatDiffer = shownEntries(catalog).flatMap((entry) => {
    const view = entryPageView(catalog, entry.address, null, rows)
    const pageRows = [
      ...view.systemNames.map(
        ({ name, url, systemTitle }) => `- ${systemTitle}: [${name}](${url})`,
      ),
      ...view.systemsWithNoEquivalent.map(
        (systemTitle) => `- ${systemTitle}: no equivalent`,
      ),
    ]
    const copyRows = entryMarkdown(catalog, entry, rows)
      .split('\n')
      .filter((line) => /^- [^[]+: (?:\[|no equivalent$)/u.test(line))
    return pageRows.join('\n') === copyRows.join('\n') ? [] : [entry.id]
  })

  // Assert
  expect(entriesThatDiffer).toEqual([])
})

test('names each near entry with its difference and a link to its page', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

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
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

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

test("names the page's title as the entry's row on its area's index names it", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect(view.sharedTitleStyles).toBe(
    '#blume-content article > h1 { width: fit-content; animation: none; view-transition-name: entry-title-drawer; view-transition-class: site-shared; }',
  )
})

test('puts the variants the review build publishes on the stage of the first screen', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect([
    view.firstScreen.variants.map((variant) => variant.id),
    view.firstScreenStyles.includes('[data-entry-variant="drawer--push"]'),
  ]).toEqual([['drawer--overlay', 'drawer--push'], true])
})

test('gives the sources to read as a section with its count, and leaves See out when it is empty', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/drawer', null, [])

  // Assert
  expect(
    view.sourceSections.map((section) => ({
      heading: section.heading,
      id: section.id,
      count: section.count,
    })),
  ).toEqual([
    {
      heading: 'Read',
      id: 'read',
      count: '2 sources',
    },
  ])
})

test('leaves Read out when it is empty and keeps See', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(catalog, '/atlas/components/modal', null, [])

  // Assert
  expect(
    view.sourceSections.map((section) => [section.heading, section.count]),
  ).toEqual([['See', '1 place']])
})

test('reports a problem with the full address of the page once the site has one', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })

  // Act
  const view = entryPageView(
    catalog,
    '/atlas/components/drawer',
    'https://design-world.example',
    [],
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
    variantFiles: VARIANT_FILES,
  })

  // Act
  const render = () => entryPageView(catalog, '/atlas', null, [])

  // Assert
  expect(render).toThrow(
    "<EntryPage /> is on /atlas, which is no entry's page.",
  )
})
