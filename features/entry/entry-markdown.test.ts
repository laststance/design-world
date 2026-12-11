import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog, entryTitled } from '../../lib/catalog.ts'
import type * as CatalogModule from '../../lib/catalog.ts'
import type { Catalog, ContentFile, VariantFile } from '../../lib/catalog.ts'

import { entryMarkdown, entryPageMarkdown } from './entry-markdown.ts'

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

/** A decision that compares the two variants of Drawer, as its file reads. */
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
        title: 'inert',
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

test('writes the whole entry as plain Markdown: definition, names, near entries, what it is used for, variants, sources and checks', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const markdown = drawer ? entryMarkdown(catalog, drawer, []) : 'no drawer'

  // Assert
  expect(markdown).toBe(
    [
      'A drawer is a panel anchored to an edge of the screen.',
      '',
      'Also called: side panel, slide-over.',
      '',
      'Not the same as:',
      '',
      '- [Modal](/atlas/components/modal): blocks the page behind it until it is closed',
      '',
      '## Used for',
      '',
      'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      '',
      '## Variants',
      '',
      '### Overlay',
      '',
      'Address: /atlas/components/drawer?variant=drawer--overlay',
      '',
      'Data: /variants/drawer--overlay.json',
      '',
      'Credit: Made for this site, November 2026',
      '',
      'Kept because: The page stays in view but dimmed.',
      '',
      '### Push',
      '',
      'Address: /atlas/components/drawer?variant=drawer--push',
      '',
      'Data: /variants/drawer--push.json',
      '',
      'Credit: Made for this site, November 2026',
      '',
      'Kept because: The list stays readable and usable while one row is edited.',
      '',
      '## Read',
      '',
      '- [Side sheets](https://m3.material.io/components/side-sheets/overview) (Material Design 3, Guidelines). Look for: the difference between a standard and a modal side sheet.',
      '- [The Dialog element](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) (MDN, Reference). Look for: show() against showModal().',
      '',
      '## Check',
      '',
      '- Escape closes the drawer.',
      '- Focus returns to the control that opened the drawer.',
      '- The drawer has a visible close button with an accessible name.',
      '- Everything in the drawer can be reached and left with the keyboard alone.',
    ].join('\n'),
  )
})

test('writes the kinds on a "Kinds" line of their own after "Also called", and leaves a plural of the title out of "Also called", so the search preview never says Drawer is also called Drawers or Push drawer', () => {
  // Arrange
  const drawerWithKindsAndPlural: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      otherNames: ['Drawers', 'side panel', 'slide-over'],
      kinds: ['Push drawer', 'Overlay drawer'],
      search: {
        keywords: [
          'drawers',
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
    contentFiles: [...INDEX_FILES, drawerWithKindsAndPlural, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const markdown = drawer ? entryMarkdown(catalog, drawer, []) : 'no drawer'

  // Assert
  expect(markdown).toContain(
    [
      'A drawer is a panel anchored to an edge of the screen.',
      '',
      'Also called: side panel, slide-over.',
      '',
      'Kinds: Push drawer, Overlay drawer.',
      '',
      'Not the same as:',
    ].join('\n'),
  )
})

test('lists the decisions that compare the entry under Decisions, between its Variants and its Read, each title linked with its one sentence', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const headings = (drawer ? entryMarkdown(catalog, drawer, []) : 'no drawer')
    .split('\n')
    .filter((line) => /^## |^- \[A drawer over/u.test(line))

  // Assert
  expect(headings).toEqual([
    '## Used for',
    '## Variants',
    '## Decisions',
    '- [A drawer over the page or beside it?](/decisions/drawer-over-or-beside): An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
    '## Read',
    '## Check',
  ])
})

// protects=an agent learns from the copy alone which variant of a trial the product chose, and that none was recorded
// where the trial named none (#479; the design document: the copy says "whether it was the one chosen"); fails_when=a
// trial's variant has no Choice line, a line says the wrong one, or a variant made for the site says it was up for a
// choice; no_claim=the stage's mark and the JSON file, which their own tests read
test('says of each variant kept from a trial whether the product chose it, and that no choice was recorded where the trial named none', () => {
  // Arrange
  const trialVariant = (
    id: string,
    title: string,
    position: number,
    chosen: boolean | undefined,
  ): VariantFile => ({
    path: `variants/drawer/${id}.json`,
    data: {
      id,
      entry: 'drawer',
      title,
      origin: 'trial',
      credit:
        'Made for this site, December 2026, from an idea tried in a product',
      added: '2026-12-06',
      keptBecause: 'The list stays in view.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Push.tsx',
      position,
      ...(chosen === undefined ? {} : { chosen }),
      sourceHash:
        'bf154bd54be89ab3a3d4d9d18ba56c5c1cd28a837a77ba529631dbd2a130cf97',
    },
  })
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      trialVariant('drawer--rail', 'Rail', 1, true),
      trialVariant('drawer--sheet', 'Sheet', 2, false),
      trialVariant('drawer--tray', 'Tray', 3, undefined),
      ...VARIANT_FILES,
    ],
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const markdown = drawer ? entryMarkdown(catalog, drawer, []) : 'no drawer'

  // Assert
  expect(
    markdown
      .split('\n')
      .filter((line) => line.startsWith('### ') || line.startsWith('Choice:')),
  ).toEqual([
    '### Rail',
    'Choice: Chosen in the product',
    '### Sheet',
    'Choice: Not chosen in the product',
    '### Tray',
    'Choice: No choice was recorded',
    '### Overlay',
    '### Push',
  ])
})

test('writes no Decisions heading in the copy of an entry that no decision compares', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: VARIANT_FILES,
  })
  const modal = entryTitled(catalog, 'Modal')

  // Act
  const markdown = modal ? entryMarkdown(catalog, modal, []) : 'no modal'

  // Assert
  expect(markdown).not.toContain('## Decisions')
})

test('once the site has a base address every address of the copy is absolute: an agent opens them from wherever the copy was pasted', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: VARIANT_FILES,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const markdown = drawer
    ? entryMarkdown(catalog, drawer, [], 'https://design-world.example')
    : 'no drawer'

  // Assert
  expect(
    markdown
      .split('\n')
      .filter((line) => /^- \[Modal\]|^Address:|^Data:/u.test(line)),
  ).toEqual([
    '- [Modal](https://design-world.example/atlas/components/modal): blocks the page behind it until it is closed',
    'Address: https://design-world.example/atlas/components/drawer?variant=drawer--overlay',
    'Data: https://design-world.example/variants/drawer--overlay.json',
    'Address: https://design-world.example/atlas/components/drawer?variant=drawer--push',
    'Data: https://design-world.example/variants/drawer--push.json',
  ])
})

test("the copy Blume writes takes the base address from the build's SITE_URL", () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_SHOW_DRAFTS', '1')
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', '2026-11-30T09:00:00.000Z')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  const markdown = entryPageMarkdown({ frontmatter: { title: 'Drawer' } })

  // Assert
  expect(markdown).toContain(
    'Data: https://design-world.example/variants/drawer--push.json',
  )
})

// protects=an agent that reads an entry's copy, and a reader who types a design system's name into the search, find what
// each system calls the thing (#828) and which systems were read to have none (#827); fails_when=the copy leaves out
// "In design systems", a name or its page, or says "no equivalent" of a system that has the thing; no_claim=the entry
// page's own rows, which the entry page's tests read
test('the copy lists what each design system calls the thing, each name linked to the system\'s own page, then each system read to have no equivalent, between "Also called" and "Not the same as" (#828, #827)', () => {
  // Arrange
  const context = { frontmatter: { title: 'Toast' } }

  // Act
  const markdown = entryPageMarkdown(context)

  // Assert
  expect(markdown).toContain(
    [
      'Also called: Snackbar, In-app notification.',
      '',
      'In design systems:',
      '',
      '- Astryx: [Toast](https://astryx.atmeta.com/components/Toast)',
      '- Atlassian Design System: [Flag](https://atlassian.design/components/flag)',
      '- Bootstrap: [Toasts](https://getbootstrap.com/docs/5.3/components/toasts/)',
      '- Material Design: [Snackbar](https://m3.material.io/components/snackbar/overview)',
      '- Apple Human Interface Guidelines: no equivalent',
      '- Primer: no equivalent',
      '',
      'Not the same as:',
    ].join('\n'),
  )
})

test("the copy of an entry that was not looked for in every system lists its systems' names and says nothing of the systems without one (#827)", () => {
  // Arrange
  const context = { frontmatter: { title: 'Drawer' } }

  // Act
  const systemLines = entryPageMarkdown(context)
    .split('\n')
    .filter((line) => /^- [^[]+: (?:\[|no equivalent)/u.test(line))

  // Assert
  expect(systemLines).toEqual([
    '- Astryx: [Drawer](https://astryx.atmeta.com/components/Drawer)',
    '- Atlassian Design System: [Drawer](https://atlassian.design/components/drawer)',
    '- Atlassian Design System: [Panel](https://atlassian.design/components/panel)',
    '- Material Design: [Navigation drawer](https://m3.material.io/components/navigation-drawer/overview)',
    '- Material Design: [Side sheets](https://m3.material.io/components/side-sheets/overview)',
  ])
})

test('refuses to write an entry for a page whose title is no entry', () => {
  // Arrange
  const context = { frontmatter: { title: 'Nothing by this name' } }

  // Act
  const serialize = () => entryPageMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<EntryPage /> is on a page titled "Nothing by this name", which is no entry.',
  )
})

test('refuses to write an entry for a page without a title', () => {
  // Arrange
  const context = { frontmatter: {} }

  // Act
  const serialize = () => entryPageMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<EntryPage /> is on a page titled undefined, which is no entry.',
  )
})
