import type { Catalog, Entry, System } from '../../lib/catalog.ts'
import type { InventoryRow } from '../../lib/inventory.ts'
import { systemNamesOf } from '../../lib/system-names.ts'
import { SYSTEM_PAGE_READINGS } from '../../lib/system-page-readings.ts'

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
