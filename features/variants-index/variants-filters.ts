import { countWords } from '../../lib/count-words.ts'

/**
 * The three things the Variants index filters by, in the order its controls stand: where a variant came from, what it
 * runs on, and the area of its entry. Each is also the name of the query parameter that keeps it in the page's
 * address (`?origin=original&platform=web&area=components`).
 */
const FACETS = ['origin', 'platform', 'area'] as const

/** One of the three things the index filters by. */
export type Facet = (typeof FACETS)[number]

/** What a variant is to the filters: its value in each facet (an id, such as `trial`, `web` or `components`). */
export type TileFacets = Readonly<Record<Facet, string>>

/** What the reader has chosen in each facet: one value, or `null` for every value. */
export type Filters = Readonly<Record<Facet, string | null>>

/** One value a facet offers: the id the address keeps, and the words its control shows. */
export interface FacetOption {
  readonly value: string
  readonly label: string
}

/** The values each facet offers: only those that a published variant has. */
export type FacetOptions = Readonly<Record<Facet, readonly FacetOption[]>>

/** The filters of a reader who has chosen nothing: every variant matches. */
export const NO_FILTERS: Filters = { origin: null, platform: null, area: null }

/**
 * Reads the filters an address asks for. A value that the page does not offer (a facet with no such variant, a typo in
 * a shared link) is left out, so that the page never claims a filter whose control it cannot show.
 *
 * The filter island reads it each time the address changes; tests call it with plain options.
 *
 * @param search - The address's query, with or without its `?`.
 * @param options - The values each facet offers.
 * @returns The filters; `null` in each facet the address does not name, or names with a value the page lacks.
 *
 * @example
 * ```ts
 * filtersOfSearch('?origin=trial&area=components', options) // => { origin: 'trial', platform: null, area: 'components' }
 * filtersOfSearch('?origin=nowhere', options) // => { origin: null, platform: null, area: null }
 * ```
 */
export function filtersOfSearch(
  search: string,
  options: FacetOptions,
): Filters {
  const parameters = new URLSearchParams(search)
  const chosen = (facet: Facet): string | null => {
    const value = parameters.get(facet)
    // Only a value the page offers counts
    return options[facet].some((option) => option.value === value)
      ? value
      : null
  }
  return {
    origin: chosen('origin'),
    platform: chosen('platform'),
    area: chosen('area'),
  }
}

/**
 * Writes the query that keeps the filters in the page's address, in the order of {@link FACETS}.
 *
 * @param filters - What the reader has chosen.
 * @returns `?origin=trial&area=components`; an empty string while nothing is chosen, so that the plain page keeps
 * its plain address.
 *
 * @example
 * ```ts
 * searchOfFilters({ origin: 'trial', platform: null, area: 'components' }) // => '?origin=trial&area=components'
 * searchOfFilters(NO_FILTERS) // => ''
 * ```
 */
export function searchOfFilters(filters: Filters): string {
  const parameters = new URLSearchParams()
  // Each chosen facet is one parameter
  for (const facet of FACETS) {
    const value = filters[facet]
    // A facet that is not chosen leaves no parameter
    if (value !== null) {
      parameters.set(facet, value)
    }
  }
  const query = parameters.toString()
  return query === '' ? '' : `?${query}`
}

/**
 * Chooses one value of a facet, or every value of it, and leaves the other facets as they are.
 *
 * @param filters - What the reader has chosen so far.
 * @param facet - The facet that changes.
 * @param value - The value chosen, or `null` for every value.
 * @returns The new filters.
 *
 * @example
 * ```ts
 * withFilter(NO_FILTERS, 'platform', 'mobile') // => { origin: null, platform: 'mobile', area: null }
 * ```
 */
export function withFilter(
  filters: Filters,
  facet: Facet,
  value: string | null,
): Filters {
  return { ...filters, [facet]: value }
}

/**
 * Tells whether the reader has chosen anything: whether "Clear filters" has something to clear.
 *
 * @param filters - What the reader has chosen.
 * @returns `true` when at least one facet has a value.
 *
 * @example
 * ```ts
 * isFiltered(NO_FILTERS) // => false
 * isFiltered({ ...NO_FILTERS, origin: 'trial' }) // => true
 * ```
 */
export function isFiltered(filters: Filters): boolean {
  return FACETS.some((facet) => filters[facet] !== null)
}

/**
 * Tells whether a variant matches the filters, leaving one facet out when asked: the counts of a facet ask what each
 * of its values would give with the other facets as they are.
 *
 * @param tile - The variant's value in each facet.
 * @param filters - What the reader has chosen.
 * @param ignored - A facet whose choice does not count.
 * @returns `true` when every facet that counts is unchosen or the variant's own value.
 */
function matches(tile: TileFacets, filters: Filters, ignored?: Facet): boolean {
  return FACETS.every(
    (facet) =>
      facet === ignored ||
      filters[facet] === null ||
      filters[facet] === tile[facet],
  )
}

/**
 * Says for each variant, in the order given, whether the filters keep it.
 *
 * The filter island calls it and hides the tiles that are not kept.
 *
 * @param tiles - Each variant's value in each facet, in the order of the page's tiles.
 * @param filters - What the reader has chosen.
 * @returns One flag for each variant.
 *
 * @example
 * ```ts
 * keptTiles([{ origin: 'trial', platform: 'web', area: 'layout' }], { ...NO_FILTERS, origin: 'found' }) // => [false]
 * ```
 */
export function keptTiles(
  tiles: readonly TileFacets[],
  filters: Filters,
): boolean[] {
  return tiles.map((tile) => matches(tile, filters))
}

/**
 * Counts the variants each value of a facet would give, with the other facets as the reader has them: the number
 * beside a control is what pressing it shows.
 *
 * @param tiles - Each variant's value in each facet.
 * @param filters - What the reader has chosen.
 * @param facet - The facet whose values are counted.
 * @returns The number of variants for each value that at least one variant has.
 *
 * @example
 * ```ts
 * facetCounts(tiles, NO_FILTERS, 'origin') // => Map { 'trial' => 2, 'original' => 5 }
 * ```
 */
export function facetCounts(
  tiles: readonly TileFacets[],
  filters: Filters,
  facet: Facet,
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()
  // A variant counts toward its own value when it passes the other facets
  for (const tile of tiles) {
    // Only a variant that passes the other facets is counted
    if (matches(tile, filters, facet)) {
      counts.set(tile[facet], (counts.get(tile[facet]) ?? 0) + 1)
    }
  }
  return counts
}

/**
 * Writes the line that says how many variants the page shows: the whole index's count with the entries they belong
 * to while nothing is chosen, and how many of the whole while something is.
 *
 * @param shown - How many variants the filters keep.
 * @param total - How many variants the index holds.
 * @param entryCount - How many entries those variants belong to.
 * @param filtered - Whether the reader has chosen anything.
 * @returns "150 variants of 117 entries", or "12 variants of 150".
 *
 * @example
 * ```ts
 * countLine(150, 150, 117, false) // => '150 variants of 117 entries'
 * countLine(0, 150, 117, true) // => '0 variants of 150'
 * ```
 */
export function countLine(
  shown: number,
  total: number,
  entryCount: number,
  filtered: boolean,
): string {
  const variants = countWords(shown, 'variant', 'variants')
  return filtered
    ? `${variants} of ${total}`
    : `${variants} of ${countWords(entryCount, 'entry', 'entries')}`
}
