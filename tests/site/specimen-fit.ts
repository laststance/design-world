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
 * measured by the function of `lib/page-overflow.ts`.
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
  /** How much of a line a box may clip before a letter is cut: the side bearing of a glyph. */
  const glyphOverhangPx = 2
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
   * Tells whether a box is drawn as a card: a background, a picture, or an edge on both its sides (a rule above or below
   * it is a divider, not a card).
   *
   * @param style - The box's computed style.
   * @returns Whether it is drawn.
   */
  const isDrawn = (style: CSSStyleDeclaration): boolean =>
    isPainted(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    ['left', 'right'].every(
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
   * @param isLine - Whether it is a line of the element's own text, which the element's own box clips too.
   * @returns The sides seen, the box that cut it, the card, and whether it is left out.
   */
  const seenOf = (
    element: Element,
    left: number,
    right: number,
    isLine: boolean,
  ): Seen => {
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
      let ancestor: Element | null = isLine ? element : element.parentElement;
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
  const isNotShown = (element: Element): boolean => {
    // Text that is hidden from the eye and kept for a screen reader: a box clipped to nothing
    for (
      let ancestor: Element | null = element;
      ancestor !== null;
      ancestor = ancestor.parentElement
    ) {
      const { clip, clipPath } = getComputedStyle(ancestor)
      // A box clipped to nothing is text kept for a screen reader
      if (clip !== 'auto' || /inset\((?:50|100)%/u.test(clipPath)) {
        return true
      }
    }
    return (
      element.closest('svg') !== null ||
      element.closest('[data-reaches-out]') !== null ||
      !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
  }
  /**
   * Tells whether what a box clips is cut on purpose: with an ellipsis, which says so, or by the frame of a picture.
   *
   * @param clipper - The box that cuts the line.
   * @returns Whether the box shows an ellipsis or is a picture.
   */
  const saysItIsCut = (clipper: Element): boolean =>
    getComputedStyle(clipper).textOverflow === 'ellipsis' ||
    // A picture (`aria-hidden`) crops what it draws at its own frame: a column view scrolled to its last column
    clipper.closest('[aria-hidden="true"]') !== null

  // Each line of text of the body: a text node's line boxes
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  // Each text node of the body, line by line
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    // A text with no words, or in a script, a style or a hidden box, has no line to read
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
      // A box of no width holds no line
      if (line.width === 0) {
        continue
      }
      const seen = seenOf(holder, line.left, line.right, true)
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
        lineCut > glyphOverhangPx &&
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
    // A hidden control has no box to read
    if (isNotShown(control)) {
      continue
    }
    const box = control.getBoundingClientRect()
    // A control that takes no room reaches nowhere
    if (box.width === 0) {
      continue
    }
    const seen = seenOf(control, box.left, box.right, false)
    const visibleWidth = seen.right - seen.left
    // A control that nothing of is seen (hidden by a box, or off in a scroller) is no control to press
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
      // A picture crops its own controls at its frame
      if (saysItIsCut(seen.cutBy)) {
        continue
      }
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

/**
 * Finds the cells of a grid that are taller than their words: a drawn box that is a grid item and that holds more than
 * 80px of empty room because the row stretched it to its taller neighbour (the visual review of #128, finding Y7: 15
 * cells on 13 specimens, up to 260px of empty room under the text). A card is as tall as its words, so a grid that holds
 * cards of different heights starts them at the top (`align-items: start`).
 *
 * A card inside a picture (`aria-hidden` or `role="img"`) is a drawn shape and is left out. It runs in the browser's page and uses nothing outside itself: the spec of the fit hands it to `page.evaluate`. To
 * know how tall a card would be on its own, it sets `align-self: start` on the card for the moment of a measure and puts
 * it back.
 *
 * @returns One line for each stretched card, none for a page whose cards are as tall as their words.
 *
 * @example
 * ```ts
 * await page.evaluate(readStretchedCells) // => ['section.cell in div.grid is 259px taller than its words: a neighbour stretches it']
 * ```
 */
export function readStretchedCells(): string[] {
  const emptyRoomLimitPx = 80
  const faults: string[] = []
  // Each element that is the item of a grid and is drawn as a card of its own
  for (const cell of document.body.querySelectorAll('*')) {
    const parent = cell.parentElement
    const style = getComputedStyle(cell)
    // A box that is no grid item, is placed, or is part of a picture is no card of a row
    if (
      parent === null ||
      !getComputedStyle(parent).display.includes('grid') ||
      style.position === 'absolute' ||
      style.position === 'fixed' ||
      cell.closest('svg') !== null ||
      // A picture draws its columns and panes as it means them
      cell.closest('[aria-hidden="true"], [role="img"]') !== null ||
      cell.closest('[data-reaches-out]') !== null
    ) {
      continue
    }
    const isDrawn =
      (style.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
        style.backgroundColor !== 'transparent') ||
      (parseFloat(style.borderLeftWidth) > 0 &&
        parseFloat(style.borderRightWidth) > 0)
    const stretchedHeight = cell.getBoundingClientRect().height
    // A box that is not drawn shows no empty room, and a hidden one has no height
    if (!isDrawn || stretchedHeight === 0) {
      continue
    }
    // The card's own height: the same card started at the top of its row
    const before = cell instanceof HTMLElement ? cell.style.alignSelf : ''
    // Start the card at the top of its row for the measure
    if (cell instanceof HTMLElement) {
      cell.style.alignSelf = 'start'
    }
    const ownHeight = cell.getBoundingClientRect().height
    // Put the card back as it was
    if (cell instanceof HTMLElement) {
      cell.style.alignSelf = before
    }
    const emptyRoom = stretchedHeight - ownHeight
    // A card that a neighbour stretches by more than a few lines
    if (emptyRoom > emptyRoomLimitPx) {
      /**
       * Names an element for a line to read: its tag and its first classes.
       *
       * @param element - The element.
       * @returns For example `div.grid`.
       */
      const nameOf = (element: Element): string =>
        [element.localName, ...Array.from(element.classList).slice(0, 3)].join(
          '.',
        )
      faults.push(
        `${nameOf(cell)} in ${nameOf(parent)} is ${String(Math.round(emptyRoom))}px taller than its words: a neighbour stretches it`,
      )
    }
  }
  return faults
}

/**
 * Finds the lines of a page that break where a reader needs them whole: between a number and its unit ("7" at the end of
 * a line and "px" at the start of the next), and inside a short piece of code (a CSS name, a value, an identifier such as
 * `requestPictureInPicture()`) that would fit a line on its own (the visual review of #128, finding Y8: 20 splits on 10
 * specimens, 29 on 11). A number takes its unit with a no-break space, and a short code does not wrap
 * (`white-space: nowrap`).
 *
 * It runs in the browser's page and uses nothing outside itself: the spec of the fit hands it to `page.evaluate`.
 *
 * @returns One line for each break, none for a page whose figures and names stay whole.
 *
 * @example
 * ```ts
 * await page.evaluate(readBrokenFigures) // => ['"7 px" breaks across two lines', '"outline-variant" breaks across two lines']
 * ```
 */
export function readBrokenFigures(): string[] {
  const faults: string[] = []
  /** A number, white space (a space or a line break of the source) and a unit that a reader takes as one figure. */
  const figure =
    /\d(?:[.,]\d+)?\s+(?:px|em|rem|ms|s|deg|percent|pt|fr|vh|vw|to 1)(?![\w-])/gu
  /** The longest piece of code that is kept whole, in characters: longer ones are sentences and wrap where they must. */
  const longestWholeCode = 48
  /**
   * Tells whether the boxes of a range stand on more than one line.
   *
   * @param range - A range of text.
   * @returns Whether two of its boxes lie more than a third of a line apart.
   */
  const isOnManyLines = (range: Range): boolean => {
    const boxes = [...range.getClientRects()].filter((box) => box.width > 0)
    const tops = boxes.map((box) => box.top)
    const lineHeight = Math.min(...boxes.map((box) => box.height))
    return (
      tops.length > 1 && Math.max(...tops) - Math.min(...tops) > lineHeight / 3
    )
  }
  /**
   * Tells whether nothing of an element is drawn.
   *
   * @param element - The element.
   * @returns Whether it is hidden or part of a picture.
   */
  const isNotShown = (element: Element): boolean =>
    element.closest('svg') !== null ||
    !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  // Each text node of the body
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    const text = node.textContent ?? ''
    // A text in a script, a style or a hidden box is no figure to read
    if (
      holder === null ||
      ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(holder.tagName) ||
      isNotShown(holder)
    ) {
      continue
    }
    // Each number and its unit in the text
    for (const match of text.matchAll(figure)) {
      const range = document.createRange()
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      // A number cut from its unit
      if (isOnManyLines(range)) {
        faults.push(`"${match[0]}" breaks across two lines`)
      }
    }
  }
  // Each short piece of code that is set in a line of text
  for (const code of document.body.querySelectorAll('code')) {
    const text = (code.textContent ?? '').trim()
    // Only a short piece of code in a line of text is kept whole
    if (
      text.length === 0 ||
      text.length > longestWholeCode ||
      code.closest('pre') !== null ||
      getComputedStyle(code).display !== 'inline' ||
      isNotShown(code)
    ) {
      continue
    }
    const range = document.createRange()
    range.selectNodeContents(code)
    // A short piece of code that stands on two lines although it would fit one
    if (isOnManyLines(range)) {
      const before = code.style.whiteSpace
      code.style.whiteSpace = 'nowrap'
      const wholeWidth = code.getBoundingClientRect().width
      code.style.whiteSpace = before
      const block = code.closest('p, li, dd, td, th, figcaption, div, section')
      const room =
        block === null
          ? 0
          : block.clientWidth -
            parseFloat(getComputedStyle(block).paddingLeft) -
            parseFloat(getComputedStyle(block).paddingRight)
      // It would fit a line on its own, so the break is the page's fault
      if (wholeWidth <= room) {
        faults.push(`"${text}" breaks across two lines though it fits one`)
      }
    }
  }
  return faults
}
