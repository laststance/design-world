import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog, entryTitled } from '../../lib/catalog.ts'
import type { ContentFile, SourceFile, VariantFile } from '../../lib/catalog.ts'
import { useReviewHash } from '../../lib/review-hash.ts'

import { entryMarkdown, entryPageMarkdown } from './entry-markdown.ts'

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

test('writes the whole entry as plain Markdown: definition, names, near entries, variants, sources, Prompt and checks', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const markdown = drawer
    ? entryMarkdown(catalog, drawer, new Date('2026-11-30T09:00:00Z'))
    : 'no drawer'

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
      'Prompt:',
      '',
      '> Open the details in a drawer from the right that dims the rest.',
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
      'Prompt:',
      '',
      '> Open the details in a drawer that pushes the list narrower.',
      '',
      '## Read',
      '',
      '- [Side sheets](https://m3.material.io/components/side-sheets/overview) (Material Design 3, Guidelines). Look for: the difference between a standard and a modal side sheet. Not yet opened by the owner.',
      '- [The Dialog element](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog) (MDN, Reference). Look for: show() against showModal(). Seen Nov 24, 2026.',
      '',
      '## Prompt',
      '',
      '> Open the details in a drawer anchored to the right edge.',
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

test('once the site has a base address every address of the copy is absolute: an agent opens them from wherever the copy was pasted', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: true,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const markdown = drawer
    ? entryMarkdown(
        catalog,
        drawer,
        new Date('2026-11-30T09:00:00Z'),
        'https://design-world.example',
      )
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

test('the copy Blume writes refuses to judge the sources from a clock of its own when the build took no moment', () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_SHOW_DRAFTS', '1')
  vi.stubEnv('DESIGN_WORLD_BUILD_MOMENT', undefined)
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  const serialize = () =>
    entryPageMarkdown({ frontmatter: { title: 'Drawer' } })

  // Assert
  expect(serialize).toThrow(
    'DESIGN_WORLD_BUILD_MOMENT is not set: blume.config.ts sets it when Blume loads it, before anything is rendered.',
  )
})

test('names a near entry without a link, and lists no variants, when the production build leaves them out', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    sourceFiles: SOURCE_FILES,
    variantFiles: VARIANT_FILES,
    showDrafts: false,
  })
  const modal = entryTitled(catalog, 'Modal')

  // Act
  const markdown = modal
    ? entryMarkdown(catalog, modal, new Date('2026-11-30T09:00:00Z'))
    : 'no modal'

  // Assert
  expect(markdown).toBe(
    [
      'A modal is a dialog that blocks the page behind it.',
      '',
      'Not the same as:',
      '',
      '- Drawer: is anchored to an edge and can leave the page usable',
      '',
      '## See',
      '',
      '- [The Component Gallery](https://component.gallery/components/modal/) (The Component Gallery, Gallery). Look for: the names each design system gives it. Not yet opened by the owner.',
      '',
      '## Prompt',
      '',
      '> Ask for the confirmation in a modal dialog centred on the screen.',
      '',
      '## Check',
      '',
      '- With the dialog open, Tab never reaches the page behind it.',
      '- Escape closes the dialog.',
      '- Focus returns to the control that opened the dialog.',
    ].join('\n'),
  )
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
