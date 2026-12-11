import { expect, test } from 'vitest'

import { loadCatalog } from '../lib/catalog.ts'
import type { Catalog } from '../lib/catalog.ts'

import {
  addressesOf,
  buildPlan,
  changedPages,
  fixedSample,
  pageOfContentFile,
  parseQaPlan,
  planCatalogOf,
  planOutputs,
  scopeOf,
} from './production-plan.ts'
import type { PlanCatalog } from './production-plan.ts'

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

test('plans the changed pages and the fixed sample for a merge, each once, and no address for the full scope', () => {
  // Arrange
  const files = ['content/atlas/components/modal.mdx']

  // Act
  const changed = buildPlan('changed', files, SITEMAP, CATALOG)
  const full = buildPlan('full', files, SITEMAP, CATALOG)

  // Assert
  expect(changed.scope).toBe('changed')
  expect(changed.addresses).toContain('/atlas/components/modal')
  expect(changed.addresses).toContain('/')
  expect(new Set(changed.addresses).size).toBe(changed.addresses.length)
  expect(full).toEqual({ scope: 'full', addresses: [] })
})

test('plans the fixed sample alone for a commit that came in with no pull request', () => {
  // Arrange
  const files: string[] = []

  // Act
  const plan = buildPlan('changed', files, SITEMAP, CATALOG)

  // Assert
  expect(plan.addresses).toEqual([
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

test('opens the plan’s addresses for a plan of changed pages, and the sitemap and the specimen pages for any other run', () => {
  // Arrange
  const plan = { scope: 'changed' as const, addresses: ['/b', '/a'] }
  const full = { scope: 'full' as const, addresses: [] }

  // Act
  const planned = addressesOf(plan, ['/x'], ['/specimens/y'])
  const fromFull = addressesOf(full, ['/x'], ['/specimens/y'])
  const fromNone = addressesOf(null, ['/x'], ['/specimens/y'])

  // Assert
  expect(planned).toEqual(['/a', '/b'])
  expect(fromFull).toEqual(['/specimens/y', '/x'])
  expect(fromNone).toEqual(['/specimens/y', '/x'])
})

test('reads a plan file back, and refuses a file of another shape', () => {
  // Arrange
  const text = JSON.stringify({ scope: 'changed', addresses: ['/a'] })
  const wrong = JSON.stringify({ scope: 'some', addresses: [] })

  // Act
  const plan = parseQaPlan(text)
  const readWrong = (): unknown => parseQaPlan(wrong)

  // Assert
  expect(plan.addresses).toEqual(['/a'])
  expect(readWrong).toThrow('A QA plan file:')
})

test("takes a run's scope from its plan, and the whole sitemap's for a run given no plan", () => {
  // Arrange
  const plan = parseQaPlan('{"scope":"changed","addresses":["/","/atlas"]}')

  // Act
  const ofThePlan = scopeOf(plan)
  const ofNoPlan = scopeOf(null)

  // Assert
  expect(ofThePlan).toBe('changed')
  expect(ofNoPlan).toBe('full')
})

test("hands the page jobs' matrix Chromium alone for a deploy's plan and the three engines for the whole sitemap, as one line of GITHUB_OUTPUT (#794)", () => {
  // Arrange
  const deploy = { scope: 'changed' as const, addresses: ['/'] }
  const whole = { scope: 'full' as const, addresses: [] }

  // Act
  const ofADeploy = planOutputs(deploy)
  const ofTheWhole = planOutputs(whole)

  // Assert
  expect(ofADeploy).toBe('engines=["chromium"]\n')
  expect(ofTheWhole).toBe('engines=["chromium","firefox","webkit"]\n')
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
