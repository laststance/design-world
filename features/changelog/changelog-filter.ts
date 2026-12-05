import { plural } from './changelog-view.ts'

/** What the reader asked the list to show: one area or all of them, and the words a name must hold. */
interface ChangelogFilter {
  /** The area's id, or an empty text for every area. */
  readonly area: string
  /** The words a name must hold, any letter case; empty for no words. */
  readonly query: string
}

/** The page's list and filter, which the selectors below are looked for inside. */
const ROOT = '[data-changelog]'

/** The button of an area in the filter: its attribute holds the area's id, empty for "All areas". */
const AREA_BUTTON = '[data-changelog-area]'

/** The field in which the reader types the words of a name. */
const QUERY_FIELD = '[data-changelog-query]'

/** The button that puts the filter back to showing everything. */
const CLEAR_BUTTON = '[data-changelog-clear]'

/** The place that says how much is shown. */
const STATUS = '[data-changelog-status]'

/** The words that say no version matches. */
const NONE = '[data-changelog-none]'

/** The controls of the filter, which stay hidden until this script is there to answer them. */
const FILTERS = '[data-changelog-filters]'

/** A row of the list: one version. */
const VERSION = '[data-changelog-version]'

/** A name a version added: its attributes hold its area's id and its lowercase words. */
const NAME = '[data-changelog-name]'

/** The names of one area inside a version. */
const AREA_GROUP = '[data-changelog-area-group]'

/** The mark on a version's names that the filter opened, so that clearing the filter closes only those. */
const OPENED_BY_FILTER = 'data-opened-by-filter'

/**
 * Says whether a name is one the filter shows: it is in the area asked for, or no area is, and it holds the words
 * typed, or none are.
 *
 * {@link applyFilter} asks it for each name of the page; tests ask it with plain values.
 *
 * @param name - The name's area id and its words in lowercase.
 * @param filter - What the reader asked for.
 * @returns Whether the name stays.
 *
 * @example
 * ```ts
 * matchesFilter({ area: 'components', text: 'drawer' }, { area: '', query: 'dra' }) // => true
 * matchesFilter({ area: 'components', text: 'drawer' }, { area: 'layout', query: '' }) // => false
 * ```
 */
export function matchesFilter(
  name: { readonly area: string; readonly text: string },
  filter: ChangelogFilter,
): boolean {
  const isInArea = filter.area === '' || name.area === filter.area
  const words = filter.query.trim().toLowerCase()
  return isInArea && name.text.includes(words)
}

/**
 * Reads the filter off the page: the area whose button is pressed, and what is typed in the field.
 *
 * @param root - The page's list and filter.
 * @returns What the reader asked for; everything while the controls are not there.
 */
function readFilter(root: Element): ChangelogFilter {
  const pressed = root.querySelector(`${AREA_BUTTON}[aria-pressed="true"]`)
  const field = root.querySelector<HTMLInputElement>(QUERY_FIELD)
  return {
    area: pressed?.getAttribute('data-changelog-area') ?? '',
    query: field?.value ?? '',
  }
}

/**
 * Shows the names of one version that match the filter, hides the others and each area left with none.
 *
 * @param version - A row of the list.
 * @param filter - What the reader asked for.
 * @returns How many names of the version are shown.
 */
function showMatchingNames(
  version: HTMLElement,
  filter: ChangelogFilter,
): number {
  const names = [...version.querySelectorAll<HTMLElement>(NAME)]
  // Each name is shown or hidden by the filter
  for (const name of names) {
    name.hidden = !matchesFilter(
      { area: name.dataset.area ?? '', text: name.dataset.name ?? '' },
      filter,
    )
  }
  // An area with no name shown is hidden with them
  for (const group of version.querySelectorAll<HTMLElement>(AREA_GROUP)) {
    group.hidden = group.querySelector(`${NAME}:not([hidden])`) === null
  }
  return names.filter((name) => !name.hidden).length
}

/**
 * Opens the names of a version that the filter shows, and closes again what the filter opened once it is cleared: a
 * version the reader opened or closed by hand is left as it is.
 *
 * @param version - A row of the list.
 * @param isFiltering - Whether any filter is on.
 */
function syncNames(version: HTMLElement, isFiltering: boolean): void {
  const details = version.querySelector('details')
  // A version with no names has nothing to open
  if (details === null) {
    return
  }
  // A filter opens the names of a version it shows, and marks that it did; clearing it closes only those
  if (isFiltering && !version.hidden && !details.open) {
    details.open = true
    details.setAttribute(OPENED_BY_FILTER, '')
  } else if (!isFiltering && details.hasAttribute(OPENED_BY_FILTER)) {
    details.open = false
    details.removeAttribute(OPENED_BY_FILTER)
  }
}

/**
 * Says how much is shown, in the page's status, and shows the words for no match and the "Clear filters" button while
 * they apply.
 *
 * @param root - The page's list and filter.
 * @param isFiltering - Whether any filter is on.
 * @param counts - How many names and versions are shown.
 */
function tellWhatIsShown(
  root: Element,
  isFiltering: boolean,
  counts: { readonly names: number; readonly versions: number },
): void {
  const status = root.querySelector(STATUS)
  // The status says how much is shown while a filter is on, and nothing otherwise
  if (status !== null) {
    status.textContent = isFiltering
      ? `Showing ${plural(counts.names, 'name', 'names')} in ${plural(counts.versions, 'version', 'versions')}.`
      : ''
  }
  const none = root.querySelector<HTMLElement>(NONE)
  // The words for no match show only when a filter leaves no version
  if (none !== null) {
    none.hidden = !(isFiltering && counts.versions === 0)
  }
  const clear = root.querySelector<HTMLElement>(CLEAR_BUTTON)
  // "Clear filters" shows only while a filter is on
  if (clear !== null) {
    clear.hidden = !isFiltering
  }
}

/**
 * Shows each name that matches and each version that has one, hides the rest, opens the names of the versions left
 * while a filter is on, and says in words how much is shown.
 *
 * Called whenever the reader presses an area, types, or clears the filter; the page itself is a whole list, so that a
 * reader without scripts sees every version.
 *
 * @param root - The page's list and filter.
 */
function applyFilter(root: Element): void {
  const filter = readFilter(root)
  const isFiltering = filter.area !== '' || filter.query.trim() !== ''
  let shownVersions = 0
  let shownNames = 0
  // Each version stays or goes by the names it has left
  for (const version of root.querySelectorAll<HTMLElement>(VERSION)) {
    const namesShown = showMatchingNames(version, filter)
    version.hidden = isFiltering && namesShown === 0
    syncNames(version, isFiltering)
    shownVersions += version.hidden ? 0 : 1
    shownNames += isFiltering ? namesShown : 0
  }
  tellWhatIsShown(root, isFiltering, {
    names: shownNames,
    versions: shownVersions,
  })
}

/**
 * Puts the filter back to showing everything: the "All areas" button pressed and the field empty.
 *
 * @param root - The page's list and filter.
 */
function clearFilter(root: Element): void {
  // Only "All areas" is pressed once the filter is cleared
  for (const button of root.querySelectorAll(AREA_BUTTON)) {
    button.setAttribute(
      'aria-pressed',
      String(button.getAttribute('data-changelog-area') === ''),
    )
  }
  const field = root.querySelector<HTMLInputElement>(QUERY_FIELD)
  // The field is emptied with the filter
  if (field !== null) {
    field.value = ''
  }
}

/**
 * Finds where an event happened in the page's list and filter.
 *
 * @param event - A click or an input of the document.
 * @returns The element it happened on and the page's list and filter around it; `undefined` for an event outside
 * them, which is none of this filter's.
 */
function placeOf(
  event: Event,
): { readonly target: Element; readonly root: Element } | undefined {
  const target = event.target instanceof Element ? event.target : undefined
  const root = target?.closest(ROOT)
  return target === undefined || root === null || root === undefined
    ? undefined
    : { target, root }
}

/**
 * Makes the changelog page's filter work: a press on an area shows the versions that added a name to it, what is typed
 * in the field shows the names that hold those words, and "Clear filters" shows everything again.
 *
 * The filter's controls stand hidden in the page until this runs, so a reader whose script did not come sees the whole
 * list and no control that does nothing. `Changelog.astro` runs it once per page load from its bundled script; the
 * listeners are on the document, so the client router's page swaps keep them, and the controls of a page that arrives
 * by a swap are shown on the router's `astro:page-load`.
 *
 * @param browserWindow - The window whose document holds the page.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installChangelogFilter(window)
 * ```
 */
export function installChangelogFilter(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  const { signal } = listeners

  const showControls = (): void => {
    // Each filter on the page shows its controls
    for (const controls of document.querySelectorAll<HTMLElement>(FILTERS)) {
      controls.hidden = false
    }
  }
  showControls()
  document.addEventListener('astro:page-load', showControls, { signal })

  document.addEventListener(
    'click',
    (event) => {
      const place = placeOf(event)
      // Only a press inside the page's list and filter is this filter's
      if (place === undefined) {
        return
      }
      const area = place.target.closest(AREA_BUTTON)
      // A press on an area presses that area's button alone; a press on "Clear filters" clears
      if (area !== null) {
        // The area pressed is the one pressed button of the filter
        for (const button of place.root.querySelectorAll(AREA_BUTTON)) {
          button.setAttribute('aria-pressed', String(button === area))
        }
        applyFilter(place.root)
      } else if (place.target.closest(CLEAR_BUTTON) !== null) {
        clearFilter(place.root)
        applyFilter(place.root)
      }
    },
    { signal },
  )

  document.addEventListener(
    'input',
    (event) => {
      const place = placeOf(event)
      // Only the field of the page's filter is this filter's
      if (place?.target.matches(QUERY_FIELD)) {
        applyFilter(place.root)
      }
    },
    { signal },
  )

  return (): void => {
    listeners.abort()
  }
}
