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
 * Writes the style that hides, before the island has started, the tiles that the marks on `<html>` rule out: one rule
 * for each value a facet offers, which hides every tile whose own value of that facet is another
 * (`data-origin`, `data-platform`, `data-area` on each tile, `VariantsIndex.astro`). A mark with a value the page does
 * not offer, or "null", meets no rule.
 *
 * `VariantsIndex.astro` puts it in the page, before the tiles, while the page builds.
 *
 * @param options - The values each facet offers.
 * @returns The rules, one to a line.
 *
 * @example
 * ```ts
 * prePaintFilterStyles({ origin: [{ value: 'trial', label: 'Trial' }], platform: [], area: [] })
 * // => ":root[data-variants-origin='trial'] [data-variants-page] [data-variant-tile]:not([data-origin='trial']) { display: none; }"
 * ```
 */
export function prePaintFilterStyles(options: FacetOptions): string {
  const facets: readonly Facet[] = ['origin', 'platform', 'area']
  return facets
    .flatMap((facet) =>
      options[facet].map(
        ({ value }) =>
          `:root[${FILTER_MARKS[facet]}='${value}'] [data-variants-page] [data-variant-tile]:not([data-${facet}='${value}']) { display: none; }`,
      ),
    )
    .join('\n')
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
