import { expect, test } from 'vitest'

import {
  buildCatalog,
  isLive,
  shownSystems,
  systemAddress,
  systemAtAddress,
  systemTitled,
  unpublishedIndexPages,
} from './catalog.ts'
import type { ContentFile } from './catalog.ts'

/** Primer as its file reads: GitHub's system, with two official pages. */
const PRIMER_FILE: ContentFile = {
  path: 'content/systems/primer.mdx',
  frontmatter: {
    title: 'Primer',
    description: "GitHub's design system.",
    type: 'system',
    maker: 'GitHub',
    whatItIs: 'The design system behind the pages of GitHub.',
    servesWhom: 'People who build the pages of GitHub.',
    principles: [
      { name: 'A cohesive experience', says: 'Familiar pages keep focus.' },
      { name: 'Inclusive design', says: 'Accessibility from the start.' },
      { name: 'Design for efficiency', says: 'Flow and focus.' },
    ],
    tokens: [
      { name: 'base-*', says: 'Raw values.' },
      { name: 'Functional tokens', says: 'Global patterns.' },
      { name: 'Component tokens', says: 'Component CSS only.' },
    ],
    inventorySource: 'primer',
    read: [
      {
        title: 'Primer',
        url: 'https://primer.style/',
        publisher: 'GitHub',
        kind: 'Website',
        lookFor: 'the split into Product UI and Brand UI',
      },
      {
        title: 'Getting started',
        url: 'https://primer.style/product/getting-started/',
        publisher: 'Primer',
        kind: 'Guidelines',
        lookFor: 'the three ideas',
      },
    ],
  },
}

/** The systems' index page: it stands in the folder and is no system. */
const INDEX_FILE: ContentFile = {
  path: 'content/systems/index.mdx',
  frontmatter: { title: 'Systems' },
}

test('reads a system at content/systems/<slug>.mdx: its address, its maker, what it is, whom it serves, its principles, its tokens, its source of names and its sources whole', () => {
  // Arrange
  const input = { contentFiles: [INDEX_FILE, PRIMER_FILE], variantFiles: [] }

  // Act
  const { systems } = buildCatalog(input)

  // Assert
  expect(systems).toEqual([
    {
      id: 'primer',
      address: '/systems/primer',
      file: 'content/systems/primer.mdx',
      title: 'Primer',
      description: "GitHub's design system.",
      maker: 'GitHub',
      whatItIs: 'The design system behind the pages of GitHub.',
      servesWhom: 'People who build the pages of GitHub.',
      principles: [
        { name: 'A cohesive experience', says: 'Familiar pages keep focus.' },
        { name: 'Inclusive design', says: 'Accessibility from the start.' },
        { name: 'Design for efficiency', says: 'Flow and focus.' },
      ],
      tokens: [
        { name: 'base-*', says: 'Raw values.' },
        { name: 'Functional tokens', says: 'Global patterns.' },
        { name: 'Component tokens', says: 'Component CSS only.' },
      ],
      inventorySource: 'primer',
      names: [],
      read: [
        {
          title: 'Primer',
          url: 'https://primer.style/',
          publisher: 'GitHub',
          kind: 'Website',
          lookFor: 'the split into Product UI and Brand UI',
        },
        {
          title: 'Getting started',
          url: 'https://primer.style/product/getting-started/',
          publisher: 'Primer',
          kind: 'Guidelines',
          lookFor: 'the three ideas',
        },
      ],
    },
  ])
})

test('builds the address of a system from its id', () => {
  // Arrange
  const id = 'material-design'

  // Act
  const address = systemAddress(id)

  // Assert
  expect(address).toBe('/systems/material-design')
})

test('finds a system by its page’s address, ignoring a trailing slash, a query and a fragment, and by its title', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [INDEX_FILE, PRIMER_FILE],
    variantFiles: [],
  })

  // Act
  const byAddress = systemAtAddress(catalog, '/systems/primer/?x=1#read')?.id
  const byTitle = systemTitled(catalog, 'Primer')?.id
  const missing = [
    systemAtAddress(catalog, '/systems/nowhere'),
    systemTitled(catalog, 'Nowhere'),
  ]

  // Assert
  expect([byAddress, byTitle, missing]).toEqual([
    'primer',
    'primer',
    [undefined, undefined],
  ])
})

test('shows every system written, by title', () => {
  // Arrange
  const bootstrap: ContentFile = {
    ...PRIMER_FILE,
    path: 'content/systems/bootstrap.mdx',
    frontmatter: { ...PRIMER_FILE.frontmatter, title: 'Bootstrap' },
  }
  const catalog = buildCatalog({
    contentFiles: [PRIMER_FILE, bootstrap],
    variantFiles: [],
  })

  // Act
  const ids = shownSystems(catalog).map((system) => system.id)

  // Assert
  expect(ids).toEqual(['bootstrap', 'primer'])
})

test('the systems’ index is live while one system is written, and not before', () => {
  // Arrange
  const withOne = buildCatalog({
    contentFiles: [PRIMER_FILE],
    variantFiles: [],
  })
  const withNone = buildCatalog({ contentFiles: [], variantFiles: [] })

  // Act
  const liveness = [
    isLive(withOne, '/systems'),
    isLive(withNone, '/systems'),
    isLive(withOne, '/galleries'),
  ]

  // Assert
  expect(liveness).toEqual([true, false, false])
})

test('leaves the systems’ index out of the build while no system is written, and keeps it once one is', () => {
  // Arrange
  const withOne = buildCatalog({
    contentFiles: [INDEX_FILE, PRIMER_FILE],
    variantFiles: [],
  })
  const withNone = buildCatalog({
    contentFiles: [INDEX_FILE],
    variantFiles: [],
  })

  // Act
  const leftOutWithOne = unpublishedIndexPages(withOne).filter(
    (page) => page === 'systems/index.{md,mdx}',
  )
  const leftOutWithNone = unpublishedIndexPages(withNone).filter(
    (page) => page === 'systems/index.{md,mdx}',
  )

  // Assert
  expect([leftOutWithOne, leftOutWithNone]).toEqual([
    [],
    ['systems/index.{md,mdx}'],
  ])
})

test('fails on a system with fewer than three principles or with no official page to read, naming the file and each key', () => {
  // Arrange
  const fileWithFewer: ContentFile = {
    ...PRIMER_FILE,
    frontmatter: {
      ...PRIMER_FILE.frontmatter,
      principles: [{ name: 'A cohesive experience', says: 'Familiar pages.' }],
      read: [],
    },
  }

  // Act
  const build = () =>
    buildCatalog({ contentFiles: [fileWithFewer], variantFiles: [] })

  // Assert
  expect(build).toThrow('content/systems/primer.mdx, principles:')
  expect(build).toThrow('content/systems/primer.mdx, read:')
})

test('fails on a page with type: system that is not at content/systems/<slug>.mdx, naming the file', () => {
  // Arrange
  const misplacedFile: ContentFile = {
    ...PRIMER_FILE,
    path: 'content/atlas/components/primer.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({ contentFiles: [misplacedFile], variantFiles: [] })

  // Assert
  expect(build).toThrow(
    "- content/atlas/components/primer.mdx, type: a page with type: system lives at content/systems/<slug>.mdx, its file name the system's id: lowercase words joined by single hyphens. (DW1701)",
  )
})

test("fails on a page in the systems' folder that is no system, which Blume would publish as it is", () => {
  // Arrange
  const plainPage: ContentFile = {
    path: 'content/systems/notes.mdx',
    frontmatter: { title: 'Notes' },
  }

  // Act
  const build = () =>
    buildCatalog({ contentFiles: [plainPage], variantFiles: [] })

  // Assert
  expect(build).toThrow(
    "- content/systems/notes.mdx, type: is missing: a page in the systems' folder is a system, and only type: system has its keys checked. (DW1702)",
  )
})

test('fails on two systems with one title, naming the second file, since the Markdown copy of a system finds it by the title', () => {
  // Arrange
  const twin: ContentFile = {
    ...PRIMER_FILE,
    path: 'content/systems/primer-two.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({ contentFiles: [PRIMER_FILE, twin], variantFiles: [] })

  // Assert
  expect(build).toThrow(
    '- content/systems/primer-two.mdx, title: "Primer" is also the title of content/systems/primer.mdx; system titles are unique. (DW1703)',
  )
})

test('fails on a system that sets a slug, which would take its address away from its file', () => {
  // Arrange
  const withSlug: ContentFile = {
    ...PRIMER_FILE,
    frontmatter: { ...PRIMER_FILE.frontmatter, slug: 'github' },
  }

  // Act
  const build = () =>
    buildCatalog({ contentFiles: [withSlug], variantFiles: [] })

  // Assert
  expect(build).toThrow('content/systems/primer.mdx, slug:')
})
