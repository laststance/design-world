import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type * as CatalogModule from '../../lib/catalog.ts'
import type { Catalog, ContentFile } from '../../lib/catalog.ts'
import { homePageMarkdown } from '../home/home-markdown.ts'

import {
  areaEntriesList,
  areaEntriesMarkdown,
  atlasAreasList,
  atlasAreasMarkdown,
  aToZList,
  aToZMarkdown,
  decisionsIndexList,
  decisionsIndexMarkdown,
  liveContentsList,
} from './index-markdown.ts'

// The checkout's own catalog, read once for this file. Outside a build each call of `loadCatalog` reads every file of the
// content again (a test may have changed one), and each of the three lists that Blume writes calls it: three reads of
// the whole content in one test took 5.8 s on a runner of CI, over the test's five. Nothing here changes a file.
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

/** Drawer as its file reads: an entry of the Components area. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: [],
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
        'panel',
        'slides',
        'right',
        '画面に出る部品',
        '名前を知らない部品',
      ],
    },
  },
}

/** Modal as its file reads: an entry of the Components area. */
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

test("writes the home page's list of what is live as Markdown links, under the one paragraph that sends the reader to an area and says what an entry page gives", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const markdown = liveContentsList(catalog)

  // Assert
  expect(markdown).toBe(
    'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.\n\n- [Components](/atlas/components), 2 entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
  )
})

test('writes the empty state on the home page while the site has no entry, with no words that send the reader on', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = liveContentsList(catalog)

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test('writes the Atlas index as the page shows it: the lead, the counts, the link to every entry by name and each live area with its number of entries and its sentence', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const markdown = atlasAreasList(catalog)

  // Assert
  expect(markdown).toBe(
    [
      'Each entry names one pattern, defines it in one sentence, says what it is used for and gives checks for it.',
      '2 entries in 1 area',
      '[Browse all entries](/atlas/a-z)',
      '- [Components](/atlas/components), 2 entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
    ].join('\n\n'),
  )
})

test('writes Systems after the areas and the reading paths under them on the Atlas index, as the page shows them', () => {
  // Arrange
  const pathEntry = (id: string, title: string): ContentFile => ({
    path: `content/atlas/components/${id}.mdx`,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      title,
      description: `A ${title.toLowerCase()} is a part of a form.`,
      notTheSameAs: [],
    },
  })
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      pathEntry('form', 'Form'),
      pathEntry('text-input', 'Text input'),
      pathEntry('error-message', 'Error message'),
      {
        path: 'content/systems/primer.mdx',
        frontmatter: {
          title: 'Primer',
          description: 'The design system of a code host.',
          type: 'system',
          maker: 'A code host',
          whatItIs: 'Guidelines, components and tools.',
          servesWhom: 'Designers and engineers.',
          principles: [
            { name: 'Clarity', says: 'Say one thing at a time.' },
            { name: 'Craft', says: 'Finish the details.' },
            { name: 'Care', says: 'Build for everyone.' },
          ],
          tokens: [
            { name: 'base', says: 'The raw values.' },
            { name: 'functional', says: 'The roles.' },
            { name: 'component', says: 'The parts.' },
          ],
          read: [
            {
              title: 'Primer',
              url: 'https://primer.example/',
              publisher: 'Primer',
              kind: 'Website',
              lookFor: 'the sections',
            },
            {
              title: 'Tokens',
              url: 'https://primer.example/tokens',
              publisher: 'Primer',
              kind: 'Guidelines',
              lookFor: 'the token names',
            },
          ],
        },
      },
    ],
    variantFiles: [],
  })

  // Act
  const blocks = atlasAreasList(catalog).split('\n\n')

  // Assert
  expect(blocks.slice(3)).toEqual([
    [
      '- [Components](/atlas/components), 3 entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
      '- [Systems](/systems), 1 system: The design systems, one page for each.',
    ].join('\n'),
    '## Reading paths',
    'Each path is one job and the entries to read for it, in order.',
    '### Build a form',
    [
      '1. [Form](/atlas/components/form)',
      '2. [Text input](/atlas/components/text-input)',
      '3. [Error message](/atlas/components/error-message)',
    ].join('\n'),
  ])
})

test('writes the empty state on the Atlas index while the site has no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = atlasAreasList(catalog)

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test("writes an area's entries with their definitions", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const markdown = areaEntriesList(catalog, 'components')

  // Assert
  expect(markdown).toBe(
    [
      '- [Drawer](/atlas/components/drawer): A drawer is a panel anchored to an edge of the screen.',
      '- [Modal](/atlas/components/modal): A modal is a dialog that blocks the page behind it.',
    ].join('\n'),
  )
})

test('once the site has a base address every list links absolute addresses', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })
  const siteUrl = 'https://design-world.example'

  // Act
  const lists = [
    liveContentsList(catalog, siteUrl),
    atlasAreasList(catalog, siteUrl),
    areaEntriesList(catalog, 'components', siteUrl).split('\n')[0],
  ]

  // Assert
  expect(lists).toEqual([
    'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.\n\n- [Components](https://design-world.example/atlas/components), 2 entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
    [
      'Each entry names one pattern, defines it in one sentence, says what it is used for and gives checks for it.',
      '2 entries in 1 area',
      '[Browse all entries](https://design-world.example/atlas/a-z)',
      '- [Components](https://design-world.example/atlas/components), 2 entries: The parts an interface is built from, such as buttons, menus, dialogs and tables.',
    ].join('\n\n'),
    '- [Drawer](https://design-world.example/atlas/components/drawer): A drawer is a panel anchored to an edge of the screen.',
  ])
})

test("the lists Blume writes take the base address from the build's SITE_URL", () => {
  // Arrange
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  // The real content, whatever it holds by now
  const links = [
    homePageMarkdown(),
    atlasAreasMarkdown(),
    areaEntriesMarkdown({ props: { area: 'components' } }),
  ].map((list) => [...list.matchAll(/\]\((?<address>[^)]+)\)/gu)])

  // Assert
  expect(links.map((list) => list.length > 0)).toEqual([true, true, true])
  expect(
    links
      .flat()
      .map(({ groups }) => groups?.address)
      .filter(
        (address) => !address?.startsWith('https://design-world.example/'),
      ),
  ).toEqual([])
})

test('writes the empty state on an area index while the area has no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = areaEntriesList(catalog, 'components')

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test('refuses to write the entries of an area that does not exist', () => {
  // Arrange
  const context = { props: { area: 'widgets' } }

  // Act
  const serialize = () => areaEntriesMarkdown(context)

  // Assert
  expect(serialize).toThrow(
    '<AreaEntries area="widgets" /> names no area of the Atlas.',
  )
})

test('writes the Decisions index as Markdown with each decision’s day, facts and question, and the empty state without decisions', () => {
  // Arrange
  const decisionFile: ContentFile = {
    path: 'content/decisions/drawer-over-or-beside.mdx',
    frontmatter: {
      title: 'A drawer over the page or beside it?',
      description:
        'An overlay drawer dims the page; a push drawer leaves it usable.',
      type: 'decision',
      date: '2026-12-03',
      question:
        'Does the page behind the drawer stay usable while the drawer is open?',
      variants: [
        { id: 'drawer--overlay', chooseWhen: 'One task to finish.' },
        { id: 'drawer--push', chooseWhen: 'Compare rows while open.' },
      ],
      read: [
        {
          title: 'Drawer',
          url: 'https://example.test/drawer-1',
          publisher: 'Example',
          kind: 'Guidelines',
          lookFor: 'overlay and push',
        },
        {
          title: 'Sheets',
          url: 'https://example.test/drawer-2',
          publisher: 'Example',
          kind: 'Guidelines',
          lookFor: 'side sheet',
        },
        {
          title: 'Dialog',
          url: 'https://example.test/drawer-3',
          publisher: 'Example',
          kind: 'Reference',
          lookFor: 'modal surface',
        },
        {
          title: 'Inert',
          url: 'https://example.test/drawer-4',
          publisher: 'Example',
          kind: 'Reference',
          lookFor: 'inert attribute',
        },
      ],
      checks: [
        'Escape closes it.',
        'Focus returns.',
        'Close button is visible.',
        'Tab reaches usable controls.',
        'Nothing overflows at 390px.',
      ],
    },
  }
  const variants = [
    {
      path: 'variants/drawer/drawer--overlay.json',
      data: {
        id: 'drawer--overlay',
        entry: 'drawer',
        title: 'Overlay',
        origin: 'original',
        credit: 'Made for this site, November 2026',
        added: '2026-12-05',
        keptBecause: 'Focuses attention.',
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
        keptBecause: 'Keeps list usable.',
        platform: 'web',
        movesByItself: false,
        stillState: 'open',
        specimen: 'drawer/Push.tsx',
      },
    },
  ]
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, decisionFile],
    variantFiles: variants,
  })
  const empty = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = decisionsIndexList(catalog)
  const absolute = decisionsIndexList(catalog, 'https://design-world.example')
  const emptyCopy = decisionsIndexList(empty)
  const tagCopy = decisionsIndexMarkdown()

  // Assert
  expect(markdown).toBe(
    [
      'Choices between variants of a pattern: each decision asks one question and says when to choose which. The newest come first.',
      '- [A drawer over the page or beside it?](/decisions/drawer-over-or-beside) (2026-12-03, 2 variants · 5 checks): An overlay drawer dims the page; a push drawer leaves it usable. Question: Does the page behind the drawer stay usable while the drawer is open?',
    ].join('\n\n'),
  )
  expect(absolute).toContain(
    '[A drawer over the page or beside it?](https://design-world.example/decisions/drawer-over-or-beside)',
  )
  expect(emptyCopy).toBe('Nothing is published yet.')
  expect(tagCopy).toContain('Question:')
  expect(tagCopy).not.toContain('<DecisionsIndex')
})

test('writes the A to Z index as Markdown grouped by letter with entries and other-name pointers, and the empty state without entries', () => {
  // Arrange
  const drawerWithAlias: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      otherNames: ['side panel'],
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
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawerWithAlias, MODAL_FILE],
    variantFiles: [],
  })
  const empty = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const markdown = aToZList(catalog)
  const absolute = aToZList(catalog, 'https://design-world.example')
  const emptyCopy = aToZList(empty)
  const tagCopy = aToZMarkdown()

  // Assert
  expect(markdown).toBe(
    [
      '2 entries by name, and 1 other name that point to them.',
      '## D\n\n- [Drawer](/atlas/components/drawer) (Components)',
      '## M\n\n- [Modal](/atlas/components/modal) (Components)',
      '## S\n\n- side panel -> [Drawer](/atlas/components/drawer)',
    ].join('\n\n'),
  )
  expect(absolute).toContain(
    '- [Drawer](https://design-world.example/atlas/components/drawer) (Components)',
  )
  expect(emptyCopy).toBe('Nothing is published yet.')
  expect(tagCopy).toContain('## D')
  expect(tagCopy).not.toContain('<AToZ')
})
