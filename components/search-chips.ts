import { moveRowByWheel } from '../lib/sideways-wheel.ts'

/** The search dialog's row of filter chips, as Blume marks it. */
const CHIP_ROW = '[data-blume-search-filters]'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/**
 * Lets a wheel that runs up and down move the search dialog's row of filter chips sideways, as the stage's tabs move:
 * the chips are one row that scrolls sideways under a mouse as under a finger (`components/search-dialog.css`, #537),
 * and a mouse with no sideways wheel would otherwise reach the chips past the row's fade only with the keyboard. At the
 * row's ends the wheel is left to the dialog.
 *
 * {@link SiteHeader} runs it once per page load from its bundled script, beside the menu's toggle. The top bar, with the
 * dialog in it, comes anew with each page the router brings in, so each row is given its listener as its page arrives,
 * and once only.
 *
 * @param browserWindow - The window whose document holds the dialog.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installChipRowWheel(window)
 * ```
 */
export function installChipRowWheel(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  const rowsThatHear = new WeakSet<Element>()
  const listenToRows = (): void => {
    // Each row of chips of the page: there is one, in the top bar's dialog
    for (const row of document.querySelectorAll<HTMLElement>(CHIP_ROW)) {
      // A row that already hears the wheel keeps its one listener
      if (rowsThatHear.has(row)) {
        continue
      }
      rowsThatHear.add(row)
      // Not passive: a wheel that moves the row must keep the list behind it from moving too
      row.addEventListener(
        'wheel',
        (event) => {
          moveRowByWheel(row, event)
        },
        { passive: false, signal: listeners.signal },
      )
    }
  }
  document.addEventListener(PAGE_LOAD_EVENT, listenToRows, {
    signal: listeners.signal,
  })
  listenToRows()
  return (): void => {
    listeners.abort()
  }
}
