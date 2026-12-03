import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile, SourceFile, VariantFile } from '../../lib/catalog.ts'
import { useReviewHash } from '../../lib/review-hash.ts'

import { decisionMarkdown, decisionPageMarkdown } from './decision-markdown.ts'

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
      keptBecause: 'The list stays usable while one row is edited.',
      prompt: 'Open the details in a drawer that pushes the list narrower.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      status: 'draft',
    },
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

/** A draft decision as its file reads: Overlay against Push, with four sources, one of them seen, and five checks. */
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
    ],
  },
}

/** The article of the decision as Blume hands it to the tag's serializer: Markdown, its components converted. */
const ARTICLE = [
  'The two drawers look alike at rest.',
  '',
  '## Over the page',
  '',
  'An overlay drawer covers part of the page and dims the rest.',
].join('\n')

/** The day the copies below are judged from. */
const TODAY = new Date('2026-12-03T00:00:00.000Z')

test('the Markdown copy of a decision carries its question, each variant with when to choose it, its address and its Prompt, then the article, the sources and the checks', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })
  const [decision] = catalog.decisions

  // Act
  const markdown = decision
    ? decisionMarkdown(catalog, decision, ARTICLE, TODAY)
    : ''

  // Assert
  expect(markdown).toBe(
    [
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
      '',
      'Question: Does the page behind the drawer stay usable while the drawer is open?',
      '',
      '## Choose',
      '',
      '### Overlay',
      '',
      'Choose when: The details are one task to finish or put away.',
      '',
      'Address: /atlas/components/drawer?variant=drawer--overlay',
      '',
      'Data: /variants/drawer--overlay.json',
      '',
      'Prompt:',
      '',
      '> Open the details in a drawer that dims the rest of the page.',
      '',
      '### Push',
      '',
      'Choose when: The reader goes back and forth between the list and the details.',
      '',
      'Address: /atlas/components/drawer?variant=drawer--push',
      '',
      'Data: /variants/drawer--push.json',
      '',
      'Prompt:',
      '',
      '> Open the details in a drawer that pushes the list narrower.',
      '',
      'The two drawers look alike at rest.',
      '',
      '## Over the page',
      '',
      'An overlay drawer covers part of the page and dims the rest.',
      '',
      '## Read',
      '',
      '- [React Drawer](https://fluent2.microsoft.design/components/web/react/core/drawer/usage) (Microsoft Fluent 2, Guidelines). Look for: when to use an inline drawer. Seen Nov 24, 2026.',
      '- [Side sheets](https://m3.material.io/components/side-sheets/guidelines) (Material Design 3, Guidelines). Look for: what the body area does. Not yet opened by the owner.',
      '- [Drawer](https://atlassian.design/components/drawer/usage) (Atlassian Design System, Guidelines). Look for: the section on covered UI. Not yet opened by the owner.',
      '- [inert HTML global attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert) (MDN, Reference). Look for: what inert takes away. Not yet opened by the owner.',
      '',
      '## Check',
      '',
      '- Escape closes the drawer.',
      '- Focus returns to the row that opened the drawer.',
      '- The drawer has a visible close button with an accessible name.',
      '- No part of the list lies under the drawer unless the list is dimmed.',
      '- In a window 390px wide the drawer is inside the window.',
    ].join('\n'),
  )
})

test('the Markdown copy of a decision gives its variants’ addresses whole once the site has a base address', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })
  const [decision] = catalog.decisions

  // Act
  const markdown = decision
    ? decisionMarkdown(
        catalog,
        decision,
        ARTICLE,
        TODAY,
        'https://design-world.example',
      )
    : ''
  const addresses = markdown
    .split('\n')
    .filter((line) => /^(?:Address|Data): /u.test(line))

  // Assert
  expect(addresses).toEqual([
    'Address: https://design-world.example/atlas/components/drawer?variant=drawer--overlay',
    'Data: https://design-world.example/variants/drawer--overlay.json',
    'Address: https://design-world.example/atlas/components/drawer?variant=drawer--push',
    'Data: https://design-world.example/variants/drawer--push.json',
  ])
})

test('the copy Blume writes of the decision on disk holds the article that stands inside the tag, and takes the base address from the build’s SITE_URL', () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_SHOW_DRAFTS', '1')
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', '2026-12-03T09:00:00.000Z')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })
  const context = {
    frontmatter: { title: 'A drawer over the page or beside it?' },
    children: 'The two drawers look alike at rest.',
  }

  // Act
  const lines = decisionPageMarkdown(context).split('\n')

  // Assert
  expect(
    lines.filter(
      (line) =>
        line === 'The two drawers look alike at rest.' ||
        line.startsWith('Question: ') ||
        line.startsWith('Data: '),
    ),
  ).toEqual([
    'Question: Does the page behind the drawer stay usable while the drawer is open?',
    'Data: https://design-world.example/variants/drawer--overlay.json',
    'Data: https://design-world.example/variants/drawer--push.json',
    'The two drawers look alike at rest.',
  ])
})

test('refuses to write a decision for a page whose title is no decision’s', () => {
  // Arrange
  const context = { frontmatter: { title: 'Drawer' }, children: '' }

  // Act
  const serialize = () => decisionPageMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<DecisionPage> is on a page titled "Drawer", which is no decision. It belongs in the files under content/decisions/ with type: decision.',
  )
})

test('refuses to write a decision for a page without a title', () => {
  // Arrange
  const context = { frontmatter: {}, children: '' }

  // Act
  const serialize = () => decisionPageMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<DecisionPage> is on a page titled undefined, which is no decision.',
  )
})
