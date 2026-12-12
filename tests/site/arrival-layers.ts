import type { Page } from '@playwright/test'

import { runInPage } from './run-in-page.ts'
import { isClippedToNothing } from './specimen-fit.ts'

/**
 * The read of what a specimen's open layers cover on arrival (`DESIGN.md`, "Specimens: feedback, motion and states", the
 * rule "A layer that a press opens starts closed"). It runs in the browser's page and returns one line for each word, control
 * or figure of the page that an open menu, dialog, list or tip lies over: {@link readCoveredByLayers}.
 *
 * A read is a set of small function declarations that use nothing outside themselves but one another: {@link fromPage}
 * sends the source of every one of them to the page and calls the read there.
 */

/**
 * Tells whether an element takes room and is drawn: a layer or a thing under one that a reader could see. An element
 * clipped to nothing is not: Base UI's focus guard beside an open popup, which WebKit on a Mac makes a button of 1 by 1 px
 * for VoiceOver, and which nobody sees or presses (#906).
 *
 * @param element - An element of the page.
 * @returns Whether it has a box and nothing hides it.
 */
function isShown(element: Element): boolean {
  const box = element.getBoundingClientRect()
  return (
    box.width > 0 &&
    box.height > 0 &&
    element.checkVisibility({ visibilityProperty: true }) &&
    !isClippedToNothing(element)
  )
}

/**
 * Tells whether an element, or a box above it, is placed over the page: fixed to the window or positioned absolutely, as a
 * popup of Base UI is by its positioner. A list that stands in the page's own flow is no layer.
 *
 * @param element - An element of the page.
 * @returns Whether it floats over what is under it.
 */
function isFloating(element: Element): boolean {
  // Up the boxes to the page's body
  for (
    let node: Element | null = element;
    node !== null && node !== document.body;
    node = node.parentElement
  ) {
    const { position } = getComputedStyle(node)
    // A box that is placed out of the flow
    if (position === 'fixed' || position === 'absolute') {
      return true
    }
  }
  return false
}

/**
 * Lists the layers that are open on the page: a menu, a dialog, a list or a tip that is drawn and floats over the page, and
 * what a control that says it is expanded controls. A layer in a picture (`aria-hidden`, the key's samples) is no layer, and
 * a layer that says it covers by design (`data-covers-by-design` on the layer or a box that holds it) is left out: the entry
 * is that layer, and its open list lies over what it acts on.
 *
 * @returns The open layers, outermost first.
 */
function openLayers(): Element[] {
  const selector =
    '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"], [role="tooltip"], dialog[open], [popover]:popover-open'
  const found = new Set(document.body.querySelectorAll(selector))
  // What a control that says it is expanded controls is a layer too
  for (const control of document.body.querySelectorAll(
    '[aria-expanded="true"][aria-controls]',
  )) {
    const target = document.getElementById(
      control.getAttribute('aria-controls') ?? '',
    )
    // A panel that the control names and that is drawn
    if (target !== null) {
      found.add(target)
    }
  }
  return Array.from(found).filter(
    (layer) =>
      isShown(layer) &&
      isFloating(layer) &&
      layer.closest('[aria-hidden="true"], [data-covers-by-design]') === null,
  )
}

/**
 * Tells whether an element is something a reader reads or looks at: it has words of its own, or it is a control, a
 * drawing or a picture.
 *
 * @param element - An element of the page.
 * @returns Whether covering it hides part of the page's own content.
 */
function isContent(element: Element): boolean {
  const hasWords = Array.from(element.childNodes).some(
    (node) =>
      node.nodeType === Node.TEXT_NODE &&
      (node.textContent ?? '').trim() !== '',
  )
  return (
    hasWords ||
    element.matches(
      'button, a[href], input, select, textarea, [role="button"], svg, canvas, img',
    )
  )
}

/**
 * Names an element for a line to read: its tag and its first words.
 *
 * @param element - An element of the page.
 * @returns For example `button "Close draft"`.
 */
function wordsOf(element: Element): string {
  const own =
    element.getAttribute('aria-label') ??
    (element.textContent ?? '').trim().replaceAll(/\s+/gu, ' ').slice(0, 28)
  return `${element.localName} "${own}"`
}

/**
 * Lists what a layer lies over: the content whose middle shows the layer (or what is in it) and that is no part of the
 * layer and holds no layer.
 *
 * @param layer - An open layer.
 * @returns The covered content, by its words.
 */
function coveredByLayer(layer: Element): string[] {
  return Array.from(document.body.querySelectorAll('*'))
    .filter(
      (element) =>
        !layer.contains(element) &&
        !element.contains(layer) &&
        isShown(element) &&
        isContent(element),
    )
    .filter((element) => {
      const box = element.getBoundingClientRect()
      const top = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      // An element whose middle shows the layer, or what is in it, is covered by it
      return top !== null && layer.contains(top)
    })
    .map(wordsOf)
}

/**
 * Finds what the open layers of a specimen cover on arrival: the words, controls and figures of the page that a menu, a
 * dialog, a list or a tip lies over before the reader has pressed anything (the visual scan of production, findings
 * `v1-scan-P01-2`, `v1-scan-S01-11`, `v1-scan-S02-3` and `v1-scan-S04-1`). A layer that is the entry itself says so in its
 * markup, `data-covers-by-design="<why>"`, and lies over what it acts on.
 *
 * @returns One line for each open layer that covers something, none for a page that arrives with nothing open over its
 * own content.
 *
 * @example
 * ```ts
 * await fromPage(page, readCoveredByLayers) // => ['div[role=dialog] covers 5: button "Sync notes", button "Close draft", …']
 * ```
 */
export function readCoveredByLayers(): string[] {
  return openLayers()
    .map((layer) => ({ layer, covered: coveredByLayer(layer) }))
    .filter(({ covered }) => covered.length > 0)
    .map(
      ({ layer, covered }) =>
        `${layer.localName}[${layer.getAttribute('role') ?? 'tip'}] covers ${String(covered.length)}: ${covered.slice(0, 4).join(', ')}`,
    )
}

/** Every function that the read needs in the page: {@link fromPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  isClippedToNothing,
  isShown,
  isFloating,
  openLayers,
  isContent,
  wordsOf,
  coveredByLayer,
  readCoveredByLayers,
]

/**
 * Runs {@link readCoveredByLayers} in a page: the source of every function of this file goes to the page, and the read is
 * called there.
 *
 * Called by `tests/site/specimen-arrival.spec.ts` for every specimen page.
 *
 * @param page - The browser's page, with a specimen that has just arrived.
 * @returns What the read returns in the page: one line for each layer that covers something.
 *
 * @example
 * ```ts
 * await fromPage(page) // => []
 * ```
 */
export async function fromPage(page: Page): Promise<string[]> {
  return runInPage<string[]>(page, PAGE_FUNCTIONS, 'readCoveredByLayers')
}
