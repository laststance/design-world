import { expect, test } from 'vitest'

import { buildCatalog, isLive } from '../lib/catalog.ts'
import type { ContentFile } from '../lib/catalog.ts'
import { SECTIONS } from '../lib/site.ts'

import {
  searchDialogSiteJson,
  searchDialogStrings,
  searchFailure,
  searchMiss,
  searchPopularLinks,
} from './search-dialog.ts'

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

/** Blume's strings of the search dialog, as the header gets them: its words for documentation. */
const BLUME_STRINGS = {
  all: 'All',
  allLanguages: 'All languages',
  allVersions: 'All versions',
  assistant: 'Assistant',
  assistantHint: 'Get an instant answer from AI',
  button: 'Search',
  devOnly: 'Search is available in the production build.',
  docs: 'Docs',
  error: 'Something went wrong. Please try again.',
  label: 'Search docs',
  latest: 'latest',
  navigate: 'navigate',
  noResults: 'No results found.',
  open: 'open',
  placeholder: 'Search documentation…',
  popular: 'Popular',
  preview: 'preview',
  results: 'Results',
}

test('the search dialog asks for a name or a description and names itself after the site, in place of Blume’s words for documentation', () => {
  // Arrange
  const blumeStrings = BLUME_STRINGS

  // Act
  const strings = searchDialogStrings(blumeStrings)

  // Assert
  expect(strings?.label).toBe('Search Design World')
  expect(strings?.placeholder).toBe('Search or describe a UI')
  expect(strings?.popular).toBe('Browse by area')
})

test('a search that cannot answer says that it is not available right now, in place of Blume’s "Something went wrong"', () => {
  // Arrange
  const blumeStrings = BLUME_STRINGS

  // Act
  const strings = searchDialogStrings(blumeStrings)

  // Assert
  expect(strings?.error).toBe('Search is not available right now.')
})

test('the top bar’s search field is named for what it takes, a name or a description, so that its word and its tooltip say so', () => {
  // Arrange
  const blumeStrings = BLUME_STRINGS

  // Act
  const strings = searchDialogStrings(blumeStrings)

  // Assert
  expect(strings?.button).toBe('Search or describe a UI')
})

test('the search dialog keeps the words of Blume that the site does not say again, such as the names of its keys', () => {
  // Arrange
  const blumeStrings = BLUME_STRINGS

  // Act
  const strings = searchDialogStrings(blumeStrings)

  // Assert
  expect(strings?.navigate).toBe('navigate')
  expect(strings?.open).toBe('open')
})

test('a page with no search gives the dialog no words', () => {
  // Arrange
  const noStrings = undefined

  // Act
  const strings = searchDialogStrings(noStrings)

  // Assert
  expect(strings).toBeUndefined()
})

test('the empty state of the search dialog lists each live area as a link, and no area that has no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const links = searchPopularLinks(catalog)

  // Assert
  expect(links).toEqual([
    { label: 'Components', href: '/atlas/components', icon: 'layout-grid' },
  ])
})

test('the empty state of the search dialog links no area while the site has no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const links = searchPopularLinks(catalog)

  // Assert
  expect(links).toEqual([])
})

test('the miss state says how many results there were, what to try, and links each live area with its number of entries', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const miss = searchMiss(catalog)

  // Assert
  expect(miss).toEqual({
    heading: '0 results for',
    advice:
      'Nothing in the Atlas is described with these words yet. Try other words, or browse instead.',
    notOpenYet:
      'The Patterns, Interactions, Layout, Typography, Colour, Motion, Effects, Styles, Pages, UX, Accessibility, Devices and Systems areas are not open yet.',
    suggestionWords: 'Did you mean "{query}"?',
    areasLabel: 'Browse by area',
    areas: [
      {
        label: 'Components',
        address: '/atlas/components',
        entryCount: '2 entries',
        tileStyle: '--span-2: 12; --span-3: 12; --span-4: 12',
      },
    ],
  })
})

test('the miss state sends the reader to no area while the site has no entry: it names no list and tells them only to try other words', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const miss = searchMiss(catalog)

  // Assert
  expect(miss).toEqual({
    heading: '0 results for',
    advice:
      'Nothing in the Atlas is described with these words yet. Try other words.',
    notOpenYet:
      'The Components, Patterns, Interactions, Layout, Typography, Colour, Motion, Effects, Styles, Pages, UX, Accessibility, Devices and Systems areas are not open yet.',
    suggestionWords: 'Did you mean "{query}"?',
    areasLabel: null,
    areas: [],
  })
})

test('the miss state names the one area that is not open yet in the singular, in words', () => {
  // Arrange
  const areaIds = [
    'components',
    'patterns',
    'interactions',
    'layout',
    'typography',
    'color',
    'motion',
    'effects',
    'styles',
    'pages',
    'accessibility',
    'devices',
    'systems',
  ]
  const catalog = buildCatalog({
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      ...areaIds.flatMap((area): ContentFile[] => [
        {
          path: `content/atlas/${area}/index.mdx`,
          frontmatter: { title: area },
        },
        {
          ...DRAWER_FILE,
          path: `content/atlas/${area}/drawer-${area}.mdx`,
          frontmatter: {
            ...DRAWER_FILE.frontmatter,
            title: `Drawer ${area}`,
            area,
            notTheSameAs: [],
          },
        },
      ]),
    ],
    variantFiles: [],
  })

  // Act
  const miss = searchMiss(catalog)

  // Assert
  expect(miss.notOpenYet).toBe('The UX area is not open yet.')
})

/** A system as its file reads: one published system makes the Systems section of the top bar live. */
const SYSTEM_FILE: ContentFile = {
  path: 'content/systems/primer.mdx',
  frontmatter: {
    title: 'Primer',
    description: 'The design system of a code host.',
    type: 'system',
    maker: 'A code host',
    whatItIs: 'Guidelines, components and tools for building an interface.',
    servesWhom: 'Designers and engineers who build for the web.',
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
}

test('the miss state does not call Systems closed while a system is published, though no entry of the Atlas stands in its area (#807)', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      { path: 'content/systems/index.mdx', frontmatter: { title: 'Systems' } },
      SYSTEM_FILE,
      DRAWER_FILE,
      MODAL_FILE,
    ],
    variantFiles: [],
  })

  // Act
  const miss = searchMiss(catalog)

  // Assert
  expect(miss.notOpenYet).toBe(
    'The Patterns, Interactions, Layout, Typography, Colour, Motion, Effects, Styles, Pages, UX, Accessibility and Devices areas are not open yet.',
  )
})

test('the miss state names no section of the top bar that is live as not open yet, whatever the content holds (#807)', () => {
  // Arrange
  const catalogs = [
    buildCatalog({ contentFiles: [...INDEX_FILES], variantFiles: [] }),
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [],
    }),
    buildCatalog({
      contentFiles: [
        ...INDEX_FILES,
        {
          path: 'content/systems/index.mdx',
          frontmatter: { title: 'Systems' },
        },
        SYSTEM_FILE,
        DRAWER_FILE,
        MODAL_FILE,
      ],
      variantFiles: [],
    }),
  ]

  // Act
  const namedAsClosed = catalogs.map((catalog) => {
    const sentence = searchMiss(catalog).notOpenYet ?? ''
    return SECTIONS.filter(
      (section) =>
        isLive(catalog, section.path) && sentence.includes(section.label),
    ).map((section) => section.label)
  })

  // Assert
  expect(namedAsClosed).toEqual([[], [], []])
})

test('the failure state says that search is not available right now, offers to try again and links the Atlas to browse', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const failure = searchFailure(catalog)

  // Assert
  expect(failure).toEqual({
    heading: 'Search is not available right now.',
    retry: 'Try again',
    browse: { label: 'Browse the areas of the Atlas', href: '/atlas' },
  })
})

test('the failure state links nowhere to browse while the site has no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const failure = searchFailure(catalog)

  // Assert
  expect(failure.browse).toBeNull()
})

test('the dialog gets from the site its words while the search loads, three example descriptions and the link that ends every list of results', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const site: unknown = JSON.parse(searchDialogSiteJson(catalog))

  // Assert
  expect(site).toEqual({
    loading:
      'Loading the search… On a slow connection this can take some seconds.',
    examplesLabel: 'Try a description',
    examples: [
      'a panel that slides in from the edge of the screen',
      'a short message that pops up in a corner and goes away by itself',
      'the trail of links at the top that shows the pages above this one',
    ],
    browse: {
      label: 'Browse the areas of the Atlas',
      href: '/atlas',
      description:
        'The Atlas lists its areas, each with the entries it holds. Open one to look through its entries by name.',
    },
  })
})

test('the dialog offers no example and no link to browse while the site has no entry, since both would lead nowhere', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const site: unknown = JSON.parse(searchDialogSiteJson(catalog))

  // Assert
  expect(site).toEqual({
    loading:
      'Loading the search… On a slow connection this can take some seconds.',
    examplesLabel: 'Try a description',
    examples: [],
    browse: null,
  })
})
