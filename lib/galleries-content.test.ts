import { expect, test } from 'vitest'

import { loadCatalog, partsOf } from './catalog.ts'
import type { Catalog } from './catalog.ts'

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

test('the Galleries page lists the twelve galleries the goal names, in its order, each with its own link', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const galleries = catalog.galleries.map(({ id, name, url }) => ({
    id,
    name,
    host: new URL(url).hostname,
  }))

  // Assert
  expect(galleries).toEqual([
    { id: 'mui-storybook', name: 'mui-storybook', host: 'github.com' },
    { id: 'mobbin', name: 'Mobbin', host: 'mobbin.com' },
    {
      id: 'web-motion-catalog',
      name: 'Web Motion Catalog',
      host: 'web-motion-catalog.com',
    },
    { id: 'dribbble', name: 'Dribbble', host: 'dribbble.com' },
    { id: 'layers', name: 'Layers', host: 'layers.to' },
    { id: 'v0-templates', name: 'v0 templates', host: 'v0.app' },
    {
      id: 'component-gallery',
      name: 'The Component Gallery',
      host: 'component.gallery',
    },
    { id: 'refero', name: 'Refero', host: 'refero.design' },
    { id: 'godly', name: 'Godly', host: 'recent.design' },
    { id: 'land-book', name: 'Land-book', host: 'land-book.com' },
    { id: 'page-flows', name: 'Page Flows', host: 'pageflows.com' },
    { id: '21st-dev', name: '21st.dev', host: '21st.dev' },
  ])
})

test('the ten picks the goal names each have a page at /galleries/picks/<slug>, by title', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const picks = catalog.picks.map(({ address, title }) => ({ address, title }))

  // Assert
  expect(picks).toEqual([
    {
      address: '/galleries/picks/bento-layouts-on-a-phone',
      title: 'Bento layouts on a phone',
    },
    { address: '/galleries/picks/command-palettes', title: 'Command palettes' },
    {
      address: '/galleries/picks/dark-themes-that-keep-their-hierarchy',
      title: 'Dark themes that keep their hierarchy',
    },
    {
      address: '/galleries/picks/dashboards-with-calm-density',
      title: 'Dashboards with calm density',
    },
    { address: '/galleries/picks/data-tables', title: 'Data tables' },
    {
      address: '/galleries/picks/empty-states-with-something-to-do',
      title: 'Empty states with something to do',
    },
    {
      address: '/galleries/picks/motion-that-explains-where-a-thing-went',
      title: 'Motion that explains where a thing went',
    },
    { address: '/galleries/picks/onboarding-flows', title: 'Onboarding flows' },
    { address: '/galleries/picks/pricing-pages', title: 'Pricing pages' },
    { address: '/galleries/picks/settings-screens', title: 'Settings screens' },
  ])
})

test('every pick sends the reader to examples in at least two galleries, and to at least three entries of the Atlas found through the catalog', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const thinPicks = catalog.picks
    .map((pick) => ({
      id: pick.id,
      galleries: new Set(pick.findIn.map((place) => place.gallery)).size,
      entries: partsOf(catalog, pick).length,
    }))
    .filter(({ galleries, entries }) => galleries < 2 || entries < 3)

  // Assert
  expect(catalog.picks.length).toBe(10)
  expect(thinPicks).toEqual([])
})

test('every pick about a screen that a live entry names lists that entry first under "In the Atlas", so that the reader meets the name of the screen before its parts (#962)', () => {
  // Arrange
  const catalog = catalogOnce()
  // No live entry names a pricing page, or motion that explains where a thing went, so those two picks lead with a part
  const picksOfNoEntry = [
    'motion-that-explains-where-a-thing-went',
    'pricing-pages',
  ]

  // Act
  const firstEntries = Object.fromEntries(
    catalog.picks
      .filter((pick) => !picksOfNoEntry.includes(pick.id))
      .map((pick) => [pick.id, partsOf(catalog, pick)[0]?.id]),
  )

  // Assert
  expect(firstEntries).toEqual({
    'bento-layouts-on-a-phone': 'bento-grid',
    'command-palettes': 'command-palette',
    'dark-themes-that-keep-their-hierarchy': 'dark-mode',
    'dashboards-with-calm-density': 'dashboard',
    'data-tables': 'data-table',
    'empty-states-with-something-to-do': 'empty-state',
    'onboarding-flows': 'onboarding',
    'settings-screens': 'settings',
  })
})

test('every link of the galleries and the picks is an https address, never a plain one', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const plainAddresses = [
    ...catalog.galleries.map((gallery) => gallery.url),
    ...catalog.picks.flatMap((pick) => pick.findIn.map((place) => place.url)),
  ].filter((address) => new URL(address).protocol !== 'https:')

  // Assert
  expect(plainAddresses).toEqual([])
})
