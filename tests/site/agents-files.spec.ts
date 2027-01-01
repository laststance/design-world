import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import { decodePng } from '../../lib/png-pixels.ts'
import { AREA_IDS, AREA_LABELS } from '../../lib/schemas.ts'

import { entryStates } from './content-state.ts'

/** The production build (`pnpm build`). */
const SAMPLE_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** The hosted build with a base address, which a sitemap and the social cards need. */
const HOSTED_SAMPLE_OUTPUT = fileURLToPath(
  new URL('../../.hosted-build/dist/', import.meta.url),
)

/** The pages the build publishes, by the file of each. */
const PAGES = [
  'index.html',
  'atlas/index.html',
  'atlas/components/index.html',
  'atlas/components/drawer/index.html',
  'licence/index.html',
]

/**
 * The entries as their files describe them, by area, in the order of their files' paths: the build lists every area
 * that holds an entry and every entry, whatever the content holds by now.
 */
const ENTRIES_BY_AREA = Map.groupBy(entryStates(), ({ area }) => area)

/**
 * The address of each area's index and of each entry, below the Atlas's own index, in the order of the addresses, which
 * is the order `atlas/llms-full.txt` gives its pages (`twinsOf` of `lib/section-llms.ts` sorts the twins by address).
 */
const ATLAS_PAGES_BELOW_THE_INDEX = [...ENTRIES_BY_AREA].flatMap(
  ([area, entries]) => [
    `/atlas/${area}`,
    ...entries.map(({ address }) => address),
  ],
)

/** The ten picks of the Galleries section, each with a page of its own below the Galleries page. */
const GALLERIES_PICK_PAGES = [
  '/galleries/picks/bento-layouts-on-a-phone',
  '/galleries/picks/command-palettes',
  '/galleries/picks/dark-themes-that-keep-their-hierarchy',
  '/galleries/picks/dashboards-with-calm-density',
  '/galleries/picks/data-tables',
  '/galleries/picks/empty-states-with-something-to-do',
  '/galleries/picks/motion-that-explains-where-a-thing-went',
  '/galleries/picks/onboarding-flows',
  '/galleries/picks/pricing-pages',
  '/galleries/picks/settings-screens',
]

/**
 * The outline of the Atlas below its index as llms.txt writes it: for each area that holds an entry its heading, its
 * index and its entries. llms.txt walks Blume's page tree. The tree lists the areas in the order every list of the areas
 * has ({@link AREA_IDS}: `content/atlas/meta.ts` hands Blume `pages`, so Components comes first and Accessibility near the
 * end, where Blume would sort the folders by name), and orders the entries of an area by their titles (`sortNodes` in
 * `blume/src/core/navigation.ts`: equal `order`, then `label.localeCompare`), as the area's index does: "12-column grid"
 * comes before "Card grid", and "Typeface" before "Typographic hierarchy", whatever their file names.
 */
const AREA_OUTLINE = AREA_IDS.flatMap((area) => {
  const entries = ENTRIES_BY_AREA.get(area) ?? []
  // An area with no entry has no folder in the tree, so llms.txt names it nowhere
  if (entries.length === 0) {
    return []
  }
  return [
    `### ${AREA_LABELS[area]}`,
    `/atlas/${area}`,
    ...entries
      .toSorted((first, second) =>
        first.title.localeCompare(second.title, 'en'),
      )
      .map(({ address }) => address),
  ]
})

/**
 * The systems' pages as llms.txt lists them below the Systems heading: the section's index, then each system by its
 * title (Blume orders a section's pages by their titles, as it does the entries of an area).
 */
const SYSTEM_PAGES = [
  '/systems',
  '/systems/airbnb',
  '/systems/apple-hig',
  '/systems/astryx',
  '/systems/atlassian-design-system',
  '/systems/bootstrap',
  '/systems/liquid-glass',
  '/systems/material-design',
  '/systems/primer',
]

/** A page's title, as its file writes it. */
const TITLE = /<title>(?<title>[^<]*)<\/title>/u

/** A page's description for search engines and link previews, as its file writes it. */
const DESCRIPTION = /<meta name="description" content="(?<description>[^"]*)"/u

/** The picture a link preview shows for a page, as its file names it. */
const CARD = /<meta property="og:image" content="(?<card>[^"]*)"/u

test('every page the build publishes has its Markdown twin at its address with .md added, and the build has llms.txt and llms-full.txt', () => {
  // Arrange
  const files = [
    'index.md',
    'atlas.md',
    'atlas/a-z.md',
    'atlas/components.md',
    'atlas/components/drawer.md',
    'decisions.md',
    'variants.md',
    'licence.md',
    'about.md',
    'agents.md',
    'changelog.md',
    'llms.txt',
    'llms-full.txt',
  ]

  // Act
  const missing = files.filter((file) => !existsSync(`${SAMPLE_OUTPUT}${file}`))

  // Assert
  expect(missing).toEqual([])
})

test('llms.txt lists the published pages section by section in the order of the site’s page tree: the home page, the changelog, For agents, the licence and Principles, then the Atlas, its area and the entry, then the decisions and the systems', () => {
  // Arrange
  const text = readFileSync(`${SAMPLE_OUTPUT}llms.txt`, 'utf8')
  const pagesPart = text.slice(0, text.indexOf('## Agent resources'))

  // Act
  const outline = pagesPart
    .split('\n')
    .map(
      (line) =>
        /^#{2,3} .+$/u.exec(line)?.[0] ??
        /^- \[[^\]]+\]\((?<address>[^)]+)\)/u.exec(line)?.groups?.address,
    )
    .filter((part) => part !== undefined)

  // Assert
  expect(outline).toEqual([
    '## Docs',
    '/',
    '/changelog',
    '/agents',
    '/licence',
    '/about',
    '/variants',
    '## Atlas',
    '/atlas',
    '/atlas/a-z',
    ...AREA_OUTLINE,
    '## Decisions',
    '/decisions',
    '/decisions/drawer-over-or-beside',
    '/decisions/contents-beside-or-sections-folded',
    '/decisions/skeleton-or-spinner',
    '## Exhibitions',
    '/exhibitions',
    '/exhibitions/easing-twelve-curves',
    '/exhibitions/five-ways-to-wait',
    '/exhibitions/liquid-glass-layer-by-layer',
    '## Galleries',
    '/galleries',
    '### Picks',
    ...GALLERIES_PICK_PAGES,
    '## Systems',
    ...SYSTEM_PAGES,
  ])
})

test('every page the build publishes has a title and a description of its own: an entry’s are its name and its definition', () => {
  // Arrange
  const pages = PAGES.map((page) =>
    readFileSync(`${SAMPLE_OUTPUT}${page}`, 'utf8'),
  )

  // Act
  const words = pages.map((page) => [
    TITLE.exec(page)?.groups?.title,
    DESCRIPTION.exec(page)?.groups?.description,
  ])

  // Assert
  expect(words).toEqual([
    [
      'Design World',
      'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.',
    ],
    [
      'Atlas - Design World',
      'The patterns of interface design, one entry for each, grouped into areas.',
    ],
    [
      'Components - Design World',
      'The parts an interface is built from, such as buttons, menus, dialogs and tables.',
    ],
    [
      'Drawer - Design World',
      'A drawer is a panel anchored to an edge of the screen; it slides in over or beside the page while the page behind it stays in view.',
    ],
    [
      'Licence - Design World',
      "What you may do with this site's text and code, and what on it belongs to someone else.",
    ],
  ])
})

test('with a base address the build writes a sitemap of the published pages and a social card for each, which the page names for link previews at that address', () => {
  // Arrange
  const sitemap = readFileSync(`${HOSTED_SAMPLE_OUTPUT}sitemap.xml`, 'utf8')
  const pages = PAGES.map((page) =>
    readFileSync(`${HOSTED_SAMPLE_OUTPUT}${page}`, 'utf8'),
  )

  // Act
  const listed = [...sitemap.matchAll(/<loc>(?<address>[^<]+)<\/loc>/gu)].map(
    (match) => match.groups?.address,
  )
  const cards = pages.map((page) => CARD.exec(page)?.groups?.card ?? '')
  const cardsWithoutAFile = cards.filter(
    (card) =>
      !existsSync(
        `${HOSTED_SAMPLE_OUTPUT}${card.replace('https://design-world.example/', '')}`,
      ),
  )

  // Assert
  expect(listed.toSorted()).toEqual(
    [
      'https://design-world.example/',
      'https://design-world.example/atlas',
      ...ATLAS_PAGES_BELOW_THE_INDEX.map(
        (address) => `https://design-world.example${address}`,
      ),
      'https://design-world.example/decisions/drawer-over-or-beside',
      'https://design-world.example/decisions/contents-beside-or-sections-folded',
      'https://design-world.example/decisions/skeleton-or-spinner',
      'https://design-world.example/galleries',
      ...GALLERIES_PICK_PAGES.map(
        (address) => `https://design-world.example${address}`,
      ),
      'https://design-world.example/exhibitions',
      'https://design-world.example/exhibitions/easing-twelve-curves',
      'https://design-world.example/exhibitions/five-ways-to-wait',
      'https://design-world.example/exhibitions/liquid-glass-layer-by-layer',
      'https://design-world.example/licence',
      'https://design-world.example/about',
      'https://design-world.example/agents',
      'https://design-world.example/changelog',
      'https://design-world.example/atlas/a-z',
      'https://design-world.example/decisions',
      'https://design-world.example/variants',
      ...SYSTEM_PAGES.map(
        (address) => `https://design-world.example${address}`,
      ),
    ].toSorted(),
  )
  expect(cards).toEqual([
    'https://design-world.example/og/index.png',
    'https://design-world.example/og/atlas.png',
    'https://design-world.example/og/atlas/components.png',
    'https://design-world.example/og/atlas/components/drawer.png',
    'https://design-world.example/og/licence.png',
  ])
  expect(cardsWithoutAFile).toEqual([])
})

/** The site's base address in the hosted build, which every address and card of its pages begins with. */
const HOSTED_SITE = 'https://design-world.example/'

/** What a page's head names of itself for search engines and link previews, each a pattern with one named group. */
const HEAD_NAMES = {
  canonical: /<link rel="canonical" href="(?<value>[^"]*)">/u,
  previewAddress: /<meta property="og:url" content="(?<value>[^"]*)">/u,
  card: /<meta property="og:image" content="(?<value>[^"]*)"/u,
  kind: /<meta name="twitter:card" content="(?<value>[^"]*)">/u,
}

/**
 * Reads what a page's head names of itself: its canonical address, its address for link previews, its card and the kind
 * of card, each the empty string where the head names none.
 *
 * @param html - The page's file.
 * @returns The four values.
 */
function headNamesOf(html: string): Record<keyof typeof HEAD_NAMES, string> {
  const valueOf = (pattern: RegExp): string =>
    pattern.exec(html)?.groups?.value ?? ''
  return {
    canonical: valueOf(HEAD_NAMES.canonical),
    previewAddress: valueOf(HEAD_NAMES.previewAddress),
    card: valueOf(HEAD_NAMES.card),
    kind: valueOf(HEAD_NAMES.kind),
  }
}

// protects=every page of the site has a social card of its own that its head names, with its own address (#535: the 17
// pages of pages/, the decisions, the exhibitions, the systems, the Variants index and A to Z, named neither); fails_when=a
// page of the sitemap names no card, a card the build does not hold, or no address of its own; no_claim=the words on the
// cards, which scripts/patches/blume-patch.test.ts holds
test('with a base address every page of the sitemap names a large card of its own, which the build holds, and its own address as canonical and for link previews', () => {
  // Arrange
  const sitemap = readFileSync(`${HOSTED_SAMPLE_OUTPUT}sitemap.xml`, 'utf8')
  const paths = [...sitemap.matchAll(/<loc>(?<address>[^<]+)<\/loc>/gu)].map(
    (match) => (match.groups?.address ?? '').replace(HOSTED_SITE, ''),
  )

  // Act
  const heads = paths.map((path) => {
    const folder = path === '' ? '' : `${path}/`
    const head = headNamesOf(
      readFileSync(`${HOSTED_SAMPLE_OUTPUT}${folder}index.html`, 'utf8'),
    )
    return {
      ...head,
      hasCardFile: existsSync(
        `${HOSTED_SAMPLE_OUTPUT}${head.card.replace(HOSTED_SITE, '')}`,
      ),
    }
  })
  const expected = paths.map((path) => ({
    canonical: `${HOSTED_SITE}${path}`,
    previewAddress: `${HOSTED_SITE}${path}`,
    card: `${HOSTED_SITE}og/${path === '' ? 'index' : path}.png`,
    kind: 'summary_large_image',
    hasCardFile: true,
  }))

  // Assert
  expect(paths).toContain('atlas/a-z')
  expect(paths).toContain('systems/primer')
  expect(heads).toEqual(expected)
})

/** The icon a page's head names for a dark browser: Blume's mark in white. */
const DARK_SCHEME_ICON =
  /<link href="data:image\/png;base64,(?<picture>[^"]+)" media="\(prefers-color-scheme: dark\)" rel="icon"/u

// protects=/favicon.ico answers with the site's own icon (#541: it answered 404, and crawlers and tools ask for it), in a
// picture that reads on a light and a dark tab strip (#586); fails_when=the build writes no such file, or a picture
// other than the head's white mark on its black disc; no_claim=how a browser shows it
test('the build writes /favicon.ico, an icon file of one 48 by 48 picture: the white mark every page’s head names for a dark browser, in the middle of a black disc', () => {
  // Arrange
  const head = readFileSync(`${SAMPLE_OUTPUT}index.html`, 'utf8')
  const headMark = decodePng(
    Buffer.from(DARK_SCHEME_ICON.exec(head)?.groups?.picture ?? '', 'base64'),
  )

  // Act
  const file = readFileSync(`${SAMPLE_OUTPUT}favicon.ico`)
  const picture = decodePng(file.subarray(file.readUInt32LE(18)))
  const pixelAt = (column: number, row: number): number[] => {
    const at = (row * picture.width + column) * picture.channels
    return [...picture.data.subarray(at, at + picture.channels)]
  }
  const markAt = (column: number, row: number): number[] => {
    const at = (row * headMark.width + column) * headMark.channels
    return [...headMark.data.subarray(at, at + headMark.channels)]
  }

  // Assert
  expect([
    file.readUInt16LE(0),
    file.readUInt16LE(2),
    file.readUInt16LE(4),
    file.readUInt8(6),
    file.readUInt8(7),
  ]).toEqual([0, 1, 1, 48, 48])
  // The middle of the head's white mark stands in the middle of the picture, as it is
  expect(markAt(16, 16)).toEqual([255, 255, 255, 255])
  expect(pixelAt(24, 24)).toEqual([255, 255, 255, 255])
  // The disc round the mark is black, and the corners are empty
  expect(pixelAt(24, 3)).toEqual([0, 0, 0, 255])
  expect(pixelAt(0, 0)).toEqual([0, 0, 0, 0])
})

test('each section the build publishes has every page of its own in one file at <section>/llms-full.txt, which llms.txt names: the Atlas’s holds the Atlas, its area and the entry and no other page, the Systems’ holds its own pages, and a section with no page has no file', () => {
  // Arrange
  const sectionFile = readFileSync(
    `${SAMPLE_OUTPUT}atlas/llms-full.txt`,
    'utf8',
  )
  const index = readFileSync(`${SAMPLE_OUTPUT}llms.txt`, 'utf8')

  // Act
  const pages = [...sectionFile.matchAll(/^Source: (?<address>.+)$/gmu)].map(
    (match) => match.groups?.address,
  )
  const otherSections = [
    'decisions',
    'exhibitions',
    'galleries',
    'systems',
  ].filter((section) => existsSync(`${SAMPLE_OUTPUT}${section}/llms-full.txt`))

  // Assert
  expect(sectionFile.split('\n')[0]).toBe('# Design World: Atlas')
  expect(pages).toEqual([
    '/atlas',
    '/atlas/a-z',
    ...ATLAS_PAGES_BELOW_THE_INDEX,
  ])
  expect(sectionFile).toContain(
    'A drawer is a panel anchored to an edge of the screen; it slides in over or beside the page while the page behind it stays in view.',
  )
  expect(otherSections).toEqual([
    'decisions',
    'exhibitions',
    'galleries',
    'systems',
  ])
  expect(index).toContain(
    'Each section also has every page of its own in one file: Decisions at /decisions/llms-full.txt, Atlas at /atlas/llms-full.txt, Systems at /systems/llms-full.txt, Galleries at /galleries/llms-full.txt, Exhibitions at /exhibitions/llms-full.txt.',
  )
})
