/**
 * Finds where a specimen's words and controls do not fit its cards, at the window the page is in: a line of text that is
 * cut by a box that clips it, or that lies past the left or the right edge of the card that holds it, and a control in
 * the flow of the page that leaves its card. It is the fault of a specimen in the stage's window on a phone, which is
 * 342px wide (the visual review of #128, finding Y2): a grid track that grew to the width of a figure inside it, a line
 * that cannot break, a diagram laid out for a laptop's width, its labels standing outside the card.
 *
 * The card of a line or a control is the nearest box round it that is drawn (a background or a border) and at least 160px
 * wide, the window where there is none. What a reader reads and presses is measured, and a
 * drawing is not: an empty box that hangs from a corner (a badge, a fill, a blob) is no line to read.
 *
 * What it leaves out, each for the reason that no reader sees a fault there:
 * - a line that is wholly hidden by a box that clips it, or by `opacity: 0` or `visibility: hidden` (a closed drawer, a
 *   slide that is not shown);
 * - a line that a box cuts with an ellipsis (`text-overflow: ellipsis`), which says so;
 * - what lies inside a box that scrolls (`overflow: auto` or `scroll`) or is fixed to the window: its own place;
 * - an element of a picture (`svg`);
 * - an element that says it reaches out by design (`data-reaches-out="<why>"`, on it or on an ancestor): a specimen
 *   whose subject is a box that leaves its container (a tooltip beside its anchor, a carousel's next slide, a marquee)
 *   names the reason in its own markup, so that no list of exceptions is kept in a test.
 *
 * It is a function that runs in the browser's page, and so it uses nothing outside itself: the spec of the fit
 * (`tests/site/specimen-fit.spec.ts`) hands it to `page.evaluate` at each window width, and the page's own overflow is
 * measured by `readPageOverflow` of `lib/page-overflow.ts`.
 *
 * @returns One line for each fault, none for a specimen that fits.
 *
 * @example
 * ```ts
 * await page.evaluate(readFitFaults) // => ['"ascender" lies 25px past section.cell.wide']
 * ```
 */
export function readFitFaults(): string[] {
  const cardMinWidthPx = 160
  const tolerancePx = 1
  const windowWidthPx = document.documentElement.clientWidth
  const faults: string[] = []
  /**
   * Names an element for a line to read: its tag and its first classes.
   *
   * @param element - The element.
   * @returns For example `section.cell.wide`.
   */
  const nameOf = (element: Element): string =>
    `${element.localName}${[...element.classList]
      .slice(0, 3)
      .map((name) => `.${name}`)
      .join('')}`
  /**
   * Tells whether a computed colour is not wholly clear.
   *
   * @param colour - A computed colour, `rgba(0, 0, 0, 0)` for none.
   * @returns Whether it paints anything.
   */
  const isPainted = (colour: string): boolean =>
    colour !== 'transparent' &&
    !/^rgba\([^)]*,\s*0\)$/u.test(colour) &&
    !/\/\s*0(?:\.0+)?\s*\)$/u.test(colour)
  /**
   * Tells whether a box is drawn: a background, a picture or a border that a reader sees as its edge.
   *
   * @param style - The box's computed style.
   * @returns Whether it is drawn.
   */
  const isDrawn = (style: CSSStyleDeclaration): boolean =>
    isPainted(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    ['top', 'right', 'bottom', 'left'].some(
      (side) =>
        parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
        !['none', 'hidden'].includes(
          style.getPropertyValue(`border-${side}-style`),
        ),
    )
  /** What a reader sees of one line or one box: its sides after every box that clips it, and the box that cut it. */
  interface Seen {
    readonly left: number
    readonly right: number
    readonly cutBy: Element | null
    /** The card that holds it: the edges of the nearest drawn box that is wide enough, or the window's. */
    readonly cardLeft: number
    readonly cardRight: number
    readonly cardName: string
    /** Whether the element lies where no measure applies: in a scroller, a fixed box or a hidden one. */
    readonly isLeftOut: boolean
  }
  /**
   * Reads what a reader sees of a line or a box that the element holds, and the card round it.
   *
   * @param element - The element that holds the line or is the box.
   * @param left - The left edge of the line or the box.
   * @param right - The right edge of the line or the box.
   * @returns The sides seen, the box that cut it, the card, and whether it is left out.
   */
  const seenOf = (element: Element, left: number, right: number): Seen => {
    let seenLeft = left
    let seenRight = right
    let cutBy: Element | null = null
    let cardLeft = 0
    let cardRight = windowWidthPx
    let cardName = 'the window'
    let hasCard = false
    // An absolutely placed element is clipped by its containing block and what is above it, not by the boxes between
    const own = getComputedStyle(element)
    const unclippedUntil =
      own.position === 'absolute' && element instanceof HTMLElement
        ? element.offsetParent
        : null
    let isBeforeContainingBlock = unclippedUntil !== null
    let isLeftOut = false
    // Up the chain of parents: clipping boxes cut what is seen, and the first wide drawn box is the card
    for (
      let ancestor = element.parentElement;
      ancestor !== null && ancestor !== document.documentElement;
      ancestor = ancestor.parentElement
    ) {
      const above = getComputedStyle(ancestor)
      // What lies in a fixed box or a scroller has a place of its own
      if (
        above.position === 'fixed' ||
        above.overflowX === 'auto' ||
        above.overflowX === 'scroll'
      ) {
        isLeftOut = true
        break
      }
      const edge = ancestor.getBoundingClientRect()
      // The containing block of an absolute element is the first box that clips it
      if (ancestor === unclippedUntil) {
        isBeforeContainingBlock = false
      }
      // A box that clips cuts what it holds at its own edge
      if (above.overflowX !== 'visible' && !isBeforeContainingBlock) {
        const clippedLeft = Math.max(seenLeft, edge.left)
        const clippedRight = Math.min(seenRight, edge.right)
        // Only the first cut of a line is the one to name
        if (
          cutBy === null &&
          (clippedLeft > seenLeft + tolerancePx ||
            clippedRight < seenRight - tolerancePx)
        ) {
          cutBy = ancestor
        }
        seenLeft = clippedLeft
        seenRight = clippedRight
      }
      // The first drawn box that is wide enough is the card
      if (
        !hasCard &&
        ancestor !== document.body &&
        edge.width >= cardMinWidthPx &&
        isDrawn(above)
      ) {
        cardLeft = edge.left
        cardRight = edge.right
        cardName = nameOf(ancestor)
        hasCard = true
      }
    }
    return {
      left: seenLeft,
      right: seenRight,
      cutBy,
      cardLeft,
      cardRight,
      cardName,
      isLeftOut,
    }
  }
  /**
   * Tells whether nothing of an element is drawn: a box with no box, a hidden one, one at `opacity: 0`, or a part of a
   * picture or of a thing that reaches out by its own account.
   *
   * @param element - The element.
   * @returns Whether it is left out of the measure.
   */
  const isNotShown = (element: Element): boolean =>
    element.closest('svg') !== null ||
    element.closest('[data-reaches-out]') !== null ||
    !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  /**
   * Tells whether the line that a box clips is cut with an ellipsis, which says so.
   *
   * @param clipper - The box that cuts the line.
   * @returns Whether the box shows an ellipsis.
   */
  const saysItIsCut = (clipper: Element): boolean =>
    getComputedStyle(clipper).textOverflow === 'ellipsis'

  // Each line of text of the body: a text node's line boxes
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (
    let node = walker.nextNode();
    node !== null;
    node = walker.nextNode()
  ) {
    const holder = node.parentElement
    if (
      holder === null ||
      (node.textContent ?? '').trim() === '' ||
      ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(holder.tagName) ||
      isNotShown(holder)
    ) {
      continue
    }
    const range = document.createRange()
    range.selectNodeContents(node)
    // A text of several lines has a box for each
    for (const line of range.getClientRects()) {
      if (line.width === 0) {
        continue
      }
      const seen = seenOf(holder, line.left, line.right)
      const visibleWidth = seen.right - seen.left
      // A line that nothing of is seen (hidden by a box, or off in a scroller) is no line to read
      if (seen.isLeftOut || visibleWidth <= tolerancePx) {
        continue
      }
      const words = (node.textContent ?? '').trim().slice(0, 32)
      const lineCut = line.width - visibleWidth
      const past = Math.max(
        seen.right - seen.cardRight,
        seen.cardLeft - seen.left,
      )
      // A line that a box cuts, with no ellipsis to say so
      if (
        seen.cutBy !== null &&
        lineCut > tolerancePx &&
        !saysItIsCut(seen.cutBy)
      ) {
        faults.push(
          `"${words}" is cut by ${nameOf(seen.cutBy)}: ${String(Math.round(lineCut))}px of it is hidden`,
        )
      } else if (past > tolerancePx) {
        faults.push(
          `"${words}" lies ${String(Math.round(past))}px past ${seen.cardName}`,
        )
      }
    }
  }

  // Each control in the flow of the page: it stands in its card, and no box cuts it
  for (const control of document.body.querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary',
  )) {
    const style = getComputedStyle(control)
    // A control that is placed (absolute, fixed, sticky) is placed on purpose, and a hidden one is none
    if (
      style.position !== 'static' &&
      style.position !== 'relative' &&
      style.position !== 'inherit'
    ) {
      continue
    }
    if (isNotShown(control)) {
      continue
    }
    const box = control.getBoundingClientRect()
    if (box.width === 0) {
      continue
    }
    const seen = seenOf(control, box.left, box.right)
    const visibleWidth = seen.right - seen.left
    if (seen.isLeftOut || visibleWidth <= tolerancePx) {
      continue
    }
    const past = Math.max(
      seen.right - seen.cardRight,
      seen.cardLeft - seen.left,
    )
    const cut = box.width - visibleWidth
    // A control that a box cuts, or that lies past its card
    if (seen.cutBy !== null && cut > tolerancePx) {
      faults.push(
        `${nameOf(control)} is cut by ${nameOf(seen.cutBy)}: ${String(Math.round(cut))}px of it is hidden`,
      )
    } else if (past > tolerancePx) {
      faults.push(
        `${nameOf(control)} lies ${String(Math.round(past))}px past ${seen.cardName}`,
      )
    }
  }
  return faults
}
