import type { Page } from '@playwright/test'

import { runInPage } from './run-in-page.ts'
import { isClippedToNothing } from './specimen-fit.ts'

/**
 * The read of how a specimen page opens (`DESIGN.md`, "Specimens: feedback, motion and states", the rules "A specimen page
 * opens at its title" and "A specimen's introduction stops at 38rem"). It runs in the browser's page and returns what the
 * first screen holds of the heading and of the introduction: {@link readOpening}.
 *
 * A read is a set of small function declarations that use nothing outside themselves but one another: {@link fromPage}
 * sends the source of every one of them to the page and calls the read there.
 */

/**
 * The elements that the document's rule of 38rem reaches: the paragraph that a specimen marks `data-specimen-intro` (the
 * shells that lay out a picker page and a popup page, and each specimen that writes a header of its own) and the lead of
 * a static specimen's title. It is the selector of `:where(...)` in `specimens/SpecimenDocument.astro`, and
 * `specimens/specimen-document.test.ts` holds that rule to it. The read measures these elements and no other paragraph
 * that follows a heading, since a heading of a drawn sample (a shop's hero, an article's byline) has no introduction.
 */
export const INTRODUCTION_SELECTOR =
  '[data-specimen-intro], .static-specimen .sp > h1 + .lead'

/** What the first screen shows of the page's opening: where a static specimen's sample starts and how wide its introduction runs. */
export interface Opening {
  /**
   * The distance from the top of the page to the first box of a static specimen, in px, as the page lies before any scroll;
   * `null` for a page that is no static specimen (a fake application fills the window from its top).
   */
  readonly sampleTopPx: number | null
  /** The widest line of the specimen's own introduction (the elements of {@link INTRODUCTION_SELECTOR}), in px; 0 when the page has none. */
  readonly introLinePx: number
  /**
   * The widest line of the paragraph directly after the page's first heading when it is no introduction of the
   * specimen's (it carries no `data-specimen-intro`), in px; 0 when the page has none or it is the introduction. A
   * wide one is a specimen's introduction that lacks the mark, and the rule of 38rem does not reach it.
   */
  readonly unmarkedLinePx: number
}

/**
 * Tells whether an element is drawn: it has a box and nothing hides it.
 *
 * @param element - An element of the page.
 * @returns Whether a reader could see it.
 */
function isShown(element: Element): boolean {
  return (
    element.getBoundingClientRect().width > 0 &&
    element.checkVisibility({ visibilityProperty: true })
  )
}

/**
 * Finds the paragraph that stands directly after the page's first heading when no mark makes it the specimen's
 * introduction: the sentence of a drawn sample's heading, or the introduction of a specimen that lacks the mark.
 *
 * @param heading - The page's first heading.
 * @returns The paragraph, `null` for a page whose first heading is followed by none, or by a marked introduction.
 */
function unmarkedParagraphAfter(heading: Element): Element | null {
  const next = heading.nextElementSibling
  return next !== null &&
    next.localName === 'p' &&
    isShown(next) &&
    !next.matches(INTRODUCTION_SELECTOR)
    ? next
    : null
}

/**
 * Extends `lines` with the horizontal span of each visible character in one text node.
 *
 * @param node - A text node inside a measured paragraph.
 * @param lines - Line buckets keyed by vertical row.
 */
function addTextNodeLines(
  node: Node,
  lines: Map<number, { left: number; right: number }>,
): void {
  const range = document.createRange()
  const text = node.textContent ?? ''
  // Each letter's box joins the line that its top stands on
  for (let index = 0; index < text.length; index += 1) {
    range.setStart(node, index)
    range.setEnd(node, index + 1)
    const box = range.getBoundingClientRect()
    // A letter with no box, a space at the end of a line, joins no line
    if (box.width > 0) {
      const key = Math.round(box.top / 6)
      const line = lines.get(key)
      lines.set(key, {
        left: Math.min(line?.left ?? box.left, box.left),
        right: Math.max(line?.right ?? box.right, box.right),
      })
    }
  }
}

/**
 * Measures the widest line of a paragraph from the boxes of its letters, so that a block wider than its words (a paragraph
 * that stands in a wide column) is judged by the line it holds.
 *
 * @param paragraph - A paragraph of the page.
 * @returns The widest line's width in px.
 */
function widestLineOf(paragraph: Element): number {
  const lines = new Map<number, { left: number; right: number }>()
  const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT)
  // Each text node of the paragraph, letter by letter
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    // Skip text clipped to nothing (sr-only): Firefox measures unclipped nowrap rects for it
    if (
      node.parentElement === null ||
      !isClippedToNothing(node.parentElement)
    ) {
      addTextNodeLines(node, lines)
    }
  }
  return Math.round(
    Math.max(
      0,
      ...Array.from(lines.values(), (line) => line.right - line.left),
    ),
  )
}

/**
 * Reads how a specimen page opens: where a static specimen's first box stands from the top of the page, how wide the
 * widest line of the specimen's own introduction runs (the elements the document's rule of 38rem reaches), and how wide
 * the sentence under the first heading runs when it is not one of them.
 *
 * @returns The opening of the page.
 *
 * @example
 * ```ts
 * await fromPage(page) // => { sampleTopPx: 24, introLinePx: 570, unmarkedLinePx: 0 }
 * ```
 */
export function readOpening(): Opening {
  const sample = document.querySelector('.static-specimen')?.firstElementChild
  const heading = Array.from(
    document.body.querySelectorAll('h1, h2, h3, [role="heading"]'),
  ).find(isShown)
  const unmarked =
    heading === undefined ? null : unmarkedParagraphAfter(heading)
  return {
    sampleTopPx:
      sample === undefined || sample === null
        ? null
        : Math.round(sample.getBoundingClientRect().top + window.scrollY),
    // Each introduction of the specimen that is on screen, the widest line of them all
    introLinePx: Math.max(
      0,
      ...Array.from(document.querySelectorAll(INTRODUCTION_SELECTOR))
        .filter(isShown)
        .map(widestLineOf),
    ),
    unmarkedLinePx: unmarked === null ? 0 : widestLineOf(unmarked),
  }
}

/** Every function that the read needs in the page: {@link fromPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  isClippedToNothing,
  isShown,
  unmarkedParagraphAfter,
  addTextNodeLines,
  widestLineOf,
  readOpening,
]

/**
 * Runs {@link readOpening} in a page: the source of every function of this file goes to the page, and the read is called
 * there.
 *
 * Called by `tests/site/specimen-opening.spec.ts` for every specimen page.
 *
 * @param page - The browser's page, with a specimen on it.
 * @returns The opening of the page.
 *
 * @example
 * ```ts
 * await fromPage(page) // => { sampleTopPx: 24, introLinePx: 570, unmarkedLinePx: 0 }
 * ```
 */
export async function fromPage(page: Page): Promise<Opening> {
  return runInPage<Opening>(
    page,
    PAGE_FUNCTIONS,
    'readOpening',
    `const INTRODUCTION_SELECTOR = ${JSON.stringify(INTRODUCTION_SELECTOR)}`,
  )
}
