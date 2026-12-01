import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'

import {
  areaEntriesList,
  areaEntriesMarkdown,
  atlasAreasList,
  atlasAreasMarkdown,
  entryPageDirectionsMarkdown,
  liveContentsList,
  liveContentsMarkdown,
} from './index-markdown.ts'

/** Drawer as its file reads: a draft of the Components area. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: [],
    describedAs: ['panel that slides in from the right'],
    notTheSameAs: [{ entry: 'modal', difference: 'blocks the page' }],
    prompt: 'Open the details in a drawer anchored to the right edge.',
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
    read: [],
    see: [],
    search: { keywords: ['panel', 'slides', 'right'] },
  },
}

/** Modal as its file reads: a draft of the Components area. */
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
    describedAs: ['popup that blocks the page'],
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

test("writes the home page's list of what is live as Markdown links, under the words that send the reader to an area first", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const markdown = liveContentsList(catalog)

  // Assert
  expect(markdown).toBe(
    'Choose an area to find a pattern.\n\n- [Components](/atlas/components), in the Atlas: 2 entries',
  )
})

test('writes the empty state on the home page while nothing is published, with no words that send the reader on', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const markdown = liveContentsList(catalog)

  // Assert
  expect(markdown).toBe('Nothing is published yet.')
})

test("writes the Atlas index's live areas with their number of entries", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const markdown = atlasAreasList(catalog)

  // Assert
  expect(markdown).toBe('- [Components](/atlas/components): 2 entries')
})

test('writes the empty state on the Atlas index while nothing is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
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
    showDrafts: true,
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
    showDrafts: true,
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
    'Choose an area to find a pattern.\n\n- [Components](https://design-world.example/atlas/components), in the Atlas: 2 entries',
    '- [Components](https://design-world.example/atlas/components): 2 entries',
    '- [Drawer](https://design-world.example/atlas/components/drawer): A drawer is a panel anchored to an edge of the screen.',
  ])
})

test("the lists Blume writes take the base address from the build's SITE_URL", () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_SHOW_DRAFTS', '1')
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  // The real content, whatever it holds by now
  const links = [
    liveContentsMarkdown(),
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

test('the home page\'s Markdown copy gives the directions about an entry page that the page gives while its library lists an area, beginning "On an entry page"', () => {
  // Arrange
  vi.stubEnv('DESIGN_WORLD_SHOW_DRAFTS', '1')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  // The real content, whose entries a build that shows drafts lists, whatever else it holds by now
  const markdown = entryPageDirectionsMarkdown()

  // Assert
  expect(markdown).toBe(
    'On an entry page, the stage runs one variant at a time: copy its Prompt and the checks, and find the sources under Read.',
  )
})

test('writes the empty state on an area index while its entries are drafts', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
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
