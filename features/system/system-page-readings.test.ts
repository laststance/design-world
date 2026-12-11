import { expect, test } from 'vitest'

import { entryById, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog, System } from '../../lib/catalog.ts'
import { readInventory } from '../../lib/inventory.ts'

import {
  atlasNamesOf,
  entrySystemNamesOf,
  namesWithNoEntryOf,
  systemNamesOf,
} from './system-atlas.ts'
import { SYSTEM_PAGE_READINGS } from './system-page-readings.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the site's catalog the first time a test asks, and hands the same catalog to every later test.
 *
 * @returns The catalog of the checkout's content.
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Finds a system of the site by its id, failing the test where the site has no such system.
 *
 * @param catalog - The catalog.
 * @param id - The system's id.
 * @returns The system.
 */
function systemWithId(catalog: Catalog, id: string): System {
  const system = catalog.systems.find((candidate) => candidate.id === id)
  // A test names a system the site has
  if (system === undefined) {
    throw new Error(`No system ${id}`)
  }
  return system
}

/**
 * Finds where a system's name leads on its page: the entry's id, or "no entry".
 *
 * @param catalog - The catalog.
 * @param systemId - The system's id.
 * @param name - The name, as the system's page writes it.
 * @returns The entry ids of every page of the system with that name.
 */
function whereNameLeads(
  catalog: Catalog,
  systemId: string,
  name: string,
): string[] {
  return systemNamesOf(
    catalog,
    readInventory().rows,
    systemWithId(catalog, systemId),
  )
    .filter((systemName) => systemName.name === name)
    .map((systemName) => systemName.entry?.id ?? 'no entry')
}

test('no name stands under two entries on any system page: Primer\'s "SegmentedControl", Apple\'s "Scroll views" and Material Design\'s "Divider" each lead to one entry (#809)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const namesUnderTwoEntries = catalog.systems.flatMap((system) => {
    const entriesOfName = new Map<string, string[]>()
    // Each entry row of the page files its names
    for (const { entryId, calledBy } of atlasNamesOf(catalog, rows, system)) {
      // A name listed under an entry joins that name's entries
      for (const name of calledBy) {
        entriesOfName.set(name, [...(entriesOfName.get(name) ?? []), entryId])
      }
    }
    return [...entriesOfName]
      .filter(([, entryIds]) => entryIds.length > 1)
      .map(
        ([name, entryIds]) => `${system.id}: ${name} -> ${entryIds.join(', ')}`,
      )
  })

  // Assert
  expect(namesUnderTwoEntries).toEqual([])
})

test("each name the four reviews list leads to the entry of the thing its system's own page shows, or to none: Navigation bar to Bottom navigation, Label to Tag, PageHeader to none (#809)", () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const destinations = {
    materialNavigationBar: whereNameLeads(
      catalog,
      'material-design',
      'Navigation bar',
    ),
    materialTextFields: whereNameLeads(
      catalog,
      'material-design',
      'Text fields',
    ),
    materialDivider: whereNameLeads(catalog, 'material-design', 'Divider'),
    primerLabel: whereNameLeads(catalog, 'primer', 'Label'),
    primerPageHeader: whereNameLeads(catalog, 'primer', 'PageHeader'),
    primerSegmentedControl: whereNameLeads(
      catalog,
      'primer',
      'SegmentedControl',
    ),
    appleScrollViews: whereNameLeads(catalog, 'apple-hig', 'Scroll views'),
    appleTextFields: whereNameLeads(catalog, 'apple-hig', 'Text fields'),
    appleDarkMode: whereNameLeads(catalog, 'apple-hig', 'Dark Mode'),
    appleLabels: whereNameLeads(catalog, 'apple-hig', 'Labels'),
    atlassianPageHeader: whereNameLeads(
      catalog,
      'atlassian-design-system',
      'Page header',
    ),
    atlassianGrid: whereNameLeads(catalog, 'atlassian-design-system', 'Grid'),
    bootstrapDropdowns: whereNameLeads(catalog, 'bootstrap', 'Dropdowns'),
    astryxStepper: whereNameLeads(catalog, 'astryx', 'Stepper'),
  }

  // Assert
  expect(destinations).toEqual({
    materialNavigationBar: ['bottom-navigation'],
    materialTextFields: ['text-input'],
    materialDivider: ['divider'],
    primerLabel: ['tag'],
    primerPageHeader: ['no entry'],
    primerSegmentedControl: ['segmented-control'],
    appleScrollViews: ['scroll-view'],
    appleTextFields: ['text-input'],
    appleDarkMode: ['dark-mode'],
    appleLabels: ['no entry'],
    atlassianPageHeader: ['no entry'],
    atlassianGrid: ['layout-grid'],
    bootstrapDropdowns: ['dropdown-menu'],
    astryxStepper: ['steps'],
  })
})

test('a system page lists, without a link, the names its pages give things the Atlas has no entry for, with what each shows (#809)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const namesWithNoEntry = Object.fromEntries(
    catalog.systems.map((system) => [
      system.id,
      namesWithNoEntryOf(catalog, rows, system).map(({ name }) => name),
    ]),
  )

  // Assert
  expect(namesWithNoEntry).toEqual({
    airbnb: [],
    'apple-hig': ['Labels'],
    astryx: [],
    'atlassian-design-system': ['Page header', 'Progress indicator', 'Tile'],
    bootstrap: [],
    'liquid-glass': [],
    'material-design': [],
    primer: ['PageHeader'],
  })
})

test('every page read is a page of a design system the site introduces, and every entry it leads to is live', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()
  const systemPages = new Set([
    ...catalog.systems.flatMap((system) => system.names.map(({ url }) => url)),
    ...rows.flatMap((row) =>
      row.sources
        .filter((mention) =>
          catalog.systems.some(
            (system) => system.inventorySource === mention.source,
          ),
        )
        .map((mention) => mention.url),
    ),
  ])

  // Act
  const pagesOfNoSystem = [...SYSTEM_PAGE_READINGS.keys()].filter(
    (url) => !systemPages.has(url),
  )
  const entriesNotLive = [...SYSTEM_PAGE_READINGS.values()].flatMap(
    ({ entry }) =>
      entry !== null && entryById(catalog, entry) === undefined ? [entry] : [],
  )

  // Assert
  expect(SYSTEM_PAGE_READINGS.size).toBe(17)
  expect(pagesOfNoSystem).toEqual([])
  expect(entriesNotLive).toEqual([])
})

test('an entry page lists what each design system calls the thing, from the same names as the system pages: Bottom navigation is Apple\'s and Liquid Glass\'s "Tab bars" and Material Design\'s "Navigation bar" (#480)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const bottomNavigation = entrySystemNamesOf(catalog, rows, {
    id: 'bottom-navigation',
  }).map(({ name, systemTitle }) => `${systemTitle}: ${name}`)
  const textInput = entrySystemNamesOf(catalog, rows, { id: 'text-input' }).map(
    ({ name, systemTitle }) => `${systemTitle}: ${name}`,
  )
  const siteHeader = entrySystemNamesOf(catalog, rows, { id: 'site-header' })

  // Assert
  expect(bottomNavigation).toEqual([
    'Apple Human Interface Guidelines: Tab bars',
    'Liquid Glass: Tab bars',
    'Material Design: Navigation bar',
  ])
  expect(textInput).toEqual([
    'Apple Human Interface Guidelines: Text fields',
    'Astryx: Text Input',
    'Atlassian Design System: Text field',
    'Bootstrap: Form controls',
    'Material Design: Text fields',
    'Primer: TextInput',
  ])
  expect(siteHeader).toEqual([])
})
