/**
 * Marks `<html>` with the variant an entry page's address asks for (`?variant=<id>`, or `null` without one), now
 * and again after every client-side navigation of Astro's router, which replaces the attributes of `<html>` with the
 * next page's. The page's CSS shows the variant the mark names, so a link to a variant never shows another first.
 *
 * Its own source is the inline line in every page's head ({@link VARIANT_ADDRESS_LINE}), so it holds no branch and
 * reads nothing from outside its body: the attribute and the parameter are written out, and the stage's module
 * (`variant-address.ts`) names the same two, which a unit test keeps in step.
 *
 * @param page - The page's document.
 *
 * @example
 * ```ts
 * markVariantFromAddress(document) // on /atlas/components/drawer?variant=drawer--push, <html data-entry-variant="drawer--push">
 * ```
 */
export function markVariantFromAddress(page: Document): void {
  const mark = (): void => {
    page.documentElement.setAttribute(
      'data-entry-variant',
      String(new URLSearchParams(page.location.search).get('variant')),
    )
  }
  mark()
  page.addEventListener('astro:after-swap', mark)
}

/** A line break with the indentation around it, which the inline line drops (the compiled source ends statements with semicolons). */
const LINE_BREAK = /\s*\n\s*/gu

/**
 * The inline line every page carries in its head, before the first paint: {@link markVariantFromAddress} applied to
 * the page's document, on one line. The integration in blume.config.ts hands it to Astro as a `head-inline` script.
 */
export const VARIANT_ADDRESS_LINE =
  `(${markVariantFromAddress.toString()})(document)`.replaceAll(LINE_BREAK, ' ')
