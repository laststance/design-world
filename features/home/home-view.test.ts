import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import {
  buildCatalog,
  loadCatalog,
  readFrontmatter,
} from '../../lib/catalog.ts'
import type { ContentFile, VariantFile } from '../../lib/catalog.ts'
import { deriveSearchKeywords } from '../../lib/search-keywords.ts'
import { SECTIONS, SITE_DESCRIPTION } from '../../lib/site.ts'

import {
  HOME_ATLAS_HEADING,
  HOME_LEAD,
  HOME_TITLE,
  homeAgentsPanel,
  homeFacts,
  homeOpening,
  homeWorkedExample,
  WORKED_EXAMPLE_ENTRY_ID,
  WORKED_EXAMPLE_VARIANT_ID,
} from './home-view.ts'

// The test files sit in features/home/, two levels under the project root
const PROJECT_ROOT = join(import.meta.dirname, '..', '..')

/** An entry of the Components area as its file reads. */
function entryFile(id: string, title: string): ContentFile {
  const describedAs = [`${title} in plain words`, `${title} as someone says it`]
  const describedAsJa = ['画面に出る部品', '名前を知らない部品']
  return {
    path: `content/atlas/components/${id}.mdx`,
    frontmatter: {
      title,
      description: `A ${title.toLowerCase()} is a part of an interface.`,
      type: 'term',
      mode: 'wide',
      area: 'components',
      otherNames: [],
      describedAs,
      describedAsJa,
      notTheSameAs: [],
      usedFor:
        'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.',
      checks: ['One.', 'Two.', 'Three.'],
      read: [],
      see: [],
      search: {
        keywords: deriveSearchKeywords([], describedAs, describedAsJa),
      },
    },
  }
}

/** The index pages the Components area needs. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** A variant file of an entry, with a still unless the test says none. */
function variantFile(
  id: string,
  entry: string,
  title: string,
  hasStill = true,
): VariantFile {
  return {
    path: `variants/${entry}/${id}.json`,
    hasStill,
    data: {
      id,
      entry,
      title,
      origin: 'original',
      credit: 'Made for this site, December 2026',
      added: '2026-12-05',
      keptBecause: 'It shows the part in its states.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: `${entry}/States.tsx`,
    },
  }
}

test('the home page says the description of content/index.mdx under its headline, the sentence of the site, so that the page, its Markdown copy, its card and llms.txt agree', () => {
  // Arrange
  const text = readFileSync(join(PROJECT_ROOT, 'content', 'index.mdx'), 'utf8')

  // Act
  const frontmatter = readFrontmatter('content/index.mdx', text)

  // Assert
  expect(frontmatter.description).toBe(
    'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.',
  )
  expect(HOME_LEAD).toBe(frontmatter.description)
  expect(SITE_DESCRIPTION).toBe(frontmatter.description)
  expect([frontmatter.title, HOME_TITLE]).toEqual([
    'Design World',
    'Design World',
  ])
})

test('lists the entries and areas, the variants and the decisions from the catalog, never from a number written out', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      entryFile('drawer', 'Drawer'),
      entryFile('modal', 'Modal'),
    ],
    variantFiles: [
      variantFile('drawer--states', 'drawer', 'States'),
      variantFile('modal--states', 'modal', 'States'),
      variantFile('modal--confirm', 'modal', 'Confirm'),
    ],
  })

  // Act
  const facts = homeFacts(catalog)

  // Assert
  expect(facts).toEqual(['2 entries in 1 area', '3 variants'])
})

test('lists no fact while the site has no entry, and offers no pill that leads nowhere', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const opening = homeOpening(catalog)

  // Assert
  expect(opening).toEqual({ facts: [], actions: [] })
})

test('opens with the Atlas as the one main action and the Variants index beside it, each only while it holds something', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [variantFile('drawer--states', 'drawer', 'States')],
  })

  // Act
  const { actions } = homeOpening(catalog)

  // Assert
  expect(actions).toEqual([
    { label: 'Browse the Atlas', address: '/atlas', isMain: true },
    { label: 'See every variant', address: '/variants', isMain: false },
  ])
})

test('offers only the Atlas while no variant is published, since the Variants index would be empty', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [],
  })

  // Act
  const labels = homeOpening(catalog).actions.map((action) => action.label)

  // Assert
  expect(labels).toEqual(['Browse the Atlas'])
})

test('heads the home page\'s list of areas with the name the top bar gives the Atlas, "Atlas", so that one list of areas has one name', () => {
  // Arrange
  const sectionOfTheTopBar = SECTIONS.find(({ path }) => path === '/atlas')

  // Act
  const names = [HOME_ATLAS_HEADING, sectionOfTheTopBar?.label]

  // Assert
  expect(names).toEqual(['Atlas', 'Atlas'])
})

test("the worked example shows the entry's first plain phrase, its name and the still of the chosen variant, linking to the entry on that variant", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [
      variantFile('drawer--push', 'drawer', 'Push'),
      variantFile('drawer--overlay', 'drawer', 'Overlay'),
    ],
  })

  // Act
  const example = homeWorkedExample(catalog)

  // Assert
  expect(example).toEqual({
    description: 'Drawer in plain words',
    name: 'Drawer',
    address: '/atlas/components/drawer?variant=drawer--overlay',
    still: '/stills/drawer--overlay.png',
    stillWidth: 1024,
    stillHeight: 576,
  })
})

test("draws no worked example while its entry, its variant or the variant's still is not published, so that it never leads nowhere", () => {
  // Arrange
  const withoutEntry = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('modal', 'Modal')],
    variantFiles: [],
  })
  const withoutVariant = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [variantFile('drawer--push', 'drawer', 'Push')],
  })
  const withoutStill = buildCatalog({
    contentFiles: [...INDEX_FILES, entryFile('drawer', 'Drawer')],
    variantFiles: [variantFile('drawer--overlay', 'drawer', 'Overlay', false)],
  })

  // Act
  const examples = [withoutEntry, withoutVariant, withoutStill].map(
    homeWorkedExample,
  )

  // Assert
  expect(examples).toEqual([null, null, null])
})

test('the worked example of the real catalog names a published entry whose chosen variant has a still, so the home page draws it', () => {
  // Arrange
  const catalog = loadCatalog()

  // Act
  const example = homeWorkedExample(catalog)

  // Assert
  expect([WORKED_EXAMPLE_ENTRY_ID, WORKED_EXAMPLE_VARIANT_ID]).toEqual([
    'drawer',
    'drawer--overlay',
  ])
  expect(example).toEqual({
    description: 'panel that slides out from the right edge',
    name: 'Drawer',
    address: '/atlas/components/drawer?variant=drawer--overlay',
    still: '/stills/drawer--overlay.png',
    stillWidth: 1024,
    stillHeight: 576,
  })
})

test('the closing panel points agents to their page by its own title, "For agents", even while nothing else is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES],
    variantFiles: [],
  })

  // Act
  const panel = homeAgentsPanel(catalog)

  // Assert
  expect(panel).toEqual({
    title: 'For agents',
    sentence:
      'A coding agent can read any page as Markdown, the whole site as plain text and each variant as JSON, with no key and no account.',
    address: '/agents',
  })
})
