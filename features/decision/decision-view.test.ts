import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, SourceFile, VariantFile } from '../../lib/catalog.ts'
import { useReviewHash } from '../../lib/review-hash.ts'

import { decisionPageView } from './decision-view.ts'

/** Drawer as its file reads: a draft entry with two variants. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer anchored to the right edge.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
    search: { keywords: ['side panel', 'slides', 'right'] },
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
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    notTheSameAs: [{ entry: 'drawer', difference: 'is anchored to an edge' }],
    prompt: 'Ask for the confirmation in a modal dialog.',
    checks: ['Tab stays inside.', 'Escape closes it.', 'Focus returns.'],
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
      keptBecause: 'The list stays usable while one row is edited.',
      prompt: 'Open the details in a drawer that pushes the list narrower.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      status: 'draft',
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
      keptBecause: 'The page stays in view but dimmed.',
      prompt: 'Open the details in a drawer that dims the rest of the page.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      status: 'draft',
      position: 1,
    },
    hasStill: true,
  },
]

/** The files of the four sources the decision names. */
const SOURCE_FILES: SourceFile[] = [
  {
    path: 'content/sources/fluent2-drawer-usage.yaml',
    data: {
      title: 'React Drawer',
      url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
      publisher: 'Microsoft Fluent 2',
      kind: 'Guidelines',
    },
  },
  {
    path: 'content/sources/m3-side-sheets-guidelines.yaml',
    data: {
      title: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/guidelines',
      publisher: 'Material Design 3',
      kind: 'Guidelines',
    },
  },
  {
    path: 'content/sources/atlassian-drawer-usage.yaml',
    data: {
      title: 'Drawer',
      url: 'https://atlassian.design/components/drawer/usage',
      publisher: 'Atlassian Design System',
      kind: 'Guidelines',
    },
  },
  {
    path: 'content/sources/mdn-inert.yaml',
    data: {
      title: 'inert HTML global attribute',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
      publisher: 'MDN',
      kind: 'Reference',
    },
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
    draft: true,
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
        source: 'fluent2-drawer-usage',
        lookFor: 'when to use an inline drawer',
        lastSeen: '2026-11-24',
        reviewHash: useReviewHash({
          url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
          lookFor: 'when to use an inline drawer',
        }),
      },
      {
        source: 'm3-side-sheets-guidelines',
        lookFor: 'what the body area does',
      },
      {
        source: 'atlassian-drawer-usage',
        lookFor: 'the section on covered UI',
      },
      { source: 'mdn-inert', lookFor: 'what inert takes away' },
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
  sourceFiles: SOURCE_FILES,
  variantFiles: VARIANT_FILES,
  showDrafts: true,
})

/** The day the pages below are judged from. */
const TODAY = new Date('2026-12-03T00:00:00.000Z')

test('a decision page gives its question, each variant with when to choose it in the decision’s order, and how much there is to compare, read and check', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const view = decisionPageView(CATALOG, address, TODAY, null)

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

test('the stage of a decision page holds the variants it compares, and its copy control copies the Prompt of the variant on the stage with every check of the decision', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside?variant=drawer--push'

  // Act
  const { firstScreen, firstScreenStyles } = decisionPageView(
    CATALOG,
    address,
    TODAY,
    null,
  )

  // Assert
  expect({
    subject: [firstScreen.subjectId, firstScreen.subjectTitle],
    variants: firstScreen.variants.map((variant) => [
      variant.id,
      variant.copyLabel,
      variant.frameTitle,
      variant.specimenAddress,
    ]),
    copyTextOfPush: firstScreen.variants[1]?.copyText,
    checks: [
      firstScreen.checks.length,
      firstScreen.checkCount,
      firstScreen.moreChecks,
    ],
    stylesNameBothVariants: ['drawer--overlay', 'drawer--push'].map((id) =>
      firstScreenStyles.includes(id),
    ),
  }).toEqual({
    subject: ['drawer-over-or-beside', 'A drawer over the page or beside it?'],
    variants: [
      [
        'drawer--overlay',
        'Copy prompt for Overlay + 6 checks',
        'Drawer, the Overlay variant, running',
        '/specimens/drawer--overlay',
      ],
      [
        'drawer--push',
        'Copy prompt for Push + 6 checks',
        'Drawer, the Push variant, running',
        '/specimens/drawer--push',
      ],
    ],
    copyTextOfPush: [
      'Open the details in a drawer that pushes the list narrower.',
      '',
      'Checks:',
      '- Escape closes the drawer.',
      '- Focus returns to the row that opened the drawer.',
      '- The drawer has a visible close button with an accessible name.',
      '- No part of the list lies under the drawer unless the list is dimmed.',
      '- In a window 390px wide the drawer is inside the window.',
      '- Tab reaches every control that looks usable.',
    ].join('\n'),
    checks: [5, '6 checks', '1 more'],
    stylesNameBothVariants: [true, true],
  })
})

test('the Read section of a decision page lists each source whole, with where it stands with the owner', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const { sourceSection } = decisionPageView(CATALOG, address, TODAY, null)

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
      row.state.words,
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
        'Seen Nov 24, 2026',
      ],
      [
        'Side sheets',
        'Material Design 3',
        'https://m3.material.io/components/side-sheets/guidelines',
        'what the body area does',
        'Not yet opened by the owner',
      ],
      [
        'Drawer',
        'Atlassian Design System',
        'https://atlassian.design/components/drawer/usage',
        'the section on covered UI',
        'Not yet opened by the owner',
      ],
      [
        'inert HTML global attribute',
        'MDN',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
        'what inert takes away',
        'Not yet opened by the owner',
      ],
    ],
  })
})

test('the Prompt section of a decision page gives each variant’s Prompt to copy, and the way to its entry opened on that variant', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const { promptRows, promptCount } = decisionPageView(
    CATALOG,
    address,
    TODAY,
    null,
  )

  // Assert
  expect({ promptCount, promptRows }).toEqual({
    promptCount: '2 Prompts',
    promptRows: [
      {
        id: 'drawer--overlay',
        title: 'Overlay',
        entryTitle: 'Drawer',
        entryAddress: '/atlas/components/drawer?variant=drawer--overlay',
        prompt: 'Open the details in a drawer that dims the rest of the page.',
        copyNameDetail: 'the Prompt for Overlay',
        copiedAnnouncement: 'Copied the Prompt for Overlay.',
      },
      {
        id: 'drawer--push',
        title: 'Push',
        entryTitle: 'Drawer',
        entryAddress: '/atlas/components/drawer?variant=drawer--push',
        prompt: 'Open the details in a drawer that pushes the list narrower.',
        copyNameDetail: 'the Prompt for Push',
        copiedAnnouncement: 'Copied the Prompt for Push.',
      },
    ],
  })
})

test('"Report a problem" on a decision page opens a new issue that names the page by its title and its address, absolute once the site has a base address', () => {
  // Arrange
  const address = '/decisions/drawer-over-or-beside'

  // Act
  const withoutBase = decisionPageView(CATALOG, address, TODAY, null)
  const withBase = decisionPageView(
    CATALOG,
    address,
    TODAY,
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

test('the decision’s tag refuses a page that is no decision’s, naming the page and where the tag belongs', () => {
  // Arrange
  const address = '/atlas/components/drawer'

  // Act
  const render = () => decisionPageView(CATALOG, address, TODAY, null)

  // Assert
  expect(render).toThrow(
    '<DecisionPage> is on /atlas/components/drawer, which is no decision’s page. It belongs in the files under content/decisions/ with type: decision.',
  )
})
