import { entryById, shownEntries } from './catalog.ts'
import type { Catalog, Entry, System } from './catalog.ts'
import {
  destinationOf,
  entriesCalled,
  entryCalled,
  namesMatch,
  namesOf,
} from './inventory.ts'
import type { InventoryRow } from './inventory.ts'
import {
  ENTRIES_READ_IN_EVERY_SYSTEM,
  SYSTEM_PAGE_READINGS,
} from './system-page-readings.ts'

/** One name a design system gives a thing: the name as the system writes it, and the system's own page for it. */
interface SystemName {
  /** The name, as the system's page writes it ("Navigation bar", "PageHeader"). */
  readonly name: string
  /** The system's own page for the thing, which holds the name. */
  readonly url: string
  /** The live entry of the thing the system means by the name; none while the site has no entry for it. */
  readonly entry: Entry | undefined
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
    return destinationOf(catalog, rowOfPage)
  }
  const called = entryCalled(catalog, name)
  // An entry that goes by the name is the thing
  if (called !== undefined) {
    return called
  }
  const throughRows = new Set(
    rowsCalled(rows, name).flatMap((row) => destinationOf(catalog, row) ?? []),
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
 * {@link SYSTEM_PAGE_READINGS} records, and any other page to the one entry of its row ({@link destinationOf}). A name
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
        keep(mention.name ?? row.name, mention.url, () =>
          destinationOf(catalog, row),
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

/** What a catalog's design systems call its entries: each entry's names, and the entries each system has a page for. */
interface CatalogSystemNames {
  /** Each entry's names, by the entry's id, system by system in the catalog's order. */
  readonly namesByEntry: ReadonlyMap<string, readonly EntrySystemName[]>
  /**
   * The ids of the entries each system has a page for, by the system's id: the entries its names lead to, and those
   * its pages were read to show as well ({@link SYSTEM_PAGE_READINGS}, `alsoShows`).
   */
  readonly entriesBySystem: ReadonlyMap<string, ReadonlySet<string>>
}

/** Each catalog's design systems' names, for the rows they were found in: found once for every entry of a catalog. */
const systemNamesOfRows = new WeakMap<
  readonly InventoryRow[],
  WeakMap<Catalog, CatalogSystemNames>
>()

/**
 * Finds every design system's names once for a catalog, and files them under the entries they lead to: each entry page
 * of a build asks for its own, and finding all the names for each page would repeat the work hundreds of times.
 *
 * {@link entrySystemNamesOf} and {@link systemsWithNoEquivalentOf} read it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @returns Each entry's names, and the entries each system has a page for.
 */
function catalogSystemNamesOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
): CatalogSystemNames {
  const byCatalog =
    systemNamesOfRows.get(rows) ?? new WeakMap<Catalog, CatalogSystemNames>()
  systemNamesOfRows.set(rows, byCatalog)
  const known = byCatalog.get(catalog)
  // A catalog read before keeps the names it was given
  if (known !== undefined) {
    return known
  }
  const namesByEntry = new Map<string, EntrySystemName[]>()
  const entriesBySystem = new Map<string, Set<string>>()
  // Every system's names are found once and filed under their entries
  for (const system of catalog.systems) {
    const entries = new Set<string>()
    entriesBySystem.set(system.id, entries)
    // A name that leads to an entry is filed under it, and a page read to show more things counts for each
    for (const { name, url, entry: named } of systemNamesOf(
      catalog,
      rows,
      system,
    )) {
      // A page that shows other things too is that system's page for each of them
      for (const shown of SYSTEM_PAGE_READINGS.get(url)?.alsoShows ?? []) {
        entries.add(shown)
      }
      // A name that leads to no entry is filed under none
      if (named !== undefined) {
        entries.add(named.id)
        namesByEntry.set(named.id, [
          ...(namesByEntry.get(named.id) ?? []),
          { name, url, systemTitle: system.title },
        ])
      }
    }
  }
  const found = { namesByEntry, entriesBySystem }
  byCatalog.set(catalog, found)
  return found
}

/**
 * Lists what each design system calls an entry's thing, with the system's own page for each name: the same names the
 * system's page lists for the entry ({@link systemNamesOf}), found once for every entry of a catalog.
 *
 * The entry page, its Markdown copy, the search's measure of the systems' names and the tests call it.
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
  return catalogSystemNamesOf(catalog, rows).namesByEntry.get(entry.id) ?? []
}

/**
 * Lists the design systems that have no equivalent of an entry's thing: of the systems whose whole index the inventory
 * reads (those with an `inventorySource`), each with no name that leads to the entry and no page read to show it. It
 * says so only of an entry that was looked for in every such system ({@link ENTRIES_READ_IN_EVERY_SYSTEM}); of any
 * other entry it says nothing, since a page of another name may show the thing (#827).
 *
 * The entry's Markdown copy and the tests call it.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @param entry - The entry.
 * @returns The systems' names, in the catalog's order of systems; none for an entry not looked for, and none where
 * every system has the thing.
 *
 * @example
 * ```ts
 * systemsWithNoEquivalentOf(catalog, readInventory().rows, toast) // => ['Apple Human Interface Guidelines', 'Primer']
 * ```
 */
export function systemsWithNoEquivalentOf(
  catalog: Catalog,
  rows: readonly InventoryRow[],
  entry: Pick<Entry, 'id'>,
): readonly string[] {
  // An entry nobody looked for in every system says nothing of the systems without a name for it
  if (!ENTRIES_READ_IN_EVERY_SYSTEM.has(entry.id)) {
    return []
  }
  const { entriesBySystem } = catalogSystemNamesOf(catalog, rows)
  return catalog.systems
    .filter(
      (system) =>
        system.inventorySource !== undefined &&
        entriesBySystem.get(system.id)?.has(entry.id) !== true,
    )
    .map((system) => system.title)
}

/** One design system's name of an entry, as a reader who knows the thing by that name types it into the search. */
interface SystemNameQuery {
  /** The name, as the system's page writes it. */
  readonly typed: string
  /** The page of the entry the name leads to, which the search should list first. */
  readonly address: `/${string}`
  /** Whether the entry goes by the name already (its title, an other name or a kind), so its keywords held it before. */
  readonly isNameOfEntry: boolean
}

/**
 * Makes a set of search queries from the catalog and the inventory, never from a file of questions: each name a design
 * system gives a live entry, once, expecting that entry (search round 16, #828). A name that leads to two entries, by
 * two systems, expects neither and is counted apart.
 *
 * `pnpm search:dev --system-names` ranks them.
 *
 * @param catalog - The catalog.
 * @param rows - The rows of the inventory.
 * @returns The queries, by the catalog's order of entries, each name once whatever its letter case; and how many names
 * were left out because they lead to two entries.
 *
 * @example
 * ```ts
 * systemNameQueries(catalog, readInventory().rows).queries.find(({ typed }) => typed === 'Flag')?.address
 * // => '/atlas/components/toast'
 * ```
 */
export function systemNameQueries(
  catalog: Catalog,
  rows: readonly InventoryRow[],
): { readonly queries: SystemNameQuery[]; readonly namesOfTwoEntries: number } {
  const byName = new Map<string, SystemNameQuery[]>()
  // Each name of each live entry is one query, whatever system gives it
  for (const entry of shownEntries(catalog)) {
    // A name two systems give the entry is asked once
    for (const { name } of entrySystemNamesOf(catalog, rows, entry)) {
      const key = name.trim().toLowerCase()
      const asked = byName.get(key) ?? []
      // A name already asked for this entry adds nothing
      if (!asked.some(({ address }) => address === entry.address)) {
        byName.set(key, [
          ...asked,
          {
            typed: name,
            address: entry.address,
            isNameOfEntry: entriesCalled(catalog, [name]).some(
              ({ id }) => id === entry.id,
            ),
          },
        ])
      }
    }
  }
  const sets = [...byName.values()]
  return {
    queries: sets.flatMap((asked) => (asked.length === 1 ? asked : [])),
    namesOfTwoEntries: sets.filter((asked) => asked.length > 1).length,
  }
}
