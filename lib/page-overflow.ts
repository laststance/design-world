/** What a page measured of how far it reaches past its window. */
interface PageOverflow {
  /** How many px wider than its window the page is (`scrollWidth` less `clientWidth` of `<html>`); 0 when it fits. */
  readonly overflowPx: number
  /**
   * The element that reaches furthest past the window's right edge, as a line to read: its tag, its first classes, its
   * first words and where its right edge is. `null` when nothing reaches past it (or only what a box clips).
   */
  readonly furthest: string | null
}

/**
 * Measures how far the page it runs in reaches past its window, and names what reaches furthest.
 *
 * It is a function that runs in the browser's page, and so it uses nothing outside itself: the end-to-end specs
 * (`tests/site/phone-overflow.spec.ts`) and the production QA (`scripts/qa-production.ts`) hand it to `page.evaluate`.
 * A page is a phone's when its window is 390 px wide with a touch screen (`isMobile`, `hasTouch`), where a link that is
 * made a 44 px target (`display: inline-flex`) shows what a desktop window of the same width hides.
 *
 * An element inside a box that scrolls or clips is counted by the box's edge, not its own, and one that is fixed to the
 * window is not counted at all: neither is the cause of a page that slides sideways. The element named is a box that
 * starts inside the window and ends past it (a link, a tab: what a reader sees cut off) and, of those, the one that
 * reaches furthest; without such a box, the one that lies furthest past the window. Where two reach as far, the later
 * one in the page's order is named: a child before its parent, and of two blocks that a stretched track holds at the
 * same width the last, so the line names the place to look and the cause is one of the elements around it. An element
 * that takes no room (hidden, a script) has its right edge at the page's left, so it reaches nowhere.
 *
 * @returns The page's overflow and its furthest element.
 *
 * @example
 * ```ts
 * await page.evaluate(readPageOverflow) // => { overflowPx: 169, furthest: 'a.entry-source-title "ornament(visibility:…" right=559' }
 * await page.evaluate(readPageOverflow) // => { overflowPx: 0, furthest: null }
 * ```
 */
export function readPageOverflow(): PageOverflow {
  const root = document.documentElement
  const windowWidth = root.clientWidth
  /** For each element, the right edge at which the boxes around it cut what it holds; the body is not in it: it holds all. */
  const cutsHeldAt = new Map<Element, number>()
  /** What one edge weighs against another: more than any page is wide, so a box across the window's edge outranks any beyond it. */
  const crossingWeight = 1_000_000
  let furthestElement: Element | null = null
  let furthestRank = 0
  let furthestRight = 0
  // Each element of the body, a parent before its children
  for (const element of document.body.querySelectorAll('*')) {
    const box = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    const cutAt =
      cutsHeldAt.get(element.parentElement ?? element) ??
      Number.POSITIVE_INFINITY
    // A box fixed to the window (a drawer that waits off screen) never makes the page scroll, nor does what it holds
    if (style.position === 'fixed') {
      cutsHeldAt.set(element, Number.NEGATIVE_INFINITY)
      continue
    }
    // A box that scrolls or clips cuts what it holds at its own edge
    const clips = style.overflowX !== 'visible'
    cutsHeldAt.set(element, clips ? Math.min(cutAt, box.right) : cutAt)
    const right = Math.min(cutAt, box.right)
    // A box that starts inside the window counts a crossing: the first thing a reader sees cut off
    const rank = right + Number(box.left < windowWidth) * crossingWeight
    // Only what reaches past the window ranks; of two that rank alike the later one in the page's order, the one inside
    if (right > windowWidth && rank >= furthestRank) {
      furthestElement = element
      furthestRank = rank
      furthestRight = right
    }
  }
  const classes = [...(furthestElement?.classList ?? [])].slice(0, 3).join('.')
  const words = (furthestElement?.textContent ?? '')
    .trim()
    .replace(/\s+/gu, ' ')
    .slice(0, 40)
  return {
    overflowPx: Math.max(0, root.scrollWidth - windowWidth),
    furthest:
      furthestElement === null
        ? null
        : `${furthestElement.localName}${classes === '' ? '' : `.${classes}`} "${words}" right=${String(Math.round(furthestRight))}`,
  }
}
