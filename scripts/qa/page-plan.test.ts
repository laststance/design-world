import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { loadCatalog, shownPages } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

import {
  changedPages,
  fixedSample,
  hostedSitemapOf,
  pageOfContentFile,
  planCatalogOf,
  reviewPlan,
  reviewPlanReport,
} from './page-plan.ts'
import type { PlanCatalog } from './page-plan.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/** A small site: two areas, three entries (the drawer has two variants), one decision. */
const CATALOG: PlanCatalog = {
  entries: [
    { area: 'components', address: '/atlas/components/drawer' },
    { area: 'components', address: '/atlas/components/modal' },
    { area: 'components', address: '/atlas/components/tabs' },
    { area: 'color', address: '/atlas/color/hue' },
  ],
  variants: [
    {
      address: '/specimens/drawer--overlay',
      entryId: 'drawer',
      entryAddress: '/atlas/components/drawer',
      folder: 'drawer',
    },
    {
      address: '/specimens/drawer--push',
      entryId: 'drawer',
      entryAddress: '/atlas/components/drawer',
      folder: 'drawer',
    },
    {
      address: '/specimens/modal--confirm',
      entryId: 'modal',
      entryAddress: '/atlas/components/modal',
      folder: 'modal',
    },
    {
      address: '/specimens/tabs--states',
      entryId: 'tabs',
      entryAddress: '/atlas/components/tabs',
      folder: 'tabs',
    },
    {
      address: '/specimens/hue--states',
      entryId: 'hue',
      entryAddress: '/atlas/color/hue',
      folder: 'hue',
    },
  ],
  decisions: ['/decisions/drawer-over-or-beside'],
}

/** The sitemap of that site. */
const SITEMAP = [
  '/',
  '/atlas',
  '/atlas/color',
  '/atlas/color/hue',
  '/atlas/components',
  '/atlas/components/drawer',
  '/atlas/components/modal',
  '/atlas/components/tabs',
  '/decisions/drawer-over-or-beside',
  '/licence',
]

/** Every page the site has. */
const KNOWN = new Set([
  ...SITEMAP,
  ...CATALOG.variants.map((variant) => variant.address),
])

/** The fixed sample of that site: every page that is no entry, and each area's first and last entry with their specimen pages. */
const FIXED_SAMPLE = [
  '/',
  '/atlas',
  '/atlas/color',
  '/atlas/color/hue',
  '/atlas/components',
  '/atlas/components/drawer',
  '/atlas/components/tabs',
  '/decisions/drawer-over-or-beside',
  '/licence',
  '/specimens/drawer--overlay',
  '/specimens/drawer--push',
  '/specimens/hue--states',
  '/specimens/tabs--states',
]

test('names the page of a file of content/ by its path, with no closing index and no extension, and no page for any other file', () => {
  // Arrange
  const files = [
    'content/atlas/components/drawer.mdx',
    'content/atlas/components/index.mdx',
    'content/index.mdx',
    'content/licence.mdx',
    'content/atlas/components/meta.ts',
    'lib/catalog.ts',
  ]

  // Act
  const pages = files.map(pageOfContentFile)

  // Assert
  expect(pages).toEqual([
    '/atlas/components/drawer',
    '/atlas/components',
    '/',
    '/licence',
    undefined,
    undefined,
  ])
})

test('lists the pages of a changed entry, area index and decision', () => {
  // Arrange
  const files = [
    'content/atlas/color/hue.mdx',
    'content/atlas/components/index.mdx',
    'content/decisions/drawer-over-or-beside.mdx',
  ]

  // Act
  const pages = changedPages(files, CATALOG, KNOWN)

  // Assert
  expect(pages).toEqual([
    '/atlas/color/hue',
    '/atlas/components',
    '/decisions/drawer-over-or-beside',
  ])
})

test('lists the specimen pages and the entry page of every variant of a changed specimen folder', () => {
  // Arrange
  const files = ['specimens/drawer/Push.tsx']

  // Act
  const pages = changedPages(files, CATALOG, KNOWN)

  // Assert
  expect(pages).toEqual([
    '/atlas/components/drawer',
    '/specimens/drawer--overlay',
    '/specimens/drawer--push',
  ])
})

test('lists the specimen page and the entry page of a changed variant file, found by the entry whose folder holds it', () => {
  // Arrange
  const files = ['variants/modal/modal--confirm.png']

  // Act
  const pages = changedPages(files, CATALOG, KNOWN)

  // Assert
  expect(pages).toEqual([
    '/atlas/components/modal',
    '/specimens/modal--confirm',
  ])
})

test('names no page for a file that shapes every page, or for a page that is gone', () => {
  // Arrange
  const files = [
    'theme.css',
    'components/SiteHeader.astro',
    'specimens/shared/AppScreen.tsx',
    'content/atlas/components/removed.mdx',
  ]

  // Act
  const pages = changedPages(files, CATALOG, KNOWN)

  // Assert
  expect(pages).toEqual([])
})

test('samples every page that is no entry and the first and the last entry of each area, with their specimen pages', () => {
  // Arrange
  const sitemap = SITEMAP

  // Act
  const sample = fixedSample(sitemap, CATALOG)

  // Assert
  expect(sample).toEqual([
    '/',
    '/atlas',
    '/atlas/color',
    '/atlas/color/hue',
    '/atlas/components',
    '/atlas/components/drawer',
    '/atlas/components/tabs',
    '/decisions/drawer-over-or-beside',
    '/licence',
    '/specimens/drawer--overlay',
    '/specimens/drawer--push',
    '/specimens/hue--states',
    '/specimens/tabs--states',
  ])
})

test('asks no design review of a branch whose files show on no page: a document, a unit test, a script', () => {
  // Arrange
  const changedFiles = [
    'README.md',
    'features/entry/entry-view.test.ts',
    'scripts/qa/qa-plan.ts',
  ]

  // Act
  const plan = reviewPlan({
    changedFiles,
    renderingLibFiles: new Set(['lib/catalog.ts']),
    sitemap: SITEMAP,
    catalog: CATALOG,
  })

  // Assert
  expect(plan).toEqual({ showingFiles: [], sharedFiles: [], pages: [] })
})

test('opens the entry page and the specimen pages of a changed specimen folder, and no fixed sample, since the file names its pages', () => {
  // Arrange
  const changedFiles = ['specimens/drawer/Push.tsx']

  // Act
  const plan = reviewPlan({
    changedFiles,
    renderingLibFiles: new Set(),
    sitemap: SITEMAP,
    catalog: CATALOG,
  })

  // Assert
  expect(plan).toEqual({
    showingFiles: ['specimens/drawer/Push.tsx'],
    sharedFiles: [],
    pages: [
      '/atlas/components/drawer',
      '/specimens/drawer--overlay',
      '/specimens/drawer--push',
    ],
  })
})

test('opens the fixed sample for a file that shapes pages and names none: the theme, and a file of lib/ a page is rendered from', () => {
  // Arrange
  const theme = ['theme.css']
  const renderedFrom = ['lib/catalog.ts']

  // Act
  const planOfTheme = reviewPlan({
    changedFiles: theme,
    renderingLibFiles: new Set(),
    sitemap: SITEMAP,
    catalog: CATALOG,
  })
  const planOfLib = reviewPlan({
    changedFiles: renderedFrom,
    renderingLibFiles: new Set(['lib/catalog.ts']),
    sitemap: SITEMAP,
    catalog: CATALOG,
  })

  // Assert
  expect(planOfTheme.sharedFiles).toEqual(['theme.css'])
  expect(planOfTheme.pages).toEqual(FIXED_SAMPLE)
  expect(planOfLib.sharedFiles).toEqual(['lib/catalog.ts'])
  expect(planOfLib.pages).toEqual(FIXED_SAMPLE)
})

test('opens the page of a changed content file, and the fixed sample beside it for a page that is gone, which names no page', () => {
  // Arrange
  const changedFiles = [
    'content/atlas/components/modal.mdx',
    'content/atlas/components/menu.mdx',
  ]

  // Act
  const plan = reviewPlan({
    changedFiles,
    renderingLibFiles: new Set(),
    sitemap: SITEMAP,
    catalog: CATALOG,
  })

  // Assert
  expect(plan.showingFiles).toEqual(changedFiles)
  expect(plan.sharedFiles).toEqual(['content/atlas/components/menu.mdx'])
  expect(plan.pages).toEqual(
    [...FIXED_SAMPLE, '/atlas/components/modal'].toSorted(),
  )
})

test('says a branch that shows on no page needs no design review, in one line that counts its files', () => {
  // Arrange
  const review = { showingFiles: [], sharedFiles: [], pages: [] }

  // Act
  const lines = reviewPlanReport({
    review,
    changedCount: 3,
    base: 'origin/main',
    sitemapProblems: ['There is no sitemap.'],
  })

  // Assert
  expect(lines).toEqual([
    '3 files changed since origin/main, and none changes what a page shows: /plan-design-review and /design-review are not needed (PR_CYCLE.md, steps 2 and 4).',
  ])
})

test('lists the pages a branch asks the design review to open, one to a line, after the line that says why the fixed sample is among them', () => {
  // Arrange
  const review = {
    showingFiles: ['theme.css', 'specimens/drawer/Push.tsx'],
    sharedFiles: ['theme.css'],
    pages: ['/', '/atlas/components/drawer'],
  }

  // Act
  const lines = reviewPlanReport({
    review,
    changedCount: 4,
    base: 'v1-round',
    sitemapProblems: [],
  })

  // Assert
  expect(lines).toEqual([
    '2 of the 4 files changed since v1-round change what a page shows: run /design-review on a local build at 390, 768 and 1280 px, on these 2 pages (PR_CYCLE.md, step 4).',
    'theme.css shape pages and name none, so the fixed sample is among them.',
    '/',
    '/atlas/components/drawer',
  ])
})

test('names five shared files and counts the rest, and says the pages cannot be listed while the hosted build has no sitemap', () => {
  // Arrange
  const shared = ['a.css', 'b.css', 'c.css', 'd.css', 'e.css', 'f.css', 'g.css']
  const review = { showingFiles: shared, sharedFiles: shared, pages: ['/'] }

  // Act
  const lines = reviewPlanReport({
    review,
    changedCount: 7,
    base: 'origin/main',
    sitemapProblems: [],
  })
  const linesWithNoSitemap = reviewPlanReport({
    review,
    changedCount: 7,
    base: 'origin/main',
    sitemapProblems: ['There is no sitemap at .hosted-build/dist/sitemap.xml.'],
  })

  // Assert
  expect(lines[1]).toBe(
    'a.css, b.css, c.css, d.css, e.css and 2 more shape pages and name none, so the fixed sample is among them.',
  )
  expect(linesWithNoSitemap).toEqual([
    '7 of the 7 files changed since origin/main change what a page shows, and the pages cannot be listed:',
    'There is no sitemap at .hosted-build/dist/sitemap.xml.',
  ])
})

test('reduces the real catalog to entries, variants and decisions whose pages agree with one another: each variant belongs to an entry that is there, and its page is a specimen page', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const plan = planCatalogOf(catalog)
  const entryPages = new Set(plan.entries.map((entry) => entry.address))
  const variantsOfAnUnknownEntry = plan.variants.filter(
    (variant) => !entryPages.has(variant.entryAddress),
  )
  const variantsOffTheSpecimenRoute = plan.variants.filter(
    (variant) => !variant.address.startsWith('/specimens/'),
  )

  // Assert
  expect(plan.entries.length).toBeGreaterThan(0)
  expect(plan.variants.length).toBeGreaterThan(0)
  expect(variantsOfAnUnknownEntry).toEqual([])
  expect(variantsOffTheSpecimenRoute).toEqual([])
  expect(plan.variants.every((variant) => variant.folder !== '')).toBe(true)
})

test('the fixed sample of the real site is a small share of its pages: it holds the first and the last entry of each area and no more than a third of the entries', () => {
  // Arrange
  const plan = planCatalogOf(catalogOnce())
  const sitemap = plan.entries.map((entry) => entry.address)

  // Act
  const sample = fixedSample(sitemap, plan)
  const entriesInTheSample = sample.filter((page) => sitemap.includes(page))

  // Assert
  expect(entriesInTheSample.length).toBeLessThanOrEqual(
    Math.ceil(sitemap.length / 3),
  )
  expect(entriesInTheSample.length).toBeGreaterThan(0)
})

test('names a hosted build whose sitemap lacks a published page that is no entry, such as /licence, and passes one that holds every page of the checkout', () => {
  // Arrange
  const catalog = catalogOnce()
  const folder = mkdtempSync(join(tmpdir(), 'page-plan-sitemap-'))
  const whole = join(folder, 'whole.xml')
  const withoutLicence = join(folder, 'without-licence.xml')
  const addresses = [
    ...catalog.entries.map((entry) => entry.address),
    ...catalog.decisions.map((decision) => decision.address),
    ...shownPages(catalog).map((page) => page.address),
  ]
  const sitemapOf = (paths: readonly string[]): string =>
    paths
      .map((path) => `<loc>https://design-world.example${path}</loc>`)
      .join('')
  writeFileSync(whole, sitemapOf(addresses))
  writeFileSync(
    withoutLicence,
    sitemapOf(addresses.filter((address) => address !== '/licence')),
  )

  // Act
  const ofWhole = hostedSitemapOf(catalog, whole)
  const ofWithoutLicence = hostedSitemapOf(catalog, withoutLicence)
  rmSync(folder, { recursive: true })

  // Assert
  expect(ofWhole.problems).toEqual([])
  expect(ofWithoutLicence.problems).toEqual([
    "The build's sitemap lacks 1 page of this checkout (/licence): it is older than the checkout; build again (pnpm build:e2e).",
  ])
})
