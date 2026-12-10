import { expect, test } from 'vitest'

import { buildCatalog, loadCatalog } from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'

import { decisionPageView } from './decision-view.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Drawer as its file reads: a draft entry with two variants. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    usedFor: DRAWER_USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
    search: {
      keywords: [
        'side panel',
        'slides',
        'right',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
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
    area: 'components',
    otherNames: [],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    describedAsJa: ['画面に出る部品', '名前を知らない部品'],
    notTheSameAs: [{ entry: 'drawer', difference: 'is anchored to an edge' }],
    usedFor: MODAL_USED_FOR,
    checks: ['Tab stays inside.', 'Escape closes it.', 'Focus returns.'],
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

/** The two variants of Drawer the decision compares, drafts both. */
const VARIANT_FILES: VariantFile[] = [
  {
    path: 'variants/drawer/drawer--push.json',
    data: {
      id: 'drawer--push',
      entry: 'drawer',
      title: 'Push',
      origin: 'original',
      credit: 'Made for this site, November 2026',
      added: '2026-12-05',
      keptBecause: 'The list stays usable while one row is edited.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Push.tsx',
      position: 2,
    },
    hasStill: true,
  },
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
      position: 1,
    },
    hasStill: true,
  },
]

/** A draft decision as its file reads: Overlay against Push, with four sources, one of them seen, and six checks. */
const DECISION_FILE: ContentFile = {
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
    read: [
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
        title: 'inert HTML global attribute',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
        publisher: 'MDN',
        kind: 'Reference',
        lookFor: 'what inert takes away',
      },
    ],
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the row that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'No part of the list lies under the drawer unless the list is dimmed.',
      'In a window 390px wide the drawer is inside the window.',
      'Tab reaches every control that looks usable.',
    ],
  },
}

/** The review build's catalog of the files above. */
const CATALOG = buildCatalog({
  contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
  variantFiles: VARIANT_FILES,
})

test('a decision page gives its question, each variant with when to choose it in the decision’s order, and how much there is to compare, read and check', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const view = decisionPageView(CATALOG, address, null)

  // Assert
  expect({
    question: view.decision.question,
    facts: view.facts,
    chooseRows: view.chooseRows,
  }).toEqual({
    question:
      'Does the page behind the drawer stay usable while the drawer is open?',
    facts: ['2 variants', '4 sources', '6 checks'],
    chooseRows: [
      {
        variantId: 'drawer--overlay',
        title: 'Overlay',
        chooseWhen: 'The details are one task to finish or put away.',
      },
      {
        variantId: 'drawer--push',
        title: 'Push',
        chooseWhen:
          'The reader goes back and forth between the list and the details.',
      },
    ],
  })
})

test('the stage of a decision page holds the variants it compares, beside the decision’s checks and no Used for of its own', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside?variant=drawer--push'

  // Act
  const { firstScreen, firstScreenStyles } = decisionPageView(
    CATALOG,
    address,
    null,
  )

  // Assert
  expect({
    subject: [firstScreen.subjectId, firstScreen.subjectTitle],
    variants: firstScreen.variants.map((variant) => [
      variant.id,
      variant.frameTitle,
      variant.specimenAddress,
    ]),
    usedFor: firstScreen.usedFor,
    checks: [firstScreen.checks.length, firstScreen.checkCount],
    stylesNameBothVariants: ['drawer--overlay', 'drawer--push'].map((id) =>
      firstScreenStyles.includes(id),
    ),
  }).toEqual({
    subject: ['drawer-over-or-beside', 'A drawer over the page or beside it?'],
    variants: [
      [
        'drawer--overlay',
        'Drawer, the Overlay variant, running',
        '/specimens/drawer--overlay',
      ],
      [
        'drawer--push',
        'Drawer, the Push variant, running',
        '/specimens/drawer--push',
      ],
    ],
    usedFor: null,
    checks: [6, '6 checks'],
    stylesNameBothVariants: [true, true],
  })
})

test('the Read section of a decision page lists each source whole: its title, its address and what to look for', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const { sourceSection } = decisionPageView(CATALOG, address, null)

  // Assert
  expect({
    heading: sourceSection.heading,
    id: sourceSection.id,
    count: sourceSection.count,
    rows: sourceSection.rows.map((row) => [
      row.title,
      row.publisher,
      row.url,
      row.lookFor,
    ]),
  }).toEqual({
    heading: 'Read',
    id: 'read',
    count: '4 sources',
    rows: [
      [
        'React Drawer',
        'Microsoft Fluent 2',
        'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
        'when to use an inline drawer',
      ],
      [
        'Side sheets',
        'Material Design 3',
        'https://m3.material.io/components/side-sheets/guidelines',
        'what the body area does',
      ],
      [
        'Drawer',
        'Atlassian Design System',
        'https://atlassian.design/components/drawer/usage',
        'the section on covered UI',
      ],
      [
        'inert HTML global attribute',
        'MDN',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
        'what inert takes away',
      ],
    ],
  })
})

test('the Used for section of a decision page gives each entry the variants belong to once, with what it is used for and the way to it', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const { usedForRows, usedForCount } = decisionPageView(CATALOG, address, null)

  // Assert
  expect({ usedForCount, usedForRows }).toEqual({
    usedForCount: '1 entry',
    usedForRows: [
      {
        id: 'drawer',
        entryTitle: 'Drawer',
        entryAddress: '/atlas/components/drawer',
        usedFor:
          'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      },
    ],
  })
})

test('"Report a problem" on a decision page opens a new issue that names the page by its title and its address, absolute once the site has a base address', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const withoutBase = decisionPageView(CATALOG, address, null)
  const withBase = decisionPageView(
    CATALOG,
    address,
    'https://design-world.example',
  )

  // Assert
  expect([
    withoutBase.reportProblemAddress,
    withBase.reportProblemAddress,
  ]).toEqual([
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20A%20drawer%20over%20the%20page%20or%20beside%20it%3F&body=Page%3A%20%2Fdecisions%2Fdrawer-over-or-beside%0A%0AWhat%20is%20wrong%3A%0A',
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20A%20drawer%20over%20the%20page%20or%20beside%20it%3F&body=Page%3A%20https%3A%2F%2Fdesign-world.example%2Fdecisions%2Fdrawer-over-or-beside%0A%0AWhat%20is%20wrong%3A%0A',
  ])
})

test('the page decision’s folded layout is the decision’s page again, with its sections folded, the switch to both layouts and "Report a problem" naming the layout’s own address', () => {
  // Arrange
  const address =
    '/decisions/contents-beside-or-sections-folded/accordion--help-list'

  // Act
  const view = decisionPageView(loadCatalog(), address, null)

  // Assert
  expect(view.decision.id).toBe('contents-beside-or-sections-folded')
  expect(view.layout).toBe('sections-folded')
  expect(
    view.layoutLinks.map((link) => [link.label, link.ariaCurrent]),
  ).toEqual([
    ['Scrollspy', undefined],
    ['Accordion', 'page'],
  ])
  expect(view.facts).toEqual(['2 variants', '5 sources', '5 checks'])
  expect(view.reportProblemAddress).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20A%20long%20article%3A%20contents%20beside%20it%2C%20or%20its%20sections%20folded%3F&body=Page%3A%20%2Fdecisions%2Fcontents-beside-or-sections-folded%2Faccordion--help-list%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('the decision’s tag refuses a page that is no decision’s, naming the page and where the tag belongs', () => {
  // Arrange
  const address = '/atlas/components/drawer'

  // Act
  const render = () => decisionPageView(CATALOG, address, null)

  // Assert
  expect(render).toThrow(
    "<DecisionPage> is on /atlas/components/drawer, which is no decision's page. It belongs in the files under content/decisions/ with type: decision.",
  )
})
