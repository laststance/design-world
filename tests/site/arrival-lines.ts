import type { Page } from '@playwright/test'

import { runInPage } from './run-in-page.ts'

/**
 * The read of what a specimen's live lines say on arrival (`DESIGN.md`, "Specimens", the rule "A page arrives at rest,
 * and `?state=open` is what a reader's actions make"). A specimen that arrives as if the reader had already acted (a
 * name typed over, presses played, a count logged) says so in its live lines: the save bar's line said "You have unsaved
 * changes." on arrival while the key under it said "Change the name above to raise the live bar".
 *
 * It runs in the browser's page and returns what {@link readArrival} says; {@link arrivalFaultOf} compares the arrival
 * with the page at rest. A read is a set of small function declarations that use nothing outside themselves but one
 * another: {@link arrivalFromPage} sends the source of every one of them to the page and calls the read there.
 */

/** What a page says when it has just arrived. */
export interface Arrival {
  /** The words of each live line (`role="status"`, `role="alert"`, `output`, `aria-live`) that does not say it is by design, in the page's order. */
  readonly lines: string[]
  /** How many menus, dialogs, lists and tips stand open and shown, which a state that is the layer itself brings. */
  readonly layers: number
}

/**
 * Lists the live lines of the page that say what the page's state is, in order.
 *
 * @returns The live lines that are not marked `data-open-by-design` (on the line or a box above it).
 */
function liveLines(): Element[] {
  const selector =
    '[role="status"], [role="alert"], output, [aria-live]:not([aria-live="off"])'
  return Array.from(document.body.querySelectorAll(selector)).filter(
    (line) =>
      line.closest('[data-open-by-design], [aria-hidden="true"]') === null,
  )
}

/**
 * Counts the layers that stand open and are shown: a menu, a dialog, a list or a tip, and a box that a control says it
 * has expanded.
 *
 * @returns The number of open layers.
 */
function openLayerCount(): number {
  const selector =
    '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="tooltip"], dialog[open], [popover]:popover-open, [aria-expanded="true"][aria-controls]'
  return Array.from(document.body.querySelectorAll(selector)).filter(
    (layer) =>
      layer.checkVisibility({ visibilityProperty: true }) &&
      layer.closest('[aria-hidden="true"]') === null,
  ).length
}

/**
 * Reads what the page says on arrival: the words of its live lines and how many layers stand open.
 *
 * @returns The arrival.
 *
 * @example
 * ```ts
 * await arrivalFromPage(page) // => { lines: ['You have unsaved changes.'], layers: 0 }
 * ```
 */
export function readArrival(): Arrival {
  return {
    lines: liveLines()
      .map((line) => (line.textContent ?? '').replace(/\s+/gu, ' ').trim())
      .filter((words) => words !== ''),
    layers: openLayerCount(),
  }
}

/** Every function that the read needs in the page: {@link arrivalFromPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  liveLines,
  openLayerCount,
  readArrival,
]

/**
 * Runs {@link readArrival} in a page: the source of every function of this file goes to the page, and the read is
 * called there.
 *
 * Called by `tests/site/specimen-arrival.spec.ts` for the page's own address and for its `?state=closed` address.
 *
 * @param page - The browser's page, with a specimen that has just arrived.
 * @returns What the page says.
 *
 * @example
 * ```ts
 * await arrivalFromPage(page) // => { lines: [], layers: 0 }
 * ```
 */
export async function arrivalFromPage(page: Page): Promise<Arrival> {
  return runInPage<Arrival>(page, PAGE_FUNCTIONS, 'readArrival')
}

/**
 * Compares a specimen's arrival with the same specimen at rest (`?state=closed`).
 *
 * The lines of the two are the same, or the arrival stands with a layer open that rest has not (the entry is that menu,
 * that dialog or that list, and it announces itself), or the line is marked as the open state's own
 * (`data-open-by-design="<why>"`, which the read leaves out of both). Any other difference is a page that arrives as if
 * the reader had acted.
 *
 * @param arrival - The page at its own address.
 * @param atRest - The page at `?state=closed`.
 * @returns The line to print for the page, or `null` when it arrives at rest.
 *
 * @example
 * ```ts
 * arrivalFaultOf({ lines: ['You have unsaved changes.'], layers: 0 }, { lines: [], layers: 0 })
 * // => 'arrives saying "You have unsaved changes." where rest says nothing'
 * ```
 */
export function arrivalFaultOf(
  arrival: Arrival,
  atRest: Arrival,
): string | null {
  // The same words: the page arrives at rest
  if (arrival.lines.join('\n') === atRest.lines.join('\n')) {
    return null
  }
  // A layer that stands open on arrival is the entry itself, and its live line is its own
  if (arrival.layers > atRest.layers) {
    return null
  }
  const say = (lines: readonly string[]): string =>
    lines.length === 0 ? 'nothing' : `"${lines.join(' / ')}"`
  return `arrives saying ${say(arrival.lines)} where rest says ${say(atRest.lines)}`
}
