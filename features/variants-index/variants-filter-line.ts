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
