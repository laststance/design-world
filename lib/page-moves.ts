/** The mark on `<html>` that another page was asked for, and is neither there nor given up yet (`page-moves-line.ts`). */
const ASKED_ATTRIBUTE = 'data-page-asked'

/** The mark on `<html>` with the path of the page on screen (`page-moves-line.ts`). */
const PATH_ATTRIBUTE = 'data-page-path'

/**
 * Tells whether another page was asked for and is neither there nor given up: until then every move through history is
 * the router's, which calls the one under way off.
 *
 * The stage asks it when a move through history stays on its page, and before a switch would start a view transition
 * of its own, which would end the router's.
 *
 * @param page - The page's document, or what of it holds the marks.
 * @returns Whether another page is on its way.
 *
 * @example
 * ```ts
 * isPageAsked(document) // => true between a press on a link and the page it leads to
 * ```
 */
export function isPageAsked(page: {
  readonly documentElement: Element
}): boolean {
  return page.documentElement.hasAttribute(ASKED_ATTRIBUTE)
}

/**
 * Gives the path of the page on screen, which is not always the address's: on Back and Forward the address is the
 * other page's before that page is there.
 *
 * The stage compares the address with it before it reads or writes the address.
 *
 * @param view - The page's window.
 * @returns The path the inline line marked; the address's where no line has (a page without the site's frame).
 *
 * @example
 * ```ts
 * pagePath(window) // => '/atlas/components/drawer', also while Back to Modal is on its way
 * ```
 */
export function pagePath(view: Window): string {
  return (
    view.document.documentElement.getAttribute(PATH_ATTRIBUTE) ??
    view.location.pathname
  )
}
