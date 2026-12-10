import { moveRowByWheel } from '../lib/sideways-wheel.ts'

import { scrollLeftToRevealPill } from './section-track.ts'

/** The search dialog's row of filter chips, as Blume marks it. */
const CHIP_ROW = '[data-blume-search-filters]'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/**
 * Reads a length that a computed style gives in px: `0` for one the browser leaves out.
 *
 * @param value - A computed length, such as `2px`.
 * @returns Its px.
 */
function pixelsOf(value: string): number {
  const pixels = Number.parseFloat(value)
  return Number.isNaN(pixels) ? 0 : pixels
}

/**
 * Scrolls the row of chips so that the chip the keyboard has reached stands whole, with its focus ring, clear of the
 * fades at the row's edges. The row's `scroll-padding-inline` is as wide as its fades, but Chromium and WebKit leave a
 * control where it is once 32px of it shows, so the Tab key left a chip under the end fade, its ring cut (the review's
 * `pr564-wd-101`).
 *
 * @param row - The row of chips.
 * @param chip - The chip that has the focus.
 */
function revealChip(row: HTMLElement, chip: Element): void {
  const rowBox = row.getBoundingClientRect()
  const innerLeft = rowBox.left + row.clientLeft
  const chipBox = chip.getBoundingClientRect()
  const chipStyle = getComputedStyle(chip)
  // The double ring reaches past the chip by its offset and its width
  const ringReach =
    pixelsOf(chipStyle.outlineOffset) + pixelsOf(chipStyle.outlineWidth)
  const nextScrollLeft = scrollLeftToRevealPill(
    {
      left: innerLeft,
      right: innerLeft + row.clientWidth,
      scrollLeft: row.scrollLeft,
      clientWidth: row.clientWidth,
      scrollWidth: row.scrollWidth,
    },
    { left: chipBox.left - ringReach, right: chipBox.right + ringReach },
    pixelsOf(getComputedStyle(row).scrollPaddingInlineStart),
  )
  // A chip that stood under a fade or past an edge: the row moves
  if (nextScrollLeft !== row.scrollLeft) {
    row.scrollLeft = nextScrollLeft
  }
}

/**
 * Makes the search dialog's row of filter chips answer the keyboard and the wheel as a row that scrolls sideways should:
 * it brings the chip the keyboard reaches whole into view, clear of the row's fades with its ring
 * (`components/search-dialog.css` draws the fades); it keeps the row itself from being a Tab stop, which Firefox makes of
 * a box that scrolls, with no name; and it lets a wheel that runs up and down move the row sideways, as the stage's tabs
 * move, since a mouse with no sideways wheel would otherwise reach the chips past the fade only with the keyboard. At the
 * row's ends the wheel is left to the dialog.
 *
 * {@link SiteHeader} runs it once per page load from its bundled script, beside the menu's toggle. The top bar, with the
 * dialog in it, comes anew with each page the router brings in, so each row is given its listeners as its page arrives,
 * and once only.
 *
 * @param browserWindow - The window whose document holds the dialog.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installChipRow(window)
 * ```
 */
export function installChipRow(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  const rowsThatHear = new WeakSet<Element>()
  const listenToRows = (): void => {
    // Each row of chips of the page: there is one, in the top bar's dialog
    for (const row of document.querySelectorAll<HTMLElement>(CHIP_ROW)) {
      // A row that already hears the reader keeps its one set of listeners
      if (rowsThatHear.has(row)) {
        continue
      }
      rowsThatHear.add(row)
      // Firefox makes a box that scrolls a Tab stop of its own, between the results and the first chip, with no name
      row.tabIndex = -1
      // Not passive: a wheel that moves the row must keep the list behind it from moving too
      row.addEventListener(
        'wheel',
        (event) => {
          moveRowByWheel(row, event)
        },
        { passive: false, signal: listeners.signal },
      )
      row.addEventListener(
        'focusin',
        (event) => {
          // A chip that the keyboard brings the focus to; the row itself is none of this, and a chip a mouse presses
          // stays under the pointer, since a row that moved between the press and the release would lose the click
          if (
            event.target instanceof Element &&
            event.target !== row &&
            event.target.matches(':focus-visible')
          ) {
            revealChip(row, event.target)
          }
        },
        { signal: listeners.signal },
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
