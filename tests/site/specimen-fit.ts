/**
 * How far a box or a line of text of a specimen reaches past its card, or how much a box that clips cuts off.
 *
 * Each entry is a line to read: what reaches, where, and by how many px.
 */
export interface FitFaults {
  /** The boxes and lines of text that lie past the edge of the card that holds them, outermost first. */
  readonly spills: string[]
  /** The boxes that cut what they hold (`overflow: hidden`) with no ellipsis and no mark that says so. */
  readonly cuts: string[]
}

/**
 * Finds where a specimen's content does not fit its card: a box or a line of text that lies past the left or the right
 * edge of the nearest box that is drawn round it (a background or a border), and a box that clips what it holds without
 * an ellipsis. A card that is narrower than its content is the commonest fault of a specimen in the stage's window on a
 * phone, 342 px wide (the visual review of #128, finding Y2): a grid track that grew to the width of a figure inside it,
 * a line that cannot break, a diagram laid out at the width of a laptop.
 *
 * It is a function that runs in the browser's page, and so it uses nothing outside itself: the spec of the fit
 * (`tests/site/specimen-fit.spec.ts`) hands it to `page.evaluate` at each window width. It reads the page as it stands,
 * so a state a specimen is held in is read as it is drawn.
 *
 * What it leaves out, each for the reason that no reader sees a fault there:
 * - an element that is fixed to the window (a bar or a drawer), whose card is the window, which the page's own overflow
 *   check reads;
 * - the inside of a region that scrolls (`overflow: auto` or `scroll`): a region that scrolls sideways is the pattern
 *   for a wide thing (`DESIGN.md`, "Specimens"), and the region itself is measured as any box is;
 * - the inside of a picture: an element of an `svg` is read as the one box its `svg` is;
 * - an element that says it reaches out by design (`data-reaches-out="<why>"`, on it or on an ancestor): a specimen whose
 *   subject is a box that reaches past its container (a breakout, a tooltip, an overflow) names the reason in its own
 *   markup, so that no list of exceptions is kept in a test.
 *
 * A box that a clipping box between it and its card cuts is counted by the clipping box's edge: what a reader sees.
 * The card itself clips nothing in this reading, so a card that cuts its content shows as a spill, not as a clean fit.
 *
 * @returns The spills and the cuts, none for a specimen whose content fits.
 *
 * @example
 * ```ts
 * await page.evaluate(readFitFaults) // => { spills: ['h2.state "Where the ascender line stands" is 25px past section.cell.wide'], cuts: [] }
 * ```
 */
export function readFitFaults(): FitFaults {
  /** What counts as no overshoot: a fraction of a pixel is the browser's own rounding. */
  const tolerancePx = 0.75
  /** The words of a box, for a line to read. */
  const nameOf = (element: Element): string =>
    `${element.localName}${[...element.classList]
      .slice(0, 3)
      .map((name) => `.${name}`)
      .join('')}`
  /** The first words of an element, for a line to read. */
  const wordsOf = (element: Element): string =>
    (element.textContent ?? '').trim().replace(/\s+/gu, ' ').slice(0, 32)
  /** Whether a computed colour is not wholly clear. */
  const isDrawn = (colour: string): boolean =>
    colour !== 'transparent' &&
    !/^rgba\([^)]*,\s*0\)$/u.test(colour) &&
    !/\/\s*0(?:\.0+)?\s*\)$/u.test(colour)
  /** Whether a box is drawn round its content: a background or a border that a reader sees as the edge of a card. */
  const isCard = (style: CSSStyleDeclaration): boolean =>
    isDrawn(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    (['Top', 'Right', 'Bottom', 'Left'] as const).some(
      (side) =>
        parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) >
          0 &&
        !['none', 'hidden'].includes(
          style.getPropertyValue(`border-${side.toLowerCase()}-style`),
        ),
    )
  /** The width of the window, which holds a box that has no card round it. */
  const windowWidthPx = document.documentElement.clientWidth
  const spills: string[] = []
  const cuts: string[] = []
  /** The elements that are a spill already, so that what they hold is not told again. */
  const spilling = new Set<Element>()
  // Each element of the body, a parent before its children
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element)
    // A box with no box, an element of a picture and a box fixed to the window have no card to be past
    if (
      style.display === 'none' ||
      style.display === 'contents' ||
      (element.closest('svg') !== null && element.localName !== 'svg') ||
      element.closest('[data-reaches-out]') !== null
    ) {
      continue
    }
    const box = element.getBoundingClientRect()
    // A box that takes no room, such as a script, a style or a field kept hidden, reaches nowhere
    if (box.width === 0 && box.height === 0) {
      continue
    }
    // Up the chain of parents to the card: the clipping boxes between cut what is seen, a scroller holds its own
    let cardLeft = 0
    let cardRight = windowWidthPx
    let cardName = 'the window'
    let seenLeft = box.left
    let seenRight = box.right
    let skip = false
    for (
      let ancestor = element.parentElement;
      ancestor !== null && ancestor !== document.documentElement;
      ancestor = ancestor.parentElement
    ) {
      const above = getComputedStyle(ancestor)
      // What lies inside a fixed box or a scroller is that box's own
      if (
        above.position === 'fixed' ||
        above.overflowX === 'auto' ||
        above.overflowX === 'scroll'
      ) {
        skip = true
        break
      }
      // The first drawn box is the card
      if (isCard(above) && ancestor !== document.body) {
        const edge = ancestor.getBoundingClientRect()
        cardLeft = edge.left
        cardRight = edge.right
        cardName = nameOf(ancestor)
        break
      }
      // A box that clips between the element and its card cuts what a reader sees at its own edge
      if (above.overflowX !== 'visible') {
        const edge = ancestor.getBoundingClientRect()
        seenLeft = Math.max(seenLeft, edge.left)
        seenRight = Math.min(seenRight, edge.right)
      }
    }
    if (skip || style.position === 'fixed') {
      continue
    }
    const pastRight = seenRight - cardRight
    const pastLeft = cardLeft - seenLeft
    const parent = element.parentElement
    // A box past its card is told once, by the outermost one: what it holds goes with it
    if (
      Math.max(pastRight, pastLeft) > tolerancePx &&
      !(parent !== null && spilling.has(parent))
    ) {
      spilling.add(element)
      spills.push(
        `${nameOf(element)} "${wordsOf(element)}" is ${String(Math.round(Math.max(pastRight, pastLeft)))}px past ${cardName}`,
      )
    } else if (parent !== null && spilling.has(parent)) {
      spilling.add(element)
    }
    // A box that clips what it holds, with no ellipsis to say so, cuts words or a picture
    if (
      (style.overflowX === 'hidden' || style.overflowX === 'clip') &&
      element.scrollWidth - element.clientWidth > 1 &&
      style.textOverflow !== 'ellipsis' &&
      !(style.webkitLineClamp !== 'none' && style.webkitLineClamp !== '')
    ) {
      cuts.push(
        `${nameOf(element)} "${wordsOf(element)}" cuts ${String(element.scrollWidth - element.clientWidth)}px`,
      )
    }
    // A line of text that runs past the card although its box does not (a word that cannot break)
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim() === '') {
        continue
      }
      const range = document.createRange()
      range.selectNodeContents(node)
      const line = range.getBoundingClientRect()
      const textRight = Math.min(line.right, seenRight)
      const textLeft = Math.max(line.left, seenLeft)
      // A line that lies past the card where its box lies inside it
      if (
        Math.max(textRight - cardRight, cardLeft - textLeft) > tolerancePx &&
        !spilling.has(element) &&
        line.width > 0
      ) {
        spilling.add(element)
        spills.push(
          `${nameOf(element)} "${(node.textContent ?? '').trim().slice(0, 32)}" has a line ${String(Math.round(Math.max(textRight - cardRight, cardLeft - textLeft)))}px past ${cardName}`,
        )
      }
    }
  }
  return { spills, cuts }
}
