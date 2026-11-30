/**
 * Marks `<html>` with the variant an entry page's address asks for (`?variant=<id>`, or `null` without one), now
 * and again after every client-side navigation of Astro's router, which replaces the attributes of `<html>` with the
 * next page's. The page's CSS shows the variant the mark names, so a link to a variant never shows another first.
 *
 * It also hands every move through history to the stage before Astro's router hears of it, as an event on the
 * document that carries the move. Listeners of the window's `popstate` run in the order they were added (in Chromium
 * whatever their phase), and only a line in the head is there before the router; what to do with a move is the
 * stage's to say (`variant-address.ts`).
 *
 * Its own source is the inline line in every page's head ({@link VARIANT_ADDRESS_LINE}), so it holds no branch and
 * reads nothing from outside its body: the attribute, the parameter and the event are written out, and the stage's
 * module (`variant-address.ts`) names the same three, which unit tests keep in step.
 *
 * @param page - The page's document.
 * @param view - The page's window.
 *
 * @example
 * ```ts
 * markVariantFromAddress(document, window) // on /atlas/components/drawer?variant=drawer--push, <html data-entry-variant="drawer--push">
 * ```
 */
export function markVariantFromAddress(page: Document, view: Window): void {
  const mark = (): void => {
    page.documentElement.setAttribute(
      'data-entry-variant',
      String(new URLSearchParams(page.location.search).get('variant')),
    )
  }
  mark()
  page.addEventListener('astro:after-swap', mark)
  view.addEventListener('popstate', (move) => {
    page.dispatchEvent(
      new CustomEvent('design-world:history-move', { detail: move }),
    )
  })
}

/** A line break with the indentation around it, which the inline line drops (the compiled source ends statements with semicolons). */
const LINE_BREAK = /\s*\n\s*/gu

/**
 * The inline line every page carries in its head, before the first paint: {@link markVariantFromAddress} applied to
 * the page's document and window, on one line. The integration in blume.config.ts hands it to Astro as a `head-inline` script.
 */
export const VARIANT_ADDRESS_LINE =
  `(${markVariantFromAddress.toString()})(document, window)`.replaceAll(
    LINE_BREAK,
    ' ',
  )
