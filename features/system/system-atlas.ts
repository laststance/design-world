import type { Catalog, Entry, System } from '../../lib/catalog.ts'
import {
  destinationsOf,
  entriesCalled,
  foldName,
  namesOf,
} from '../../lib/inventory.ts'
import type { InventoryRow } from '../../lib/inventory.ts'

/** One live Atlas entry that a system has a name for, and the name it goes by there. */
export interface AtlasName {
  /** The entry's id, which a page lists once. */
  readonly entryId: string
  /** The entry's title, as the Atlas calls the pattern. */
  readonly entryTitle: string
  /** The entry's page. */
  readonly address: `/${string}`
  /** The system's own name for the pattern, as its documents write it. */
  readonly calledBy: string
}

/**
 * Finds the inventory's rows that go by a name: the row's own name or one of its other spellings, or the name a source
 * gives the row's page ("Tab bars" for the row "Bottom Navigation"), however the two write the letter case, the
 * spaces and the punctuation.
 *
 * {@link atlasNamesOf} calls it for each name a system's file gives its parts.
 *
 * @param rows - The rows of the inventory.
 * @param name - A name as a system's documents write it.
 * @returns The rows the name belongs to; none when no row goes by it.
 *
 * @example
 * ```ts
 * rowsCalled(rows, 'Tab bars').map((row) => row.name) // => ['Bottom Navigation']
 * ```
 */
export function rowsCalled(
  rows: readonly InventoryRow[],
  name: string,
): InventoryRow[] {
  const wanted = foldName(name)
  return rows.filter(
    (row) =>
      namesOf(row).some((rowName) => foldName(rowName) === wanted) ||
      row.sources.some(
        (mention) =>
          mention.name !== undefined && foldName(mention.name) === wanted,
      ),
  )
}

/**
 * Finds the Atlas entries a system has a name for, so that a system's page links to them without a list that can go
 * stale: the destinations are read from the catalog each time.
 *
 * Two kinds of name count. The inventory's rows that the system's source holds (`System.inventorySource`) carry the
 * system's own spelling of the name, and the names a system's file gives its parts (`System.names`) carry theirs. An
 * entry goes by a name when its title or another name of it is that name ({@link destinationsOf},
 * {@link entriesCalled}). A name of the second kind also leads through the inventory: a row that goes by the name, or
 * that any source spells so ("Tab bars" in the Human Interface Guidelines), leads to the entries of the row.
 *
 * The system page, its Markdown copy and the tests call it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param system - The system.
 * @returns One name per live entry, by the entry's title; the first name found for an entry is the one kept. None
 * while the site has no entry for any name of the system.
 *
 * @example
 * ```ts
 * atlasNamesOf(catalog, readInventory().rows, system).map((name) => name.entryTitle) // => ['Badge', 'Button']
 * ```
 */
export function atlasNamesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  system: System,
): AtlasName[] {
  const found = new Map<string, AtlasName>()
  /** Keeps the first name an entry is found by. */
  const keep = (entries: readonly Entry[], calledBy: string): void => {
    // Each entry is listed once, under the first name the system has for it
    for (const entry of entries) {
      // An entry already found keeps the name it was found under
      if (!found.has(entry.id)) {
        found.set(entry.id, {
          entryId: entry.id,
          entryTitle: entry.title,
          address: entry.address,
          calledBy,
        })
      }
    }
  }
  // The inventory's rows that the system's source holds, under the system's own spelling
  for (const row of rows) {
    const mention = row.sources.find(
      ({ source }) => source === system.inventorySource,
    )
    // A row the system's source does not hold is no name of the system
    if (mention !== undefined) {
      keep(destinationsOf(catalog, row), mention.name ?? row.name)
    }
  }
  // The names the system's file gives its own parts
  for (const { name } of system.names) {
    keep(entriesCalled(catalog, [name]), name)
    // A row that goes by the name, or that a source spells so, leads on to the entries of the row
    for (const row of rowsCalled(rows, name)) {
      keep(destinationsOf(catalog, row), name)
    }
  }
  return [...found.values()].toSorted((first, second) =>
    first.entryTitle.localeCompare(second.entryTitle, 'en'),
  )
}
