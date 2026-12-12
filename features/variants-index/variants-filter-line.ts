import { headLineOf } from '../../lib/head-line.ts'

import type { Facet, FacetOptions } from './variants-filters.ts'

/**
 * Marks `<html>` with the filters the Variants index's address asks for (`?origin=`, `?platform=`, `?area=`; "null"
 * for one it does not name), now and again after every client-side navigation of Astro's router, which replaces the
 * attributes of `<html>` with the next page's. The page's style ({@link prePaintFilterStyles}) hides the tiles that the
 * marks rule out, so that a filtered address paints its own list from the first frame: before, the page painted every
 * tile and the island hid most of them once it had started. A value the page does not offer has no rule, so a
 * mistyped link shows every tile, as the island does.
 *
 * Once the island has started it hides the tiles itself and takes the marks away ({@link unmarkFiltersFromAddress}).
 * Where scripts are off the line never runs, and the page lists every variant.
 *
 * Its own source is the inline line in every page's head ({@link VARIANTS_FILTER_LINE}), so it holds no branch and no
 * comment, and reads nothing from outside its body: the attributes and the parameters are written out, and
 * {@link FILTER_MARKS} names the same, which unit tests keep in step. On any other page the marks say "null", which no
 * rule reads.
 *
 * @param page - The page's document.
 *
 * @example
 * ```ts
 * markFiltersFromAddress(document) // on /variants?platform=desktop, <html data-variants-platform="desktop">
 * ```
 */
export function markFiltersFromAddress(page: Document): void {
  const mark = (): void => {
    const asked = new URLSearchParams(page.location.search)
    const root = page.documentElement
    root.setAttribute('data-variants-origin', String(asked.get('origin')))
    root.setAttribute('data-variants-platform', String(asked.get('platform')))
    root.setAttribute('data-variants-area', String(asked.get('area')))
  }
  mark()
  page.addEventListener('astro:after-swap', mark)
}

/** The attribute on `<html>` that {@link markFiltersFromAddress} writes for each facet, in the facets' order. */
export const FILTER_MARKS = {
  origin: 'data-variants-origin',
  platform: 'data-variants-platform',
  area: 'data-variants-area',
} as const satisfies Readonly<Record<Facet, string>>

/**
 * The mark the filter island puts on its own root once it renders the filters of the page's address
 * (`VariantFilters.tsx`): until then its controls are the server's HTML, which says "All" with every variant's count.
 */
export const FILTERS_LIVE_MARK = 'data-filters-live'

/**
 * Writes the style that hides, before the island has taken the tiles over, the tiles that the marks on `<html>` rule
 * out: one rule for each value a facet offers, which hides every tile whose own value of that facet is another
 * (`data-origin`, `data-platform`, `data-area` on each tile, `VariantsIndex.astro`). With each, a rule hides the
 * island's controls, their room kept, until the island renders the address's filters ({@link FILTERS_LIVE_MARK}): the
 * server's controls say "All" with every count, which the tiles under them would not show (#730: "All 635" over 45 tiles
 * for 13 seconds on a slow line). A mark with a value the page does not offer, or "null", meets no rule.
 *
 * `VariantsIndex.astro` puts it in the page, before the tiles, while the page builds.
 *
 * @param options - The values each facet offers.
 * @returns The rules, one to a line.
 *
 * @example
 * ```ts
 * prePaintFilterStyles({ origin: [{ value: 'trial', label: 'Trial' }], platform: [], area: [] })
 * // => ":root[data-variants-origin='trial'] [data-variants-page] [data-variant-tile]:not([data-origin='trial']) { display: none; }
 * // :root[data-variants-origin='trial'] [data-variants-page] [data-variants-filters]:not([data-filters-live]) :is(.variants-facets, .variants-status) { visibility: hidden; }"
 * ```
 */
export function prePaintFilterStyles(options: FacetOptions): string {
  const facets: readonly Facet[] = ['origin', 'platform', 'area']
  return facets
    .flatMap((facet) =>
      options[facet].flatMap(({ value }) => {
        const marked = `:root[${FILTER_MARKS[facet]}='${value}'] [data-variants-page]`
        return [
          `${marked} [data-variant-tile]:not([data-${facet}='${value}']) { display: none; }`,
          `${marked} [data-variants-filters]:not([${FILTERS_LIVE_MARK}]) :is(.variants-facets, .variants-status) { visibility: hidden; }`,
        ]
      }),
    )
    .join('\n')
}

/**
 * Writes the filters of the page's address into the marks on `<html>` again, as the head line wrote them when the page
 * opened ({@link markFiltersFromAddress}), so that the page's style hides the tiles a press rules out, those the parser
 * has still to read as well (#730: a filter pressed while the list was arriving showed on the tiles only once the whole
 * list had come). A facet the address does not name is marked "null", which no rule reads.
 *
 * The filter island calls it after each render while the parser is still in the list; once the list is whole the island
 * hides the tiles itself and takes the marks away ({@link unmarkFiltersFromAddress}).
 *
 * @param page - The page's document.
 *
 * @example
 * ```ts
 * markFiltersFromSearch(document) // after a press of "Trial", <html data-variants-origin="trial">
 * ```
 */
export function markFiltersFromSearch(page: Document): void {
  const asked = new URLSearchParams(page.location.search)
  // Each facet's mark says what the address asks for it, or "null"
  for (const [facet, attribute] of Object.entries(FILTER_MARKS)) {
    page.documentElement.setAttribute(attribute, String(asked.get(facet)))
  }
}

/**
 * Takes the marks of {@link markFiltersFromAddress} away from `<html>`: the filter island hides the tiles itself from
 * its first render, and marks left behind would keep a tile hidden after the reader chose "All".
 *
 * The filter island calls it each time it shows the tiles it keeps.
 *
 * @param page - The page's document.
 *
 * @example
 * ```ts
 * unmarkFiltersFromAddress(document) // <html> no longer carries data-variants-origin, -platform or -area
 * ```
 */
export function unmarkFiltersFromAddress(page: Document): void {
  Object.values(FILTER_MARKS).forEach((attribute) => {
    page.documentElement.removeAttribute(attribute)
  })
}

/**
 * The inline line every page carries in its head, before the first paint: {@link markFiltersFromAddress} applied to the
 * page's document, each statement on a line of its own ({@link headLineOf}). The integration in blume.config.ts hands
 * it to Astro as a `head-inline` script.
 */
export const VARIANTS_FILTER_LINE = headLineOf(
  markFiltersFromAddress.toString(),
)

/**
 * The attribute that carries, on each control of the Variants filters, the query of the address its filter asks for:
 * on each chip and on each option of the list of areas (`VariantFilters.tsx`).
 */
const FILTER_SEARCH_MARK = 'data-filter-search'

/**
 * Reads the query of the address that a press on a filter asks for: a click on a chip (or on its words), or a pick from
 * the list of areas. A click anywhere else, and a pick that names no address, ask for nothing.
 *
 * {@link keepPressesUntilTheIslandComes} calls it for each press on the server's controls.
 *
 * @param event - The `click` or `change` the controls heard.
 * @returns The query, with its `?`, or an empty string for "All"; `null` when the event chose no filter.
 *
 * @example
 * ```ts
 * searchOfPress(clickOnTrial) // => '?origin=trial'
 * searchOfPress(pickOfLayout) // => '?area=layout'
 * searchOfPress(clickOnTheCount) // => null
 * ```
 */
export function searchOfPress(event: Event): string | null {
  const { target } = event
  // A pick from the list of areas asks for the address of the option it chose
  if (event.type === 'change' && target instanceof HTMLSelectElement) {
    return target.selectedOptions[0]?.getAttribute(FILTER_SEARCH_MARK) ?? null
  }
  // A press on a chip, its words included, asks for the chip's address
  if (event.type === 'click' && target instanceof Element) {
    return (
      target
        .closest(`button[${FILTER_SEARCH_MARK}]`)
        ?.getAttribute(FILTER_SEARCH_MARK) ?? null
    )
  }
  return null
}

/**
 * Keeps a press on the Variants filters that comes before their island has: the server draws the chips and the list of
 * areas seconds before the island's script has come on a slow line, and a press then did nothing (#882: a tap on Trial
 * at 2.3s left "All" pressed and the whole list, and the island came at 5.8s with nothing of the tap). The press writes
 * its filter's query into the address, as the island would, and the address's filters into the marks on `<html>`
 * ({@link markFiltersFromSearch}), so that the page's style shows at once only the tiles the filter keeps, and hides
 * the server's controls, their room kept, until the island renders the address's filters
 * ({@link prePaintFilterStyles}). The island then comes with the address's filters chosen. Once it renders them
 * ({@link FILTERS_LIVE_MARK}) its own handlers answer, and this leaves every press to them. As the island's own write
 * of the filters does, it writes nothing once the address is another page's: Back puts the next page's address in the
 * bar before the router swaps that page in (#892).
 *
 * The inline line right after the island's markup ({@link EARLY_PRESS_LINE}) calls it, as the parser reaches it.
 *
 * @param page - The page's document.
 *
 * @example
 * ```ts
 * keepPressesUntilTheIslandComes(document) // a press on Trial before the island: /variants?origin=trial, trials alone
 * ```
 */
export function keepPressesUntilTheIslandComes(page: Document): void {
  const controls = page.querySelector('[data-variants-filters]')
  const view = page.defaultView
  // A page with no controls (nothing published), or a document with no window, has no press to keep
  if (controls === null || view === null) {
    return
  }
  // The address of the page whose controls these are: the line runs as the parser reaches them
  const indexPath = view.location.pathname
  const keep = (event: Event): void => {
    const search = searchOfPress(event)
    // The island answers its own presses, a press on no filter asks for nothing, and a press made once Back or Forward
    // has put another page's address in the bar, before the router swaps that page in, belongs in no other address
    if (
      controls.hasAttribute(FILTERS_LIVE_MARK) ||
      search === null ||
      view.location.pathname !== indexPath
    ) {
      return
    }
    // Astro's router keeps its own state in the history entry, so the entry's state stays as it is
    view.history.replaceState(
      view.history.state,
      '',
      `${view.location.pathname}${search}${view.location.hash}`,
    )
    markFiltersFromSearch(page)
  }
  controls.addEventListener('click', keep)
  controls.addEventListener('change', keep)
}

/** The constants the inline line declares, since the functions it carries read them. */
const LINE_CONSTANTS = {
  FILTER_MARKS,
  FILTERS_LIVE_MARK,
  FILTER_SEARCH_MARK,
}

/**
 * The inline script right after the filters' island in `VariantsIndex.astro`: {@link keepPressesUntilTheIslandComes}
 * with the functions and constants it reads, applied to the page as the parser reaches it, so that the server's
 * controls keep a press from the moment they are drawn. A module script runs only once the page is parsed, and on a
 * slow line it comes as late as the island does. The functions it carries read nothing from another module, since a
 * module loader writes an imported name otherwise than its own.
 */
export const EARLY_PRESS_LINE = [
  '(() => {',
  ...Object.entries(LINE_CONSTANTS).map(
    ([name, value]) => `const ${name} = ${JSON.stringify(value)}`,
  ),
  ...[markFiltersFromSearch, searchOfPress, keepPressesUntilTheIslandComes].map(
    String,
  ),
  'keepPressesUntilTheIslandComes(document)',
  '})()',
].join('\n')
