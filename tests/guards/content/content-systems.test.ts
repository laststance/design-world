import { expect, test } from 'vitest'

import { atlasNamesOf } from '../../../features/system/system-atlas.ts'
import { loadCatalog } from '../../../lib/catalog.ts'
import type { Catalog } from '../../../lib/catalog.ts'
import { readInventory } from '../../../lib/inventory.ts'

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

/** The eight systems the product goal lists, by the id of each file under content/systems/. */
const SYSTEM_IDS = [
  'airbnb',
  'apple-hig',
  'astryx',
  'atlassian-design-system',
  'bootstrap',
  'liquid-glass',
  'material-design',
  'primer',
]

test('the content holds the eight systems of the product goal, each at /systems/<slug>', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const addresses = catalog.systems.map((system) => system.address)

  // Assert
  expect(addresses.toSorted()).toEqual(SYSTEM_IDS.map((id) => `/systems/${id}`))
})

test('every system names at least two official pages that a link check can open, each once, with what to look for there', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const sourceFacts = catalog.systems.map((system) => ({
    id: system.id,
    count: system.read.length,
    allHttps: system.read.every(({ url }) => url.startsWith('https://')),
    distinct: new Set(system.read.map(({ url }) => url)).size,
    allSayWhatToLookFor: system.read.every(({ lookFor }) => lookFor.length > 0),
  }))

  // Assert
  for (const fact of sourceFacts) {
    expect(
      fact.count,
      `${fact.id} names two or more pages`,
    ).toBeGreaterThanOrEqual(2)
    expect(fact.allHttps, `${fact.id} gives every page an https address`).toBe(
      true,
    )
    expect(fact.distinct, `${fact.id} names each page once`).toBe(fact.count)
    expect(fact.allSayWhatToLookFor, `${fact.id} says what to look for`).toBe(
      true,
    )
  }
})

test('every system that names a source of the inventory names one the inventory lists, so that its Atlas links are not lost to a misspelled id', () => {
  // Arrange
  const catalog = catalogOnce()
  const listed = new Set(readInventory().sources.map((source) => source.id))

  // Act
  const unknown = catalog.systems
    .filter(
      (system) =>
        system.inventorySource !== undefined &&
        !listed.has(system.inventorySource),
    )
    .map((system) => `${system.id}: ${system.inventorySource ?? ''}`)

  // Assert
  expect(unknown).toEqual([])
})

test('every system links at least one Atlas entry that it has a name for, found through the catalog and the inventory', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const entriesLinked = Object.fromEntries(
    catalog.systems.map((system) => [
      system.id,
      atlasNamesOf(catalog, rows, system).length > 0,
    ]),
  )

  // Assert
  expect(entriesLinked).toEqual({
    airbnb: true,
    'apple-hig': true,
    astryx: true,
    'atlassian-design-system': true,
    bootstrap: true,
    'liquid-glass': true,
    'material-design': true,
    primer: true,
  })
})

test('a system whose pages leave something unsourced says so on its page', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const withNotes = catalog.systems
    .filter((system) => system.limits !== undefined)
    .map((system) => system.id)

  // Assert
  expect(withNotes).toEqual(['airbnb', 'apple-hig', 'liquid-glass'])
})
