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
 * window is not counted at all: neither is the cause of a page that slides sideways. Where two elements reach as far,
 * the later one in the page's order is named, which is the one inside. An element that takes no room (hidden, a script)
 * has its right edge at the page's left, so it reaches nowhere.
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
  let furthestElement: Element | null = null
  let furthestRight = windowWidth + 1
  // Each element of the body, a parent before its children
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element)
    const box = element.getBoundingClientRect()
    const cutAt =
      cutsHeldAt.get(element.parentElement ?? element) ??
      Number.POSITIVE_INFINITY
    const isFixed = style.position === 'fixed'
    // A box that scrolls or clips cuts what it holds at its own edge; one fixed to the window never makes the page scroll
    cutsHeldAt.set(
      element,
      Math.min(
        cutAt,
        style.overflowX === 'visible' ? Number.POSITIVE_INFINITY : box.right,
        isFixed ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      ),
    )
    const right = Math.min(
      cutAt,
      isFixed ? Number.NEGATIVE_INFINITY : box.right,
    )
    // The furthest right edge past the window so far; one that reaches as far as the last is the later one's
    if (right >= furthestRight) {
      furthestElement = element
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
