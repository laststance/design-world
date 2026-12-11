import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type * as CatalogModule from '../../lib/catalog.ts'
import type { Catalog, ContentFile, VariantFile } from '../../lib/catalog.ts'

import { decisionMarkdown, decisionPageMarkdown } from './decision-markdown.ts'

// The checkout's own catalog, read once for this file. Outside a build each call of `loadCatalog` reads every file of the
// content again (a test may have changed one), and each serializer that Blume calls reads it afresh: a read of the whole
// content takes seconds under coverage on a runner of CI, once for each test. Nothing here changes a file, and the
// catalog holds no setting of the environment.
vi.mock('../../lib/catalog.ts', async (importOriginal) => {
  const catalog = await importOriginal<typeof CatalogModule>()
  let read: Catalog | undefined
  return {
    ...catalog,
    loadCatalog: (): Catalog => {
      read ??= catalog.loadCatalog()
      return read
    },
  }
})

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
      keptBecause: 'The list stays usable while one row is edited.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Push.tsx',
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

test('the Markdown copy of a decision carries its question, each variant with when to choose it and its address, then the article, the sources, what each entry is used for and the checks', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: VARIANT_FILES,
  })
  const [decision] = catalog.decisions

  // Act
  const markdown = decision ? decisionMarkdown(catalog, decision, ARTICLE) : ''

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
      '### Push',
      '',
      'Choose when: The reader goes back and forth between the list and the details.',
      '',
      'Address: /atlas/components/drawer?variant=drawer--push',
      '',
      'Data: /variants/drawer--push.json',
      '',
      'The two drawers look alike at rest.',
      '',
      '## Over the page',
      '',
      'An overlay drawer covers part of the page and dims the rest.',
      '',
      '## Read',
      '',
      '- [React Drawer](https://fluent2.microsoft.design/components/web/react/core/drawer/usage) (Microsoft Fluent 2, Guidelines). Look for: when to use an inline drawer.',
      '- [Side sheets](https://m3.material.io/components/side-sheets/guidelines) (Material Design 3, Guidelines). Look for: what the body area does.',
      '- [Drawer](https://atlassian.design/components/drawer/usage) (Atlassian Design System, Guidelines). Look for: the section on covered UI.',
      '- [inert HTML global attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert) (MDN, Reference). Look for: what inert takes away.',
      '',
      '## Used for',
      '',
      '- [Drawer](/atlas/components/drawer): A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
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
    variantFiles: VARIANT_FILES,
  })
  const [decision] = catalog.decisions

  // Act
  const markdown = decision
    ? decisionMarkdown(
        catalog,
        decision,
        ARTICLE,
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

test('the Markdown copy of the page decision names, under each variant, the address of the article set in its layout, the second one at an address of its own', () => {
  // Arrange
  vi.stubEnv('SITE_URL', '')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })
  const context = {
    frontmatter: {
      title: 'A long article: contents beside it, or its sections folded?',
    },
    children: 'A long article can hand its reader the whole of it at once.',
  }

  // Act
  const lines = decisionPageMarkdown(context).split('\n')

  // Assert
  expect(
    lines.filter(
      (line) =>
        line.startsWith('### ') || line.startsWith('Layout of this article: '),
    ),
  ).toEqual([
    '### Scrollspy states',
    'Layout of this article: /decisions/contents-beside-or-sections-folded',
    '### Help list with one or several panels open',
    'Layout of this article: /decisions/contents-beside-or-sections-folded/accordion--help-list',
  ])
})

test('the Markdown copy of a decision with one layout names no layout', () => {
  // Arrange
  const context = {
    frontmatter: { title: 'A skeleton or a spinner?' },
    children: 'Both say the same thing first.',
  }

  // Act
  const markdown = decisionPageMarkdown(context)

  // Assert
  expect(markdown).not.toContain('Layout of this article')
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
