import { entryById } from '../../lib/catalog.ts'
import type { Catalog, Entry, System } from '../../lib/catalog.ts'
import {
  destinationsOf,
  entryCalled,
  namesMatch,
  namesOf,
} from '../../lib/inventory.ts'
import type { InventoryRow } from '../../lib/inventory.ts'

import { SYSTEM_PAGE_READINGS } from './system-page-readings.ts'

/** One name a design system gives a thing: the name as the system writes it, and the system's own page for it. */
interface SystemName {
  /** The name, as the system's page writes it ("Navigation bar", "PageHeader"). */
  readonly name: string
  /** The system's own page for the thing, which holds the name. */
  readonly url: string
  /** The live entry of the thing the system means by the name; none while the site has no entry for it. */
  readonly entry: Entry | undefined
}

/** One live Atlas entry that a system has a name for, and the names it goes by there. */
interface AtlasName {
  /** The entry's id, which a page lists once. */
  readonly entryId: string
  /** The entry's title, as the Atlas calls the pattern. */
  readonly entryTitle: string
  /** The entry's page. */
  readonly address: `/${string}`
  /** The system's own names for the thing, as its documents write them, by name; never empty. */
  readonly calledBy: readonly string[]
}

/** One name a design system gives an entry's thing, as the entry page lists it: the name, its page and the system. */
export interface EntrySystemName {
  /** The name, as the system's page writes it. */
  readonly name: string
  /** The system's own page for the thing. */
  readonly url: string
  /** The system's name, as its maker gives it. */
  readonly systemTitle: string
}

/**
 * Finds the inventory's rows that go by a name: the row's own name or one of its other spellings, or the name a source
 * gives the row's page ("Tab bars" for the row "Bottom Navigation"), however the two write the letter case, the
 * spaces and the punctuation.
 *
 * {@link systemNamesOf} calls it for each name a system's file gives its parts.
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
  return rows.filter(
    (row) =>
      namesOf(row).some((rowName) => namesMatch(rowName, name)) ||
      row.sources.some(
        (mention) =>
          mention.name !== undefined && namesMatch(mention.name, name),
      ),
  )
}

/**
 * Finds the entry of the thing a system's file names: the entry of the inventory's row that holds the same page, else
 * the one entry that goes by the name ({@link entryCalled}), else the one entry that the rows going by the name lead to.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param name - The name, as the system's file writes it.
 * @param url - The system's own page for it.
 * @returns The entry; none while no entry, or more than one, stands for the name.
 */
function entryOfFileName(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  name: string,
  url: string,
): Entry | undefined {
  const rowOfPage = rows.find((row) =>
    row.sources.some((mention) => mention.url === url),
  )
  // A page the inventory holds leads where its row leads
  if (rowOfPage !== undefined) {
    return destinationsOf(catalog, rowOfPage)[0]
  }
  const called = entryCalled(catalog, name)
  // An entry that goes by the name is the thing
  if (called !== undefined) {
    return called
  }
  const throughRows = new Set(
    rowsCalled(rows, name).flatMap((row) => destinationsOf(catalog, row)),
  )
  const [only] = throughRows
  // The rows that go by the name lead to the thing only when they agree on it
  return throughRows.size === 1 ? only : undefined
}

/**
 * Lists every name a design system gives a thing, each with the system's own page for it and the entry of the thing,
 * so that a system's page and an entry's page say the same.
 *
 * Two kinds of name count. The inventory's rows that the system's source holds (`System.inventorySource`) carry the
 * system's own spelling of the name, and the names a system's file gives its parts (`System.names`) carry theirs. A
 * name leads where the system's own page says: a page read as another thing than its spelling says leads where
 * {@link SYSTEM_PAGE_READINGS} records, and any other page to the one entry of its row ({@link destinationsOf}). A name
 * never leads to two entries, and a name the site has no entry for leads to none.
 *
 * The system page, its Markdown copy, the entry page and the tests call it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param system - The system.
 * @returns Every name of the system, each page once, by name.
 *
 * @example
 * ```ts
 * systemNamesOf(catalog, readInventory().rows, primer).find(({ name }) => name === 'PageHeader')?.entry // => undefined
 * ```
 */
export function systemNamesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  system: System,
): SystemName[] {
  const names = new Map<string, SystemName>()
  /** Keeps a name once for each of the system's pages, the first way it is found. */
  const keep = (
    name: string,
    url: string,
    entryOf: () => Entry | undefined,
  ): void => {
    // A page already listed keeps the name it was found under
    if (names.has(url)) {
      return
    }
    const reading = SYSTEM_PAGE_READINGS.get(url)
    // A page read as another thing leads where its reading says
    const entry =
      reading === undefined
        ? entryOf()
        : reading.entry === null
          ? undefined
          : entryById(catalog, reading.entry)
    names.set(url, { name, url, entry })
  }
  // The inventory's rows that the system's source holds, under the system's own spelling
  for (const row of rows) {
    // Each page of the system's source on the row is one name of the system
    for (const mention of row.sources) {
      // A page of another source is no name of the system
      if (mention.source === system.inventorySource) {
        keep(
          mention.name ?? row.name,
          mention.url,
          () => destinationsOf(catalog, row)[0],
        )
      }
    }
  }
  // The names the system's file gives its own parts
  for (const { name, url } of system.names) {
    keep(name, url, () => entryOfFileName(catalog, rows, name, url))
  }
  return [...names.values()].toSorted((first, second) =>
    first.name.localeCompare(second.name, 'en'),
  )
}

/**
 * Gathers a system's names by the entry each leads to, so that a system's page lists each entry once with every name
 * the system gives it.
 *
 * The system page, its Markdown copy and the tests call it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param system - The system.
 * @returns One row per live entry the system has a name for, by the entry's title; none while the site has no entry
 * for any name of the system.
 *
 * @example
 * ```ts
 * atlasNamesOf(catalog, readInventory().rows, materialDesign).find(({ entryId }) => entryId === 'bottom-navigation')?.calledBy
 * // => ['Navigation bar']
 * ```
 */
export function atlasNamesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  system: System,
): AtlasName[] {
  const found = new Map<string, { entry: Entry; calledBy: string[] }>()
  // Each name that leads to an entry joins that entry's row
  for (const { name, entry } of systemNamesOf(catalog, rows, system)) {
    // A name the site has no entry for stands in no entry's row
    if (entry === undefined) {
      continue
    }
    const known = found.get(entry.id)
    // The first name of an entry opens its row; a later one joins it unless it is the same name
    if (known === undefined) {
      found.set(entry.id, { entry, calledBy: [name] })
    } else if (!known.calledBy.includes(name)) {
      known.calledBy.push(name)
    }
  }
  return [...found.values()]
    .map(({ entry, calledBy }) => ({
      entryId: entry.id,
      entryTitle: entry.title,
      address: entry.address,
      calledBy,
    }))
    .toSorted((first, second) =>
      first.entryTitle.localeCompare(second.entryTitle, 'en'),
    )
}

/**
 * Writes the line under an entry in a system's Atlas list: what the system calls the thing, each name between double
 * quotes as the system's page writes it.
 *
 * The system page and its Markdown copy call it, so that the two say the same.
 *
 * @param systemTitle - The system's name.
 * @param calledBy - The system's names for the thing; never empty.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * calledByLine('Atlassian Design System', ['Design tokens', 'Tokens'])
 * // => 'Atlassian Design System calls it "Design tokens" and "Tokens".'
 * ```
 */
export function calledByLine(
  systemTitle: string,
  calledBy: readonly string[],
): string {
  const quoted = calledBy.map((name) => `"${name}"`)
  const last = quoted.at(-1) ?? ''
  // Two or more names end with "and" before the last
  const names =
    quoted.length > 1 ? `${quoted.slice(0, -1).join(', ')} and ${last}` : last
  return `${systemTitle} calls it ${names}.`
}

/**
 * Writes the line under a name of a system that the Atlas has no entry for: what the system's page shows, and that no
 * entry stands for it.
 *
 * The system page and its Markdown copy call it.
 *
 * @param shows - What the page shows, in the site's own words.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * noEntryLine('a row of dots that marks a step') // => 'A row of dots that marks a step. The Atlas has no entry for it.'
 * ```
 */
export function noEntryLine(shows: string): string {
  return `${shows.charAt(0).toUpperCase()}${shows.slice(1)}. The Atlas has no entry for it.`
}

/** A name of a system that its page was read to give to a thing the Atlas has no entry for. */
interface NameWithNoEntry {
  /** The name, as the system's page writes it. */
  readonly name: string
  /** The system's own page for the thing. */
  readonly url: string
  /** What the page shows, in the site's own words. */
  readonly shows: string
}

/**
 * Lists the names of a system that its pages were read to give to things the Atlas has no entry for, with what each
 * page shows: a system's page shows them without a link, where their spelling had joined them to another thing (#809).
 * A name that no row or entry ever went by is not listed, since nobody read its page.
 *
 * The system page and its Markdown copy call it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param system - The system.
 * @returns The names, by name; none while no page of the system was read so.
 *
 * @example
 * ```ts
 * namesWithNoEntryOf(catalog, readInventory().rows, primer).map(({ name }) => name) // => ['PageHeader']
 * ```
 */
export function namesWithNoEntryOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  system: System,
): NameWithNoEntry[] {
  return systemNamesOf(catalog, rows, system).flatMap(({ name, url }) => {
    const reading = SYSTEM_PAGE_READINGS.get(url)
    // Only a page read as a thing with no entry is listed
    return reading?.entry === null ? [{ name, url, shows: reading.shows }] : []
  })
}

/** Each catalog's design systems' names, by the entry they lead to, for the rows they were found in. */
const namesByEntryOfRows = new WeakMap<
  readonly InventoryRow[],
  WeakMap<Catalog, ReadonlyMap<string, readonly EntrySystemName[]>>
>()

/**
 * Lists what each design system calls an entry's thing, with the system's own page for each name: the same names the
 * system's page lists for the entry ({@link systemNamesOf}), found once for every entry of a catalog.
 *
 * The entry page and its tests call it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param entry - The entry.
 * @returns The names, system by system in the catalog's order of systems and by name within one; none while no system
 * has a name for the thing.
 *
 * @example
 * ```ts
 * entrySystemNamesOf(catalog, readInventory().rows, bottomNavigation).map(({ name }) => name)
 * // => ['Tab bars', 'Tab bars', 'Navigation bar']
 * ```
 */
export function entrySystemNamesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  entry: Pick<Entry, 'id'>,
): readonly EntrySystemName[] {
  const byCatalog =
    namesByEntryOfRows.get(rows) ??
    new WeakMap<Catalog, ReadonlyMap<string, readonly EntrySystemName[]>>()
  namesByEntryOfRows.set(rows, byCatalog)
  const known = byCatalog.get(catalog)
  // A catalog read before keeps the names it was given
  if (known !== undefined) {
    return known.get(entry.id) ?? []
  }
  const byEntry = new Map<string, EntrySystemName[]>()
  // Every system's names are found once and filed under their entries
  for (const system of catalog.systems) {
    // A name that leads to an entry is filed under it
    for (const { name, url, entry: named } of systemNamesOf(
      catalog,
      rows,
      system,
    )) {
      // A name that leads to no entry is filed under none
      if (named !== undefined) {
        byEntry.set(named.id, [
          ...(byEntry.get(named.id) ?? []),
          { name, url, systemTitle: system.title },
        ])
      }
    }
  }
  byCatalog.set(catalog, byEntry)
  return byEntry.get(entry.id) ?? []
}
