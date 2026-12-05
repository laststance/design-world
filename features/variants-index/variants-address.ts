import { pagePath } from '../../lib/page-moves.ts'

import { searchOfFilters } from './variants-filters.ts'
import type { Filters } from './variants-filters.ts'

/** The event the island fires when it writes the filters into the address, so that its own store reads it again. */
const FILTERS_CHANGE_EVENT = 'design-world:variants-filters-change'

/**
 * Reads the query of the address, which keeps the filters (`?origin=trial&area=components`).
 *
 * The filter island's store calls it to learn what the address asks for.
 *
 * @param view - The page's window.
 * @returns The address's query, with its `?`, or an empty string when it has none.
 *
 * @example
 * ```ts
 * currentSearch(window) // => '?origin=trial'
 * ```
 */
export function currentSearch(view: Window): string {
  return view.location.search
}

/**
 * Tells the store of the filter island when the address changes under it: through the island's own write
 * ({@link writeFilters}), and through Back and Forward, which can land on an entry of this page that has other
 * filters.
 *
 * The filter island calls it as the subscription of its store.
 *
 * @param view - The page's window.
 * @param onChange - What to call when the address may have changed.
 * @returns The function that ends the subscription.
 *
 * @example
 * ```ts
 * const stop = subscribeToFilters(window, () => render())
 * stop()
 * ```
 */
export function subscribeToFilters(
  view: Window,
  onChange: () => void,
): () => void {
  view.addEventListener('popstate', onChange)
  view.addEventListener(FILTERS_CHANGE_EVENT, onChange)
  return (): void => {
    view.removeEventListener('popstate', onChange)
    view.removeEventListener(FILTERS_CHANGE_EVENT, onChange)
  }
}

/**
 * Writes the filters into the address of the page on screen, in the entry the reader is on: a filter is no place of
 * its own, so one Back still leaves the page, and Back from an entry that a tile opened returns to the list with its
 * filters, which the address keeps. It writes nothing once another page is on screen, where a press made late would
 * put the filters into that page's address.
 *
 * The filter island calls it when the reader chooses a value or clears the filters.
 *
 * @param view - The page's window.
 * @param filters - What the reader has chosen.
 * @param indexPath - The path of the Variants index, which the address must still be at.
 *
 * @example
 * ```ts
 * writeFilters(window, { origin: 'trial', platform: null, area: null }, '/variants') // the address ends in ?origin=trial
 * ```
 */
export function writeFilters(
  view: Window,
  filters: Filters,
  indexPath: string,
): void {
  // Another page is on screen, or the address is already that of the page Back or Forward goes to: the press was made
  // on a page that is gone, and the filters belong in no other page's address
  if (pagePath(view) !== indexPath || view.location.pathname !== indexPath) {
    return
  }
  // Astro's router keeps its own state in the history entry, so the entry's state stays as it is
  view.history.replaceState(
    view.history.state,
    '',
    `${view.location.pathname}${searchOfFilters(filters)}${view.location.hash}`,
  )
  view.dispatchEvent(new Event(FILTERS_CHANGE_EVENT))
}
