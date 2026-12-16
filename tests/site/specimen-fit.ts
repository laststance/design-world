import type { Page } from '@playwright/test'

/**
 * The reads of how a specimen fits its window (`DESIGN.md`, "Specimens: feedback, motion and states", the rule "A
 * specimen fits its card at every width a reader gives it"). Each read runs in the browser's page and returns the lines
 * of the faults it finds: {@link readFitFaults}, {@link readStretchedCells}, {@link readBrokenFigures},
 * {@link readBrokenWords}, {@link readBrokenCodeTokens}, {@link readBrokenLabels}, {@link readLoneChoices},
 * {@link readStackedChoices}, {@link readStackPointFaults}, {@link readStackedLooks}, {@link readLoneCards} and
 * {@link readCutPlaceholders}; and {@link readBrokenHyphenatedWords}, whose lines the test sorts into faults.
 *
 * A read is a set of small function declarations that use nothing outside themselves but one another: {@link fromPage}
 * sends the source of every one of them to the page and calls the read there, so that each function is as small as a
 * function of a unit-tested module and no read is one function of three hundred lines.
 */

/**
 * The share of a line's type size that a box may clip from the top of the line and cut no letter: the room of the face's
 * ascent above its capitals and its tallest letters (Albert Sans: an ascent of about 0.95em over letters of 0.72 to
 * 0.75em). Sent to the page with the reads.
 */
const LETTER_ROOM_TOP_SHARE = 0.2

/**
 * The share of a line's type size that a box may clip from the bottom of the line and cut no letter: the room of the
 * face's descent below its descenders, which fill nearly all of it. Sent to the page with the reads.
 */
const LETTER_ROOM_BOTTOM_SHARE = 0.05

/** What a reader sees of one line or one box: its sides after every box that clips it, and the card that holds it. */
interface Seen {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  /** The first box that cut it at a side, none when nothing did. */
  readonly cutBy: Element | null
  /** The first box that cut it at its top or its bottom, none when nothing did. */
  readonly cutDownBy: Element | null
  /** The nearest drawn box that is wide enough to be a card, or the window. */
  readonly card: {
    readonly left: number
    readonly right: number
    readonly name: string
  }
  /** Whether it lies where no measure applies: in a scroller or a fixed box. */
  readonly isLeftOut: boolean
}

/**
 * Names an element for a line to read: its tag and its first classes.
 *
 * @param element - The element.
 * @returns For example `section.cell.wide`.
 *
 * @example
 * ```ts
 * nameOf(document.querySelector('section.cell.wide')) // => 'section.cell.wide'
 * ```
 */
export function nameOf(element: Element): string {
  return [element.localName, ...Array.from(element.classList).slice(0, 3)].join(
    '.',
  )
}

/**
 * Tells whether a computed colour is not wholly clear.
 *
 * @param colour - A computed colour, `rgba(0, 0, 0, 0)` for none.
 * @returns Whether it paints anything.
 *
 * @example
 * ```ts
 * isPainted('rgba(0, 0, 0, 0)') // => false
 * isPainted('rgb(20, 20, 20)') // => true
 * ```
 */
export function isPainted(colour: string): boolean {
  return (
    colour !== 'transparent' &&
    !/^rgba\([^)]*,\s*0\)$/u.test(colour) &&
    !/\/\s*0(?:\.0+)?\s*\)$/u.test(colour)
  )
}

/**
 * Tells whether a box has an edge on both its sides, which a card has and a rule above or below it does not.
 *
 * @param style - The box's computed style.
 * @returns Whether its left and its right side are drawn.
 */
function hasEdgesOnBothSides(style: CSSStyleDeclaration): boolean {
  return ['left', 'right'].every(
    (side) =>
      parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
      !['none', 'hidden'].includes(
        style.getPropertyValue(`border-${side}-style`),
      ),
  )
}

/**
 * Tells whether a box is drawn as a card: a background, a picture, or an edge on both its sides.
 *
 * @param style - The box's computed style.
 * @returns Whether it is drawn.
 */
function isDrawn(style: CSSStyleDeclaration): boolean {
  return (
    isPainted(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    hasEdgesOnBothSides(style)
  )
}

/**
 * Tells whether an element or a box above it is clipped to nothing: text kept for a screen reader.
 *
 * @param element - The element.
 * @returns Whether it or an ancestor has `clip` or a `clip-path` that cuts everything.
 *
 * @example
 * ```ts
 * isClippedToNothing(document.querySelector('.visually-hidden')) // => true
 * ```
 */
export function isClippedToNothing(element: Element): boolean {
  // Up the chain of parents
  for (
    let node: Element | null = element;
    node !== null;
    node = node.parentElement
  ) {
    const { clip, clipPath } = getComputedStyle(node)
    // A box clipped to nothing
    if (clip !== 'auto' || /inset\((?:50|100)%/u.test(clipPath)) {
      return true
    }
  }
  return false
}

/**
 * Tells whether nothing of an element is drawn: part of a picture, hidden, or at `opacity: 0`.
 *
 * @param element - The element.
 * @returns Whether a reader sees none of it.
 *
 * @example
 * ```ts
 * isHidden(document.querySelector('[hidden]')) // => true
 * ```
 */
export function isHidden(element: Element): boolean {
  return (
    element.closest('svg') !== null ||
    !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  )
}

/**
 * Tells whether an element is left out of the fit measure: text kept for a screen reader, a picture, a hidden box, or
 * a thing that says it reaches out by design (`data-reaches-out` on the element itself: a badge on a corner, a tooltip
 * drawn beyond its box; what stands inside a box that carries it is measured).
 *
 * @param element - The element.
 * @returns Whether the measure leaves it out.
 */
function isLeftOutOfFit(element: Element): boolean {
  return (
    isClippedToNothing(element) ||
    isHidden(element) ||
    element.hasAttribute('data-reaches-out')
  )
}

/**
 * Tells whether what a box clips is cut on purpose: with an ellipsis or a clamp of its lines (`line-clamp`), which say so, by the frame of a picture
 * (`aria-hidden`), which crops what it draws, or by a box that says it is a window onto more than it shows
 * (`data-reaches-out` on the box that cuts: a marquee).
 *
 * @param clipper - The box that cuts the line.
 * @returns Whether the cut is no fault.
 */
function saysItIsCut(clipper: Element): boolean {
  const style = getComputedStyle(clipper)
  return (
    style.textOverflow === 'ellipsis' ||
    style.getPropertyValue('-webkit-line-clamp') !== 'none' ||
    clipper.hasAttribute('data-reaches-out') ||
    clipper.closest('[aria-hidden="true"]') !== null
  )
}

/**
 * Lists the boxes above an element, nearest first, up to the page's root.
 *
 * @param element - The element.
 * @param includeSelf - Whether the element's own box is the first of them (a line of its own text is clipped by it).
 * @returns The ancestors.
 */
function ancestorsOf(element: Element, includeSelf: boolean): Element[] {
  const chain: Element[] = []
  // Up the chain of parents, until the root
  for (
    let node = includeSelf ? element : element.parentElement;
    node !== null && node !== document.documentElement;
    node = node.parentElement
  ) {
    chain.push(node)
  }
  return chain
}

/**
 * Tells whether what lies in a box has a place of its own: a box fixed to the window, or one that scrolls sideways.
 *
 * @param style - The box's computed style.
 * @returns Whether the measure leaves what is inside it out.
 */
function isOwnPlace(style: CSSStyleDeclaration): boolean {
  return (
    style.position === 'fixed' ||
    style.overflowX === 'auto' ||
    style.overflowX === 'scroll'
  )
}

/**
 * Finds the box that an absolutely placed element is placed in: only it and what is above it clip the element.
 *
 * @param element - The element.
 * @returns Its containing block, none for an element that is not absolutely placed.
 */
function containingBlockOf(element: Element): Element | null {
  const isAbsolute = getComputedStyle(element).position === 'absolute'
  return isAbsolute && element instanceof HTMLElement
    ? element.offsetParent
    : null
}

/**
 * Cuts what is seen of a line or a box at the edges of a box that clips it: at its sides where it clips sideways, and at
 * its top and its bottom where it clips downwards and does not scroll (what a box that scrolls downwards hides past its
 * foot is more to scroll to, which the read of the scroll areas judges: `tests/site/scroll-cues.ts`).
 *
 * @param seen - What is seen so far.
 * @param clipper - The box that clips.
 * @param style - The clipper's computed style.
 * @returns What is seen after the cut, with the first box that cut it at a side and at its top or bottom.
 */
function clippedBy(
  seen: Seen,
  clipper: Element,
  style: CSSStyleDeclaration,
): Seen {
  const edge = clipper.getBoundingClientRect()
  const clipsDownwards = ['hidden', 'clip'].includes(style.overflowY)
  // A box clips what it holds at its padding edge, inside its own border
  const across = spanCutBy(
    [seen.left, seen.right],
    [edge.left, edge.right],
    style.overflowX !== 'visible',
  )
  const down = spanCutBy(
    [seen.top, seen.bottom],
    [
      edge.top + parseFloat(style.borderTopWidth),
      edge.bottom - parseFloat(style.borderBottomWidth),
    ],
    clipsDownwards,
  )
  return {
    ...seen,
    left: across.from,
    right: across.to,
    top: down.from,
    bottom: down.to,
    cutBy: seen.cutBy ?? (across.isCut ? clipper : null),
    cutDownBy: seen.cutDownBy ?? (down.isCut ? clipper : null),
  }
}

/**
 * Cuts a span of a line or a box along one axis at the edges of a box that clips it there.
 *
 * @param span - The span's start and end so far.
 * @param edges - The clipping box's start and end on the axis.
 * @param clips - Whether the box clips along the axis.
 * @returns The span after the cut, and whether the cut took more than a pixel from either end.
 */
function spanCutBy(
  span: readonly [number, number],
  edges: readonly [number, number],
  clips: boolean,
): { readonly from: number; readonly to: number; readonly isCut: boolean } {
  const [start, end] = span
  const from = clips ? Math.max(start, edges[0]) : start
  const to = clips ? Math.min(end, edges[1]) : end
  return { from, to, isCut: from > start + 1 || to < end - 1 }
}

/**
 * Takes a box as the card of what lies in it, when it is one: drawn, 160px wide or more, and not the body.
 *
 * @param box - The box.
 * @param style - Its computed style.
 * @returns Its edges and its name, none when it is no card.
 */
function cardOf(box: Element, style: CSSStyleDeclaration): Seen['card'] | null {
  const edge = box.getBoundingClientRect()
  const isCard = box !== document.body && edge.width >= 160 && isDrawn(style)
  return isCard
    ? { left: edge.left, right: edge.right, name: nameOf(box) }
    : null
}

/**
 * Reads what a reader sees of a line or a box that an element holds, and the card round it.
 *
 * @param element - The element that holds the line or is the box.
 * @param box - The edges of the line or the box.
 * @param isLine - Whether it is a line of the element's own text, which the element's own box clips too.
 * @returns The sides seen, the box that cut it, the card, and whether it is left out.
 */
function readSeen(element: Element, box: DOMRect, isLine: boolean): Seen {
  const windowCard = {
    left: 0,
    right: document.documentElement.clientWidth,
    name: 'the window',
  }
  const containingBlock = containingBlockOf(element)
  let seen: Seen = {
    left: box.left,
    right: box.right,
    top: box.top,
    bottom: box.bottom,
    cutBy: null,
    cutDownBy: null,
    card: windowCard,
    isLeftOut: false,
  }
  let isBeforeContainingBlock = containingBlock !== null
  let hasCard = false
  // Up the chain of boxes: clipping boxes cut what is seen, and the first wide drawn box is the card
  for (const ancestor of ancestorsOf(element, isLine)) {
    const style = getComputedStyle(ancestor)
    // What lies in a fixed box or a scroller has a place of its own
    if (isOwnPlace(style)) {
      return { ...seen, isLeftOut: true }
    }
    // The containing block of an absolute element is the first box that clips it
    if (ancestor === containingBlock) {
      isBeforeContainingBlock = false
    }
    const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible'
    // A box that clips cuts what it holds at its own edge
    if (clips && !isBeforeContainingBlock) {
      seen = clippedBy(seen, ancestor, style)
    }
    const card = hasCard ? null : cardOf(ancestor, style)
    // The first card is the card
    if (card !== null) {
      seen = { ...seen, card }
      hasCard = true
    }
  }
  return seen
}

/**
 * Judges what a reader sees of a line or a control against its card.
 *
 * @param label - What to call it in the line.
 * @param box - Its edges before any box cut it.
 * @param seen - What is seen of it.
 * @param cutTolerance - How much a box may clip at a side before a letter is cut: the side bearing of a glyph.
 * @param letterRoom - How much a box may clip at the top and at the bottom of a line before a letter is cut
 * ({@link letterRoomOf}), none for a control, which is judged at its sides alone.
 * @returns The line of the fault, none when it fits.
 */
function faultOfSeen(
  label: string,
  box: DOMRect,
  seen: Seen,
  cutTolerance: number,
  letterRoom: { readonly top: number; readonly bottom: number } | null,
): string | null {
  const isUnseen =
    seen.isLeftOut || seen.right - seen.left <= 1 || seen.bottom - seen.top <= 1
  // What nothing is seen of (hidden by a box, or in a scroller) is no fault
  if (isUnseen) {
    return null
  }
  return (
    sideCutFault(label, box, seen, cutTolerance) ??
    downCutFault(label, box, seen, letterRoom) ??
    pastCardFault(label, seen)
  )
}

/**
 * Words the fault of a line or a control that a box cuts at a side, with no ellipsis to say so.
 *
 * @param label - What to call it in the line.
 * @param box - Its edges before any box cut it.
 * @param seen - What is seen of it.
 * @param cutTolerance - How much a box may clip at a side before a letter is cut: the side bearing of a glyph.
 * @returns The line of the fault, none when no box cuts it at a side.
 */
function sideCutFault(
  label: string,
  box: DOMRect,
  seen: Seen,
  cutTolerance: number,
): string | null {
  const cut = box.width - (seen.right - seen.left)
  return seen.cutBy !== null && cut > cutTolerance && !saysItIsCut(seen.cutBy)
    ? `${label} is cut by ${nameOf(seen.cutBy)}: ${String(Math.round(cut))}px of it is hidden`
    : null
}

/**
 * Words the fault of a line whose letters a box cuts at its top or its bottom, with no clamp of its lines to say so.
 *
 * @param label - What to call it in the line.
 * @param box - Its edges before any box cut it.
 * @param seen - What is seen of it.
 * @param letterRoom - How much a box may clip at the top and at the bottom before a letter is cut, none for a control.
 * @returns The line of the fault, none when no letter is cut.
 */
function downCutFault(
  label: string,
  box: DOMRect,
  seen: Seen,
  letterRoom: { readonly top: number; readonly bottom: number } | null,
): string | null {
  const cutAtTop = seen.top - box.top
  const cutAtBottom = box.bottom - seen.bottom
  const isTopCut = letterRoom !== null && cutAtTop > letterRoom.top
  const isBottomCut = letterRoom !== null && cutAtBottom > letterRoom.bottom
  const cutter = seen.cutDownBy
  // A cut that takes no letter, or that a clamp of the lines says, is no fault
  if (cutter === null || !(isTopCut || isBottomCut) || saysItIsCut(cutter)) {
    return null
  }
  const cutDown = isTopCut ? cutAtTop : cutAtBottom
  return `${label} is cut by ${nameOf(cutter)} at its ${isTopCut ? 'top' : 'bottom'}: ${String(Math.round(cutDown))}px of its ${String(Math.round(box.height))}px line is hidden`
}

/**
 * Words the fault of a line or a control that lies past the card that holds it.
 *
 * @param label - What to call it in the line.
 * @param seen - What is seen of it.
 * @returns The line of the fault, none when it lies inside its card.
 */
function pastCardFault(label: string, seen: Seen): string | null {
  const past = Math.max(
    seen.right - seen.card.right,
    seen.card.left - seen.left,
  )
  return past > 1
    ? `${label} lies ${String(Math.round(past))}px past ${seen.card.name}`
    : null
}

/**
 * Measures how much a box may clip at the top and at the bottom of a line of an element's text before it cuts a letter:
 * a line's box (the face's ascent and descent) stands above its tallest letters and a little below its lowest, so a clip
 * of that room cuts nothing a reader sees, and a clip of more cuts the tops of its capitals or the tails of its
 * descenders.
 *
 * @param holder - The element that holds the text.
 * @returns The heights in px that a clip may take from a line's top and from its bottom and cut no letter.
 */
function letterRoomOf(holder: Element): {
  readonly top: number
  readonly bottom: number
} {
  const size = parseFloat(getComputedStyle(holder).fontSize)
  return {
    top: size * LETTER_ROOM_TOP_SHARE,
    bottom: size * LETTER_ROOM_BOTTOM_SHARE,
  }
}

/**
 * Finds the faults of the lines of one text node: each line box that is cut or lies past its card.
 *
 * @param node - A text node of the body.
 * @returns One line for each fault.
 */
function faultsOfTextNode(node: Node): string[] {
  const holder = node.parentElement
  const text = node.textContent ?? ''
  const isNotText =
    holder === null ||
    text.trim() === '' ||
    ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(holder.tagName)
  // A blank text, a script or a style, and what the measure leaves out, has no line to read
  if (isNotText || isLeftOutOfFit(holder)) {
    return []
  }
  const range = document.createRange()
  range.selectNodeContents(node)
  const label = `"${text.trim().slice(0, 32)}"`
  return Array.from(range.getClientRects())
    .filter((line) => line.width > 0)
    .map((line) =>
      faultOfSeen(
        label,
        line,
        readSeen(holder, line, true),
        2,
        letterRoomOf(holder),
      ),
    )
    .filter((fault) => fault !== null)
}

/**
 * Finds the faults of the lines of text of the page.
 *
 * @returns One line for each line that is cut or lies past its card.
 */
function readLineFaults(): string[] {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const faults: string[] = []
  // Each text node of the body
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    faults.push(...faultsOfTextNode(node))
  }
  return faults
}

/**
 * Finds the fault of one control in the flow of the page: it is cut by a box, or it leaves its card.
 *
 * @param control - A control or a link.
 * @returns The line of the fault, none when it fits.
 */
function faultOfControl(control: Element): string | null {
  const box = control.getBoundingClientRect()
  const isPlaced = !['static', 'relative'].includes(
    getComputedStyle(control).position,
  )
  // A control that is placed on purpose, hidden, or with no room is no control to measure
  if (isPlaced || box.width === 0 || isLeftOutOfFit(control)) {
    return null
  }
  return faultOfSeen(
    nameOf(control),
    box,
    readSeen(control, box, false),
    1,
    null,
  )
}

/**
 * Finds the faults of the controls of the page.
 *
 * @returns One line for each control that is cut by a box or leaves its card.
 */
function readControlFaults(): string[] {
  const controls = document.body.querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary',
  )
  return Array.from(controls)
    .map(faultOfControl)
    .filter((fault) => fault !== null)
}

/**
 * Finds where a specimen's words and controls do not fit its cards, at the window the page is in: a line of text that
 * is cut by a box that clips it, or that lies past the left or the right edge of the card that holds it, and a control
 * in the flow of the page that leaves its card (the visual review of #128, finding Y2: the stage lays a phone's
 * specimen out at 342px, and ascender, z-index, bidirectional-text, columns, baseline and orphan let their labels,
 * lines and figures leave their card there).
 *
 * The card of a line or a control is the nearest box round it that is drawn (a background, or an edge on both its
 * sides) and at least 160px wide, the window where there is none. What a reader reads and presses is measured, and a
 * drawing is not: an empty box that hangs from a corner (a badge, a fill, a blob) is no line to read.
 *
 * What it leaves out, each for the reason that no reader sees a fault there: a line that is wholly hidden by a box that
 * clips it, or by `opacity: 0` or `visibility: hidden`; a line cut with an ellipsis (`text-overflow: ellipsis`) or by the
 * frame of a picture (`aria-hidden`); what lies in a box that scrolls sideways or is fixed to the window; an element of
 * a picture (`svg`); an element that says it reaches out by design (`data-reaches-out="<why>"` on the element itself),
 * and a line that a box cuts which says it is a window onto more (`data-reaches-out` on the box that cuts), so that no list
 * of exceptions is kept in a test. The attribute is read on the element a fault names and nowhere above it: a box that
 * carries it hides nothing that stands inside it.
 *
 * @returns One line for each fault, none for a specimen that fits.
 *
 * @example
 * ```ts
 * await fromPage(page, readFitFaults) // => ['"ascender" lies 25px past section.cell.wide']
 * ```
 */
export function readFitFaults(): string[] {
  return [...readLineFaults(), ...readControlFaults()]
}

/**
 * Tells whether a box is drawn as a card in the flow: a background or an edge on both its sides, not placed out of the
 * flow and no part of a picture.
 *
 * @param cell - An element.
 * @returns Whether the element is a drawn box that a reader meets as a card.
 */
function isDrawnBoxInFlow(cell: Element): boolean {
  const style = getComputedStyle(cell)
  const isInFlow = style.position !== 'absolute' && style.position !== 'fixed'
  const isInPicture =
    cell.closest('svg, [aria-hidden="true"], [role="img"]') !== null ||
    cell.hasAttribute('data-reaches-out')
  const isDrawnBox =
    isPainted(style.backgroundColor) || hasEdgesOnBothSides(style)
  return isInFlow && !isInPicture && isDrawnBox
}

/**
 * Tells whether a box is a card of a row: an item of a grid that is drawn, in the flow, and no part of a picture.
 *
 * @param cell - An element.
 * @returns Whether the element is a drawn grid item whose height a neighbour may decide.
 */
function isCardOfARow(cell: Element): boolean {
  const parent = cell.parentElement
  return (
    parent !== null &&
    getComputedStyle(parent).display.includes('grid') &&
    isDrawnBoxInFlow(cell)
  )
}

/**
 * Measures how much taller a card is than its words: its height in its row less its height started at the top of its
 * row, which it would have on its own.
 *
 * @param cell - A card of a row.
 * @returns The room in px, 0 for a card that is as tall as its words.
 */
function emptyRoomOf(cell: Element): number {
  const stretched = cell.getBoundingClientRect().height
  // A box that is no HTML element, or takes no room, shows no empty room
  if (!(cell instanceof HTMLElement) || stretched === 0) {
    return 0
  }
  const before = cell.style.alignSelf
  cell.style.alignSelf = 'start'
  const own = cell.getBoundingClientRect().height
  cell.style.alignSelf = before
  return stretched - own
}

/**
 * Finds the cards of a grid that are taller than their words: a drawn box that is a grid item and that holds more than
 * 80px of empty room because the row stretched it to its taller neighbour (the visual review of #128, finding Y7: 15
 * cells on 13 specimens, up to 260px of empty room under the text). A card is as tall as its words, so a grid that
 * holds cards of different heights starts them at the top (`align-items: start`). A card inside a picture (`aria-hidden`
 * or `role="img"`) is a drawn shape and is left out, and so is a thing that says it reaches out by design.
 *
 * To know how tall a card would be on its own, it sets `align-self: start` on the card for the moment of a measure and
 * puts it back.
 *
 * @returns One line for each stretched card, none for a page whose cards are as tall as their words.
 *
 * @example
 * ```ts
 * await fromPage(page, readStretchedCells) // => ['section.cell in div.grid is 259px taller than its words: a neighbour stretches it']
 * ```
 */
export function readStretchedCells(): string[] {
  const faults: string[] = []
  // Each element of the body
  for (const cell of document.body.querySelectorAll('*')) {
    const room = isCardOfARow(cell) ? emptyRoomOf(cell) : 0
    // A card that a neighbour stretches by more than a few lines
    if (room > 80 && cell.parentElement !== null) {
      faults.push(
        `${nameOf(cell)} in ${nameOf(cell.parentElement)} is ${String(Math.round(room))}px taller than its words: a neighbour stretches it`,
      )
    }
  }
  return faults
}

/**
 * Counts the lines that boxes of text stand on: boxes whose tops lie within a third of the smallest box's height of the
 * top of a line are on that line.
 *
 * @param boxes - The client rects of a text, or of several texts that share a box.
 * @returns The number of lines, 0 for no box that takes room.
 */
function countLines(boxes: DOMRect[]): number {
  const shown = boxes
    .filter((box) => box.width > 0)
    .toSorted((first, second) => first.top - second.top)
  const lineHeight = Math.min(...shown.map((box) => box.height))
  let lines = 0
  let lineTop = Number.NEGATIVE_INFINITY
  // Each box, from the top
  for (const box of shown) {
    // A box lower than a third of a line under the top of its line starts the next line
    if (box.top - lineTop > lineHeight / 3) {
      lines += 1
      lineTop = box.top
    }
  }
  return lines
}

/**
 * Tells whether the boxes of a range stand on more than one line.
 *
 * @param range - A range of text.
 * @returns Whether two of its boxes lie more than a third of a line apart.
 */
function isOnManyLines(range: Range): boolean {
  return countLines(Array.from(range.getClientRects())) > 1
}

/**
 * Lists the text nodes of the body that a reader sees, in order.
 *
 * @returns The text nodes that are no script, no style, not hidden and not kept for a screen reader (a box clipped to
 * nothing is a one-pixel box in which every word breaks, and no reader sees it).
 */
function shownTextNodes(): Text[] {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  // Each text node of the body
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const holder = node.parentElement
    const isScript =
      holder !== null &&
      ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(holder.tagName)
    // Only text that a reader sees
    if (
      node instanceof Text &&
      holder !== null &&
      !isScript &&
      !isHidden(holder) &&
      !isClippedToNothing(holder)
    ) {
      nodes.push(node)
    }
  }
  return nodes
}

/**
 * Finds the numbers of a text node that are cut from their unit by a line break.
 *
 * @param node - A text node.
 * @returns One line for each number and unit that stand on two lines.
 */
function brokenFiguresOf(node: Text): string[] {
  /** A number, white space (a space or a line break of the source) and a unit that a reader takes as one figure. */
  const figure =
    /\d(?:[.,]\d+)?\s+(?:px|em|rem|ms|s|deg|percent|pt|fr|vh|vw|to 1)(?![\w-])/gu
  return Array.from((node.textContent ?? '').matchAll(figure))
    .filter((match) => {
      const range = document.createRange()
      range.setStart(node, match.index)
      range.setEnd(node, match.index + match[0].length)
      return isOnManyLines(range)
    })
    .map((match) => `"${match[0]}" breaks across two lines`)
}

/**
 * Tells whether an element is a short piece of code (48 characters or fewer) set in a line of text.
 *
 * @param code - A `code` element.
 * @returns Whether it is short, outside a `pre`, and inline.
 */
function isShortCodeInLine(code: Element): boolean {
  const length = (code.textContent ?? '').trim().length
  return (
    length > 0 &&
    length <= 48 &&
    code.closest('pre') === null &&
    getComputedStyle(code).display === 'inline'
  )
}

/**
 * Measures the width of the room a line of text has in its block: the block's width less its padding.
 *
 * @param block - The block that holds the line, none when there is none.
 * @returns The width in px, 0 for no block.
 */
function contentWidthOf(block: Element | null): number {
  // No block holds the line
  if (block === null) {
    return 0
  }
  const style = getComputedStyle(block)
  return (
    block.clientWidth -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight)
  )
}

/**
 * Measures how wide a piece of code is on one line, with its line breaks taken away for the moment of a measure.
 *
 * @param code - A `code` element.
 * @returns The width in px.
 */
function oneLineWidthOf(code: HTMLElement): number {
  const before = code.style.whiteSpace
  code.style.whiteSpace = 'nowrap'
  const width = code.getBoundingClientRect().width
  code.style.whiteSpace = before
  return width
}

/**
 * Tells whether a short piece of code in a line of text breaks in the middle though it would fit a line on its own.
 *
 * @param code - A `code` element.
 * @returns The line of the fault, none for a code that stays whole or is not short.
 */
function brokenCodeOf(code: Element): string | null {
  // Only a short code set in a line of text, which a reader sees, is kept whole
  if (
    !isShortCodeInLine(code) ||
    !(code instanceof HTMLElement) ||
    isHidden(code)
  ) {
    return null
  }
  const range = document.createRange()
  range.selectNodeContents(code)
  const block = code.closest('p, li, dd, td, th, figcaption, div, section')
  const fits = oneLineWidthOf(code) <= contentWidthOf(block)
  // It breaks although it fits one line, so the break is the page's fault
  return isOnManyLines(range) && fits
    ? `"${(code.textContent ?? '').trim()}" breaks across two lines though it fits one`
    : null
}

/**
 * Finds the lines of a page that break where a reader needs them whole: between a number and its unit ("7" at the end
 * of a line and "px" at the start of the next), and inside a short piece of code (a CSS name, a value, an identifier
 * such as `requestPictureInPicture()`) that would fit a line on its own (the visual review of #128, finding Y8: 20
 * splits on 10 specimens, 29 on 11). A number takes its unit with a no-break space, and a short code does not wrap
 * (`code.whole`).
 *
 * @returns One line for each break, none for a page whose figures and names stay whole.
 *
 * @example
 * ```ts
 * await fromPage(page, readBrokenFigures) // => ['"7 px" breaks across two lines', '"outline-variant" breaks across two lines though it fits one']
 * ```
 */
export function readBrokenFigures(): string[] {
  const figures = shownTextNodes().flatMap(brokenFiguresOf)
  const codes = Array.from(document.body.querySelectorAll('code'))
    .map(brokenCodeOf)
    .filter((fault) => fault !== null)
  return [...figures, ...codes]
}

/**
 * Tells whether a word of a text breaks inside itself: its boxes stand on two lines.
 *
 * @param node - A text node.
 * @param word - A word of it, with no hyphen or soft break to break at.
 * @returns Whether the word is broken.
 */
function isWordBroken(node: Text, word: RegExpExecArray): boolean {
  const range = document.createRange()
  range.setStart(node, word.index)
  range.setEnd(node, word.index + word[0].length)
  return isOnManyLines(range)
}

/**
 * Holds every fold of the page's disclosures still while a read opens them and puts them back: a rule that turns their
 * transitions off, in place until the page is put back. A specimen folds a `<details>` over 200ms (`DESIGN.md`,
 * "Motion and place in a specimen"), so a disclosure that the read opened stood at the first frame of its fold, folded,
 * and the section that an exclusive group shut was put back opening over 200ms, where the next read found "Team name"
 * cut by its body at the form's accordion (#854). The fold of `::details-content` is no animation that
 * `document.getAnimations()` lists, in any engine, so it cannot be waited for or finished: it is not started.
 *
 * Called by {@link readInEachDisclosure} before it opens the first closed disclosure.
 *
 * @returns A function that lets the folds move again, once the page has taken the state it was put back in.
 */
function holdFoldsStill(): () => void {
  const rule = document.createElement('style')
  // A browser that has no `::details-content` drops that rule alone, so it stands apart from the others
  rule.textContent = [
    'details, details *, details *::before, details *::after { transition: none !important }',
    'details::details-content { transition: none !important }',
  ].join('\n')
  document.head.append(rule)
  return (): void => {
    // The page takes the state it was put back in while the folds are held, so that no fold starts once they move again
    document.documentElement.getBoundingClientRect()
    rule.remove()
  }
}

/**
 * Runs a read on the page as it arrives, and again with each closed disclosure open in turn (and the disclosures that
 * hold it), so that the words and the buttons inside a folded group are read as a reader meets them once they open it. The
 * disclosures are put back as they were, and a disclosure of an exclusive group (`name`) is opened alone, as the browser
 * would open it. Their folds are held still meanwhile ({@link holdFoldsStill}): an opened disclosure is read whole, not at
 * the first frame of its fold, and the page is left as it arrived, with no fold running for the next read.
 *
 * @param read - A read that returns the lines of the faults it finds in the page's open state.
 * @returns The lines of every state, each once.
 */
function readInEachDisclosure(read: () => string[]): string[] {
  const all = Array.from(document.body.querySelectorAll('details'))
  const wasOpen = all.map((details) => details.open)
  const lines = new Set(read())
  const closedOnArrival = all.filter((details) => !details.open)
  // A page with no closed disclosure is read as it arrives, and nothing is opened
  if (closedOnArrival.length === 0) {
    return Array.from(lines)
  }
  const letFoldsMove = holdFoldsStill()
  // Each disclosure that arrives closed is opened with those that hold it, read, and put back
  for (const closed of closedOnArrival) {
    // Up the chain of disclosures that hold it
    for (
      let holder: HTMLDetailsElement | null = closed;
      holder !== null;
      holder = holder.parentElement?.closest('details') ?? null
    ) {
      holder.open = true
    }
    read().forEach((line) => lines.add(line))
    all.forEach((details, index) => {
      details.open = wasOpen[index] ?? false
    })
  }
  letFoldsMove()
  return Array.from(lines)
}

/**
 * Tells whether the page asks for the words of an element to break inside themselves: the browser hyphenates them
 * (`hyphens: auto`, which marks each break with a hyphen, as a hyphen the writer typed is marked), or a box that says its
 * subject is where a word breaks (`data-breaks-words="<why>"` on the element or the box that holds it: the word-break
 * specimen's boxes).
 *
 * @param holder - The element that holds the text.
 * @returns Whether a break inside a word of it is no fault.
 */
function asksForBrokenWords(holder: Element): boolean {
  return (
    getComputedStyle(holder).hyphens === 'auto' ||
    holder.closest('[data-breaks-words]') !== null
  )
}

/**
 * Finds the box whose lines hold a text: the nearest box above it that starts lines of its own, past every inline box
 * (which stands in the lines of its parent) and every box that draws no box of its own (`display: contents`).
 *
 * @param holder - The element that holds the text.
 * @returns The box, none above the body.
 */
function lineStarterOf(holder: Element): Element | null {
  let box: Element | null = holder
  // Up the chain of parents, past every box that stands in the lines of its parent
  while (box !== null) {
    const { display } = getComputedStyle(box)
    // A box that starts lines of its own holds them
    if (display !== 'inline' && display !== 'contents') {
      return box
    }
    box = box.parentElement
  }
  return null
}

/**
 * Tells whether a text is a name that stands alone in its box: the box whose lines hold it holds no other word (a file
 * name in a row, a label of a switch, a state word), so that a reader takes its letters for one name, hyphens and all
 * ("pier-" over "plan.sketch" reads as two names). A run of more than 24 characters is an address or an identifier,
 * which may break where it must, as a long word of a sentence may.
 *
 * @param holder - The element that holds the text.
 * @returns Whether the words of the box that holds the text are one run of 24 characters or fewer with no space.
 */
function isNameAlone(holder: Element): boolean {
  const words = (lineStarterOf(holder)?.textContent ?? '').trim()
  return words !== '' && words.length <= 24 && !/\s/u.test(words)
}

/**
 * Finds the words of one text node that break inside themselves.
 *
 * @param node - A text node that a reader sees.
 * @param holderName - What to call the element that holds the text, when it is not the element itself (the
 * pseudo-element a span stands in for).
 * @returns One line for each broken word, named by the control or the link that holds it, else by the element.
 */
function brokenWordsOf(node: Text, holderName?: string): string[] {
  const controlSelector =
    'a[href], button, summary, label, [role="tab"], [role="menuitem"], [role="option"], [role="button"], [role="link"]'
  const holder = node.parentElement
  const range = document.createRange()
  range.selectNodeContents(node)
  // A text that stands on one line holds no word that breaks, which is nearly every text of a page
  if (holder === null || !isOnManyLines(range) || asksForBrokenWords(holder)) {
    return []
  }
  const name = holderName ?? nameOf(holder.closest(controlSelector) ?? holder)
  // A name alone in its box breaks at no hyphen, where a word of a sentence may
  const words = isNameAlone(holder) ? /\S+/gu : /[^\s\u00ad-]+/gu
  return Array.from((node.textContent ?? '').matchAll(words))
    .filter(
      (word) =>
        word[0].length <= 24 &&
        // Hangul, kana and han have no words between spaces: a line breaks between their letters
        !/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(word[0]) &&
        isWordBroken(node, word),
    )
    .map((word) => `"${word[0]}" in ${name} breaks inside the word`)
}

/**
 * Reads the words that a `::before` or an `::after` draws: the strings of its `content`, when it is strings alone and
 * holds a letter (a counter, an attribute, a picture and a mark with no letter draw no word to read).
 *
 * @param style - The computed style of the pseudo-element.
 * @returns The words, none for a pseudo-element that draws none.
 */
function pseudoWordsOf(style: CSSStyleDeclaration): string | null {
  const strings = /^(?:\s*"(?:[^"\\]|\\.)*")+\s*$/u
  // Only strings: `none`, `normal`, a counter, an attribute and a picture draw no word of their own
  if (!strings.test(style.content)) {
    return null
  }
  const words = Array.from(
    style.content.matchAll(/"((?:[^"\\]|\\.)*)"/gu),
    (part) => (part[1] ?? '').replace(/\\(.)/gu, '$1'),
  ).join('')
  return /\p{L}/u.test(words) ? words : null
}

/**
 * Stands a span in for each pseudo-element of an element that draws a box, with every property of the pseudo-element's
 * computed style, so that the words it draws are laid out where and as the pseudo-element's were, and can be read as a
 * text of the page (a range cannot select the words of a pseudo-element). The pseudo-elements are hidden while the
 * spans stand in, by the mark `data-fit-stand-in` that the page's rule reads.
 *
 * @param element - An element one of whose pseudo-elements draws words.
 * @returns Each span that stands in for a pseudo-element that draws words, with the pseudo-element's name.
 */
function standInsFor(
  element: Element,
): { readonly span: HTMLSpanElement; readonly name: string }[] {
  const standIns: {
    span: HTMLSpanElement
    name: string
    words: string | null
  }[] = []
  // Each pseudo-element that draws a box, words or none, so that the element's layout is kept whole
  for (const pseudo of ['::before', '::after']) {
    const style = getComputedStyle(element, pseudo)
    // A pseudo-element with no content draws no box
    if (style.content === 'none' || style.content === 'normal') {
      continue
    }
    const span = document.createElement('span')
    // Every property of the pseudo-element's style, so that the span takes its box
    for (const property of Array.from(style)) {
      span.style.setProperty(property, style.getPropertyValue(property))
    }
    span.style.setProperty('transition', 'none')
    span.style.setProperty('animation', 'none')
    span.setAttribute('data-fit-stand-in-span', '')
    const words = pseudoWordsOf(style)
    span.textContent = words ?? ''
    standIns.push({ span, name: `${nameOf(element)}${pseudo}`, words })
  }
  element.setAttribute('data-fit-stand-in', '')
  // The spans stand where the pseudo-elements stood: before the first child and after the last
  for (const { span, name } of standIns) {
    // A `::before` stands before the element's first child, an `::after` after its last
    if (name.endsWith('::before')) {
      element.prepend(span)
    } else {
      element.append(span)
    }
  }
  return standIns.filter((standIn) => standIn.words !== null)
}

/**
 * Finds the words drawn by the pseudo-elements of the page that break inside themselves: a state word that a rule
 * draws with `content` ("On" over a switch, one letter to a line in the stage's 342px window, which a read of the
 * page's text nodes never met: #663). Each such pseudo-element has a span stand in for it ({@link standInsFor}) while it
 * is read, and the page is put back as it was.
 *
 * @returns One line for each broken word, named by its element and pseudo-element.
 */
function readPseudoWordFaults(): string[] {
  const drawers = Array.from(document.body.querySelectorAll('*')).filter(
    (element) =>
      !isHidden(element) &&
      ['::before', '::after'].some(
        (pseudo) => pseudoWordsOf(getComputedStyle(element, pseudo)) !== null,
      ),
  )
  // A page whose pseudo-elements draw no word has none to read
  if (drawers.length === 0) {
    return []
  }
  const rule = document.createElement('style')
  rule.textContent =
    '[data-fit-stand-in]::before, [data-fit-stand-in]::after { content: none !important }'
  document.head.append(rule)
  const standIns = drawers.flatMap(standInsFor)
  const faults = standIns.flatMap(({ span, name }) =>
    span.firstChild instanceof Text && !isHidden(span)
      ? brokenWordsOf(span.firstChild, name)
      : [],
  )
  // The page is put back: the spans go, and the pseudo-elements draw again
  for (const element of drawers) {
    element.removeAttribute('data-fit-stand-in')
  }
  document.querySelectorAll('[data-fit-stand-in-span]').forEach((span) => {
    span.remove()
  })
  rule.remove()
  return faults
}

/**
 * Finds the words of the page in its open state that break inside themselves, in its text and in the words its
 * pseudo-elements draw.
 *
 * @returns One line for each word of the text a reader sees.
 */
function readWordFaults(): string[] {
  return [
    ...shownTextNodes().flatMap((node) => brokenWordsOf(node)),
    ...readPseudoWordFaults(),
  ]
}

/**
 * Finds the words of a page that break inside themselves: a line box that ends in the middle of a word that has no
 * hyphen and no soft break ("Overvie" and "w", in the scrollspy's contents links in the stage's 342px window: the links
 * shrank to the width of their letters and `overflow-wrap: anywhere` let each word break, though nothing left its box;
 * the visual scan of production, finding `v1-scan-P02-1`). The read covers every text a reader sees, a name in code and a
 * cell of a table as well as a control or a link, and the text inside each folded disclosure once it is open (the review
 * of round 3, `pr264-vl-101` and `pr268-vl-102`: "color.action.prim" and "ary", "Statio" and "n" in the stage's 342px
 * window, whole at 390, 768 and 1280). A token longer than 24 characters (an address, an identifier) may break where it
 * must, a word broken at a hyphen is a break the writer allowed, one that the browser hyphenates (`hyphens: auto`) is
 * marked with a hyphen, and a box whose subject is where a word breaks says so (`data-breaks-words="<why>"`). A short
 * path broken at its slash is a broken word: Firefox breaks after a `/`, and "checks/" and "cancel.spec.ts" on two lines
 * read as two names.
 *
 * @returns One line for each word, none for a page whose words stay whole.
 *
 * @example
 * ```ts
 * await fromPage(page, readBrokenWords) // => ['"Overview" in a.lk breaks inside the word']
 * ```
 */
export function readBrokenWords(): string[] {
  return readInEachDisclosure(readWordFaults)
}

/**
 * Tells whether a text is code: it stands in a `code`, a `pre`, a `kbd` or a `samp`, or it is set in a fixed-width face
 * (a log's lines, which spans draw).
 *
 * @param holder - The element that holds the text.
 * @returns Whether its words are tokens of code.
 */
function isCodeText(holder: Element): boolean {
  return (
    holder.closest('code, pre, kbd, samp') !== null ||
    /mono/iu.test(getComputedStyle(holder).fontFamily)
  )
}

/**
 * Measures the room the lines of a text have: the width inside the padding of the nearest box above it that starts lines
 * of its own (an inline box stands in the lines of its parent).
 *
 * @param holder - The element that holds the text.
 * @returns The width in px.
 */
function lineRoomOf(holder: Element): number {
  return contentWidthOf(lineStarterOf(holder))
}

/**
 * Finds the tokens of one text of code that break inside themselves.
 *
 * @param node - A text node that a reader sees.
 * @returns One line for each broken token, named by the element that holds it, with its width on one line and the width
 * of its line, which says whether the break or the room is the fault.
 */
function brokenCodeTokensOf(node: Text): string[] {
  const holder = node.parentElement
  const range = document.createRange()
  range.selectNodeContents(node)
  // Only a text of code that stands on more than one line can hold a broken token
  if (
    holder === null ||
    !isCodeText(holder) ||
    !isOnManyLines(range) ||
    asksForBrokenWords(holder)
  ) {
    return []
  }
  const room = Math.round(lineRoomOf(holder))
  return Array.from((node.textContent ?? '').matchAll(/\S+/gu))
    .filter((token) => isWordBroken(node, token))
    .map((token) => {
      const tokenRange = document.createRange()
      tokenRange.setStart(node, token.index)
      tokenRange.setEnd(node, token.index + token[0].length)
      // Its boxes on each line, end to end, are its width on one line
      const width = Array.from(tokenRange.getClientRects()).reduce(
        (sum, box) => sum + box.width,
        0,
      )
      return `"${token[0]}" in ${nameOf(holder)} breaks inside the token (${String(Math.round(width))}px, its line ${String(room)}px)`
    })
}

/**
 * Finds the tokens of code in the page in its open state that break inside themselves.
 *
 * @returns One line for each broken token.
 */
function readCodeTokenFaults(): string[] {
  return shownTextNodes().flatMap(brokenCodeTokensOf)
}

/**
 * Finds the tokens of code that break inside themselves (`DESIGN.md`, "A code token stays whole on its line"): a path
 * with its line number ("checks/" over "slots.spec.ts:22:3" in Firefox, which breaks after a slash, and
 * "checks/slots.spec.ts:2" over "2:3" in the stage's 342px, whose line was 16px narrower than the reference), a flag
 * after its dashes ("--" over "include-paid") and an operator of a query after its hyphen ("-" over "word", "min-" over
 * "shares:3"; the visual reviews after the audit of version 1, findings `pr555-dr-101`, `pr555-vl-102` and
 * `pr548-vl-101`). A token is a run of characters with no space in a text of code: a `code`, a `pre`, a `kbd`, a `samp`
 * or a text set in a fixed-width face. Unlike a word of {@link readBrokenWords}, a token has no length under which it may
 * break and no hyphen at which it may: its box gives its line the room for it, and only a box whose subject is where a
 * word breaks says so (`data-breaks-words="<why>"`). Each line gives the token's width and its line's, so that a break
 * where the token fits (the token needs `white-space: nowrap`) is told from a line too narrow for it (the box needs room).
 *
 * @returns One line for each broken token, none for a page whose tokens stay whole.
 *
 * @example
 * ```ts
 * await fromPage(page, readBrokenCodeTokens) // => ['"--include-paid" in code breaks inside the token (109px, its line 300px)']
 * ```
 */
export function readBrokenCodeTokens(): string[] {
  return readInEachDisclosure(readCodeTokenFaults)
}

/**
 * Finds the names of CSS functions written in words, outside a text of code, that break inside themselves: words joined
 * by hyphens and a pair of brackets (`anchor-size()`, `color-mix()`), which a reader copies whole as a token of code.
 *
 * @param node - A text node that a reader sees.
 * @returns One line for each broken name, named by the element that holds it.
 */
function brokenFunctionNamesOf(node: Text): string[] {
  return brokenWordsMatching(node, /[a-z]+(?:-[a-z]+)+\([^\s)]*\)/gu).map(
    ({ word, holder }) =>
      `"${word}" in ${nameOf(holder)} breaks inside the name of a CSS function`,
  )
}

/** A word of a text that a line breaks inside, with the element that holds the text. */
interface BrokenWord {
  /** The word. */
  readonly word: string
  /** The element that holds its text. */
  readonly holder: Element
}

/**
 * Finds the words of a text outside code that match a pattern and that a line breaks inside: the one walk that the
 * reads of names written in words share ({@link brokenFunctionNamesOf}, {@link brokenHyphenatedWordsOf}).
 *
 * @param node - A text node that a reader sees.
 * @param pattern - What a word of the read is, with the `g` flag.
 * @returns Each broken word with the element that holds it; none for a text of code.
 */
function brokenWordsMatching(node: Text, pattern: RegExp): BrokenWord[] {
  const holder = node.parentElement
  // A text of code is read by readBrokenCodeTokens, token by token
  if (holder === null || isCodeText(holder)) {
    return []
  }
  return Array.from((node.textContent ?? '').matchAll(pattern))
    .filter((word) => isWordBroken(node, word))
    .map((word) => ({ word: word[0], holder }))
}

/**
 * Finds the names of CSS functions written in words in the page in its open state that break inside themselves.
 *
 * @returns One line for each broken name.
 */
function readFunctionNameFaults(): string[] {
  return shownTextNodes().flatMap(brokenFunctionNamesOf)
}

/**
 * Finds the names of CSS functions that a heading or a sentence writes in words and breaks inside themselves (`DESIGN.md`,
 * "A code token stays whole on its line"): anchor positioning's heading "anchor() and anchor-size(): as wide as the
 * field" stood "anchor-" over "size()" in the stage's 342px (finding `v1-mi-202`, #955), where
 * {@link readBrokenCodeTokens}, which reads a `code`, a `pre`, a `kbd`, a `samp` and a fixed-width face, did not look. A
 * name of the kind is marked whole (`span.whole`).
 *
 * @returns One line for each broken name, none for a page whose names stay whole.
 *
 * @example
 * ```ts
 * await fromPage(page, readBrokenFunctionNames) // => ['"anchor-size()" in h2.state breaks inside the name of a CSS function']
 * ```
 */
export function readBrokenFunctionNames(): string[] {
  return readInEachDisclosure(readFunctionNameFaults)
}

/**
 * Finds the words joined by hyphens that a text outside code writes and a line breaks inside, a selector's or an
 * at-rule's sign with it (`:focus-visible`, also on an element: `button:focus-visible`), each with the element that holds
 * it and the words of its block, which say whether the word is a name of code there.
 *
 * @param node - A text node that a reader sees.
 * @returns One line for each broken word: a JSON object with the word, its element and its block's words.
 */
function brokenHyphenatedWordsOf(node: Text): string[] {
  // A box whose subject is where a word breaks says so (`data-breaks-words`), as the read of words leaves it
  if (node.parentElement?.closest('[data-breaks-words]')) {
    return []
  }
  return brokenWordsMatching(
    node,
    /(?:(?<=[\w\])])::?|(?<![\w`/.#@:-])(?::{1,2}|@)?)[a-z][a-z0-9]*(?:-[a-z0-9]+)+(?![\w-])/gu,
  ).map(({ word, holder }) =>
    JSON.stringify({
      word,
      holder: nameOf(holder),
      block: blockWordsOf(holder),
    }),
  )
}

/**
 * Gives the words of the block whose lines hold an element's text: the sentence or the heading a word of it stands in.
 *
 * @param holder - The element that holds a text.
 * @returns The block's words, one space between each two.
 */
function blockWordsOf(holder: Element): string {
  const block = lineStarterOf(holder) ?? holder
  return (block.textContent ?? '').replaceAll(/\s+/gu, ' ').trim()
}

/**
 * Finds the words joined by hyphens written outside code in the page in its open state that a line breaks inside.
 *
 * @returns One line for each broken word.
 */
function readHyphenatedWordBreaks(): string[] {
  return shownTextNodes().flatMap(brokenHyphenatedWordsOf)
}

/**
 * Finds every word joined by hyphens that a heading or a sentence writes outside code and a line breaks inside, so that
 * the test can tell a name of code among them (`DESIGN.md`, "A code token stays whole on its line"): the sortable data
 * table's key stood "its header says aria-" over "sort ascending" at 390px (#1072). An English word joined by hyphens
 * breaks at its hyphen as any sentence may, so the read names every such word with the words of its block, and the test
 * keeps the names of code: an ARIA attribute, and a CSS name of the complete source (`lib/css-names.ts`), which runs in
 * Node and not in the page.
 *
 * @returns One JSON line for each broken word, none for a page whose words stay whole.
 *
 * @example
 * ```ts
 * await fromPage(page, readBrokenHyphenatedWords)
 * // => ['{"word":"aria-sort","holder":"p.mt-1.text-sm","block":"The column that orders the rows … aria-sort ascending."}']
 * ```
 */
export function readBrokenHyphenatedWords(): string[] {
  return readInEachDisclosure(readHyphenatedWordBreaks)
}

/**
 * Tells whether a link is drawn as a button: a box of its own (a link in a line of text is inline) that has a ground, a
 * picture, an edge or a ring of shadow.
 *
 * @param link - A link with an address.
 * @returns Whether the link is a button to the eye.
 */
function isButtonLink(link: Element): boolean {
  const style = getComputedStyle(link)
  return (
    style.display !== 'inline' && (isDrawn(style) || style.boxShadow !== 'none')
  )
}

/**
 * Lists the buttons of the page that a reader sees: a button, an element with the role of a button or a tab, and a link
 * drawn as a button ({@link isButtonLink}). An input of the kind `button` or `submit` draws its value on one line
 * whatever the width, so it has no label to break.
 *
 * @returns The buttons that take room and that nothing hides.
 */
function shownButtons(): Element[] {
  const selector = 'button, [role="button"], [role="tab"], a[href]'
  return Array.from(document.body.querySelectorAll(selector)).filter(
    (control) =>
      (!control.matches('a[href]') || isButtonLink(control)) &&
      isShownControl(control),
  )
}

/**
 * Finds the box that starts the lines of a text inside a control: the nearest box above the text that is no part of a
 * line of its parent (an inline box or an inline-block stands in the line of the box that holds it), the control itself
 * when there is none. A flex or grid item is a box of its own, so a label that two spans stack on purpose is two boxes
 * of one line each.
 *
 * @param node - A text node inside the control.
 * @param control - The control.
 * @returns The box whose lines the text stands on.
 */
function lineHolderOf(node: Text, control: Element): Element {
  // Up the chain of parents, until a box that starts lines of its own
  for (
    let box = node.parentElement;
    box !== null && box !== control;
    box = box.parentElement
  ) {
    const { display } = getComputedStyle(box)
    // An inline box stands in the line of its parent
    if (!display.startsWith('inline') && display !== 'contents') {
      return box
    }
  }
  return control
}

/**
 * Finds the fault of one button: a label of five words or fewer that stands on two lines or more.
 *
 * @param control - A button that is shown.
 * @param nodes - The text nodes of the page that a reader sees.
 * @returns The line of the fault, none for a label on one line, a text of six words or more, or a button with no words.
 */
function brokenLabelOf(control: Element, nodes: Text[]): string | null {
  // A button that says its label stacks on purpose (`data-stacked-label="<why>"`, on the button itself) is no fault
  if (control.hasAttribute('data-stacked-label')) {
    return null
  }
  const own = nodes.filter((node) => control.contains(node))
  const label = own
    .map((node) => node.textContent ?? '')
    .join('')
    .replace(/\s+/gu, ' ')
    .trim()
  const wordCount = label === '' ? 0 : label.split(' ').length
  const boxesByHolder = new Map<Element, DOMRect[]>()
  // Each text of the button gives its boxes to the box that holds its lines
  for (const node of own) {
    const holder = lineHolderOf(node, control)
    const range = document.createRange()
    range.selectNodeContents(node)
    boxesByHolder.set(holder, [
      ...(boxesByHolder.get(holder) ?? []),
      ...Array.from(range.getClientRects()),
    ])
  }
  const lines = Math.max(
    0,
    ...Array.from(boxesByHolder, ([holder, boxes]) =>
      // A title that says how many lines it may take (`line-clamp`) is a title that wraps on purpose
      getComputedStyle(holder).webkitLineClamp === 'none'
        ? countLines(boxes)
        : 0,
    ),
  )
  // A short label that breaks is the page's fault; a longer text is a sentence, which wraps where it must
  return wordCount > 0 && wordCount <= 5 && lines > 1
    ? `"${label}" in ${nameOf(control)} stands on ${String(lines)} lines`
    : null
}

/**
 * Finds the buttons of the page in its open state whose label stands on more than one line.
 *
 * @returns One line for each broken label.
 */
function readLabelFaults(): string[] {
  const nodes = shownTextNodes()
  return shownButtons()
    .map((control) => brokenLabelOf(control, nodes))
    .filter((fault) => fault !== null)
}

/**
 * Finds the buttons whose label stands on more than one line: "BUY THE" over "TAPE" in a 248px button at 390px, "Show the
 * suggestion again" on two lines in a box of 198px at 1280px (the review of round 3, `pr218-wd-102` and `pr251-wd-102`;
 * the rule is the review of #229's, "A button's label stands on one line wherever the page lays its buttons out"). A
 * button is a `button`, an element with the role of a button or a tab, or a link drawn as a button; its label is the
 * words it holds, and a label of five words or fewer stands on one line. The lines are counted for each box that starts
 * lines of its own, so a label that two spans stack (a title over its figure) is two boxes of one line each, and a
 * title that sets `line-clamp` says it takes more than one, and a button whose label stacks on purpose says so
 * (`data-stacked-label="<why>"` on the button itself). A button inside a folded disclosure is read once the disclosure
 * is open.
 *
 * @returns One line for each button whose label breaks, none for a page whose labels stand on one line.
 *
 * @example
 * ```ts
 * await fromPage(page, readBrokenLabels) // => ['"BUY THE TAPE" in button.cta stands on 2 lines']
 * ```
 */
export function readBrokenLabels(): string[] {
  return readInEachDisclosure(readLabelFaults)
}

/** One set of equal controls or equal cards: the parent that places them and the members. */
interface EqualSet {
  readonly parent: Element
  readonly members: Element[]
}

/**
 * Tells whether a control is shown to a reader and may join a set: it takes room and nothing hides it.
 *
 * @param control - A control of the page.
 * @returns Whether it is drawn.
 */
function isShownControl(control: Element): boolean {
  return control.getBoundingClientRect().width > 0 && !isHidden(control)
}

/**
 * Tells how a control looks, so that controls that look alike are one kind whatever their class lists: a direction pad's
 * four arrows, the chips of a row, the pills of a nav, the samples of a button's states (`btn`, `btn is-hover`,
 * `btn is-focus`) share the tag, the height, the size of letters and the corners of one kind of control.
 *
 * @param control - A control of the page.
 * @returns A key that two controls share when they are of one kind.
 */
function lookOfControl(control: Element): string {
  const style = getComputedStyle(control)
  const height = Math.round(control.getBoundingClientRect().height)
  return `${control.localName}|${String(height)}|${style.fontSize}|${style.borderTopLeftRadius}`
}

/**
 * Tells whether a control takes part in a row of its parent: it is placed in the flow (the pins of a map are not), its parent
 * has rows (a masonry wall has columns) and its parent does not say that its boxes are placed by hand
 * (`data-placed-by-hand` on the parent itself: the boxes of a diagram, set in a lane and a row of their own).
 *
 * @param control - A control of the page.
 * @returns Whether the control may join a set of its parent.
 */
function isInARow(control: Element): boolean {
  const parent = control.parentElement
  const { position } = getComputedStyle(control)
  return (
    parent !== null &&
    position !== 'absolute' &&
    position !== 'fixed' &&
    getComputedStyle(parent).columnCount === 'auto' &&
    !parent.hasAttribute('data-placed-by-hand') &&
    isShownControl(control)
  )
}

/**
 * Lists the choices of the page by the set each stands in: its parent. A parent that says its choices are placed by hand
 * (`data-placed-by-hand` on the parent itself: the boxes of a diagram, set in a lane and a row of their own) holds no
 * set of equal choices.
 *
 * @returns The choices that are shown, by their parent.
 */
function choicesByParent(): EqualSet[] {
  const selector =
    'label:has(> input[type="radio"], > input[type="checkbox"]), [role="radio"], [role="tab"], [aria-pressed]'
  const sets = new Map<Element, Element[]>()
  // Each choice joins the set of its parent
  for (const choice of document.body.querySelectorAll(selector)) {
    const parent = choice.parentElement
    // A choice that is not in a row of its parent joins no set
    if (parent !== null && isInARow(choice)) {
      sets.set(parent, [...(sets.get(parent) ?? []), choice])
    }
  }
  return Array.from(sets, ([parent, members]) => ({ parent, members }))
}

/**
 * Lists the plain controls of the page (buttons, links with an address, summaries) by the set each stands in: the
 * controls of one parent that look alike ({@link lookOfControl}). A link inside a line of text is no control of a row
 * (its box is inline), neither is a control placed out of the flow (the pins of a map) or in the columns of a masonry wall. A button that holds
 * a state joins the buttons that look like it, as it joins the choices of its parent: a row of three buttons, one of them
 * pressed, is a row of three.
 *
 * @returns The plain controls that are shown, by their parent and their look.
 */
function plainControlsByLook(): EqualSet[] {
  const selector = 'button, a[href], summary, [role="button"]'
  const byParent = new Map<Element, Map<string, Element[]>>()
  // Each control joins the set of its parent that looks like it
  for (const control of document.body.querySelectorAll(selector)) {
    const parent = control.parentElement
    // A control in a line of text, or out of a row, joins no set
    if (
      parent !== null &&
      getComputedStyle(control).display !== 'inline' &&
      isInARow(control)
    ) {
      const looks = byParent.get(parent) ?? new Map<string, Element[]>()
      const look = lookOfControl(control)
      looks.set(look, [...(looks.get(look) ?? []), control])
      byParent.set(parent, looks)
    }
  }
  return Array.from(byParent).flatMap(([parent, looks]) =>
    Array.from(looks.values(), (members) => ({ parent, members })),
  )
}

/**
 * Lists the sets of equal controls of the page: the choices of one parent, and the plain controls of one parent that look
 * alike.
 *
 * @returns The sets, each with its parent.
 */
function choiceSets(): EqualSet[] {
  return [...choicesByParent(), ...plainControlsByLook()]
}

/**
 * Sorts the members of a set into the rows they stand on: members whose vertical spans overlap stand on one row, whatever
 * their tops (members of different heights centred in a row start at different tops).
 *
 * @param members - The controls or cards of a set.
 * @returns The members of each row, from the top.
 */
function rowsOfMembers(members: Element[]): Element[][] {
  const sorted = members.toSorted(
    (first, second) =>
      first.getBoundingClientRect().top - second.getBoundingClientRect().top,
  )
  const rows: Element[][] = []
  let rowBottom = Number.NEGATIVE_INFINITY
  // Each member joins the row it overlaps, or starts a new one under it
  for (const member of sorted) {
    const box = member.getBoundingClientRect()
    // A member that starts above the bottom of the row joins it
    if (box.top < rowBottom - 1) {
      rows[rows.length - 1]?.push(member)
      rowBottom = Math.max(rowBottom, box.bottom)
    } else {
      rows.push([member])
      rowBottom = box.bottom
    }
  }
  return rows
}

/**
 * Tells whether a member fills the whole row of its parent: a control or a card that takes the width of the row stands
 * alone by choice, as the last of a row of buttons that grow does, and is no member left over.
 *
 * @param member - A control or a card of a set.
 * @param parent - The box that places it.
 * @returns Whether the member is as wide as its parent's content.
 */
function fillsItsRow(member: Element, parent: Element): boolean {
  const style = getComputedStyle(parent)
  const inner =
    parent.clientWidth -
    parseFloat(style.paddingLeft) -
    parseFloat(style.paddingRight)
  return member.getBoundingClientRect().width >= inner - 2
}

/**
 * Finds the fault of one set: one member alone on a row, and not as wide as the row, while another row holds more.
 *
 * @param set - The set and its parent.
 * @param noun - What the members are called in the line: `choices` or `cards`.
 * @returns The line of the fault, none for a set that stands in a row, in a column, in equal rows or with its last member
 * across the whole row.
 */
function loneMemberOf(set: EqualSet, noun: string): string | null {
  const rows = rowsOfMembers(set.members)
  const counts = rows.map((row) => row.length)
  const hasLeftOver = rows.some(
    (row) => row.length === 1 && !fillsItsRow(row[0] ?? set.parent, set.parent),
  )
  const isLone = hasLeftOver && counts.some((count) => count > 1)
  return set.members.length >= 3 && isLone
    ? `${String(set.members.length)} ${noun} in ${nameOf(set.parent)} stand ${counts.join(' and ')} on ${String(counts.length)} rows`
    : null
}

/**
 * Finds the rows of equal choices that leave one choice alone on a row while another row holds more: three gutter
 * choices that stand as "4 px" and "8 px" on one row and "12 px" alone on the next (the 12-column grid in the stage's
 * 342px window, `v1-scan-P02-1`), the four arrows of a direction pad that stand three and one, a nav's third pill that
 * wraps under the other two (the visual scan of version 1, round 2: `v1-scan-S01-9`, `v1-scan-S03-6`, `v1-scan-S04-5`).
 * A set of equal choices stands in one row, in one column, or in a count of columns that divides it. The choices are the
 * check boxes and radios with their labels, the tabs, the radio buttons and the buttons that hold a state
 * (`aria-pressed`), and the buttons and the links with an address of one parent that look alike: the same tag, height,
 * size of letters and corners, whatever their class lists.
 *
 * @returns One line for each set, none for a page whose choices never stand one alone.
 *
 * @example
 * ```ts
 * await fromPage(page, readLoneChoices) // => ['3 choices in fieldset.choices stand 2 and 1 on 2 rows']
 * ```
 */
export function readLoneChoices(): string[] {
  const lines = choiceSets()
    .map((set) => loneMemberOf(set, 'choices'))
    .filter((fault) => fault !== null)
  // A set that both ways of listing find is one fault
  return Array.from(new Set(lines))
}

/**
 * Gives each box the style attribute it had before a measure set styles on it, or none where it had none: every measure
 * that widens or narrows a box for a moment calls it once it has read the layout.
 *
 * @param boxes - The boxes a measure set styles on.
 * @param styles - Their style attributes from before, in the same order (`null` for none).
 */
function giveStylesBack(
  boxes: readonly Element[],
  styles: readonly (string | null)[],
): void {
  boxes.forEach((box, index) => {
    const style = styles[index] ?? null
    // A box with no style of its own gets none back
    if (style === null) {
      box.removeAttribute('style')
    } else {
      box.setAttribute('style', style)
    }
  })
}

/**
 * Lists the flex boxes of the page that wrap their children, each with its computed style and its children that stand
 * in a row of it and show: the rows that a stack rule may stand in a column, which {@link readStackedChoices},
 * {@link readStackPointFaults} and {@link readStackedLooks} read.
 *
 * @returns Each wrapping flex box that is an HTML element (no SVG), with its style and its children in the flow.
 */
function wrappingRows(): {
  readonly row: HTMLElement
  readonly style: CSSStyleDeclaration
  readonly members: Element[]
}[] {
  const rows: {
    readonly row: HTMLElement
    readonly style: CSSStyleDeclaration
    readonly members: Element[]
  }[] = []
  // Each element of the page
  for (const row of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(row)
    // Only an HTML flex box that wraps lays its children out in rows that a rule may stack
    if (
      row instanceof HTMLElement &&
      style.display.includes('flex') &&
      style.flexWrap === 'wrap'
    ) {
      const members = Array.from(row.children).filter(
        (child) => isInARow(child) && child.getBoundingClientRect().width > 0,
      )
      rows.push({ row, style, members })
    }
  }
  return rows
}

/**
 * Tells whether a row of controls takes the stack rule: a flex box that wraps its children in rows, each of whose children
 * is a choice or a control, and one of which takes the huge basis of `calc((<length> - 100%) * 999)`, whatever way the
 * engine writes it back (`calc(-99900% + 357642px)`, or `max(44px, -99900% + 309690px)` inside a `max()`): a percentage
 * of a thousand and more, or, where the rule reads a container's width (`100cqw`), a length of 1,000px and more.
 *
 * @param row - An element of the page.
 * @param members - Its children in the flow.
 * @returns Whether the row stacks its controls by a length of its own.
 */
function takesTheStackRule(row: Element, members: Element[]): boolean {
  const style = getComputedStyle(row)
  const controlSelector =
    'label:has(> input[type="radio"], > input[type="checkbox"]), [role="radio"], [role="tab"], [aria-pressed], button, a[href], summary'
  return (
    style.display.includes('flex') &&
    style.flexWrap === 'wrap' &&
    style.flexDirection.startsWith('row') &&
    members.length >= 2 &&
    members.every((member) => member.matches(controlSelector)) &&
    members.some((member) =>
      /\d{4,}(\.\d+)?(%|px)/.test(getComputedStyle(member).flexBasis),
    )
  )
}

/**
 * Measures how wide one row of a row's children is, as the row lays them out where it has room: the row, and the
 * container its rule may read (`100cqw`, the nearest box above it with a `container-type`), are made 100,000px wide and
 * its children kept from growing for the moment of the measure (the stack rule then gives each child the floor of its
 * basis, the 44px of `max(44px, …)` for a single digit, or its own width), and the width from the first child's left
 * edge to the last one's right edge is read. Every style set for it is taken off again.
 *
 * @param row - A row of controls, an HTML element.
 * @param members - Its children in the flow.
 * @returns The width one row of them takes, in px.
 */
function oneRowWidthOf(row: HTMLElement, members: Element[]): number {
  let container: HTMLElement | null = row.parentElement
  // The nearest box above the row that is a container, whose width a `100cqw` reads
  while (
    container !== null &&
    getComputedStyle(container).containerType === 'normal'
  ) {
    container = container.parentElement
  }
  const wide = [row, ...(container === null ? [] : [container])]
  const boxes = [...wide, ...members].filter(
    (box): box is HTMLElement => box instanceof HTMLElement,
  )
  const styles = boxes.map((box) => box.getAttribute('style'))
  // Every box kept from growing
  for (const box of boxes) {
    box.style.setProperty('flex-grow', '0', 'important')
  }
  // The row, and the container it may read, as wide as nothing ever is
  for (const box of wide) {
    box.style.setProperty('width', '100000px', 'important')
    box.style.setProperty('max-width', 'none', 'important')
  }
  // A container query that hides the row at that width (a bar shown on a narrow page alone) leaves the container as it was
  if (
    container !== null &&
    members.some((member) => member.getBoundingClientRect().width === 0)
  ) {
    container.style.removeProperty('width')
    container.style.removeProperty('max-width')
  }
  const lefts = members.map((member) => member.getBoundingClientRect().left)
  const rights = members.map((member) => member.getBoundingClientRect().right)
  giveStylesBack(boxes, styles)
  return Math.max(...rights) - Math.min(...lefts)
}

/**
 * Measures how much room a row has for its choices: its inner width while its children are made wider than any row,
 * for the moment of the measure, but never more than the inner width of the nearest box above it that kept its width
 * (a card, a grid's track of `minmax(0, 1fr)`), which is the room its holder gives it. A row of a set width keeps that
 * width. A row as wide as its choices (a fieldset in a flex row, sized by its content) grows to the room its holder
 * gives it: its own width at rest is the width of its stacked choices, which the stack rule then reads back, so that it
 * stands them in a column at every width (the split screen's ratios, #503). A grid above the row whose least width is
 * its content's (`min-width: auto`) is held to none for the moment of the measure, so that the widened children force
 * no grid of cards past the room it has: WebKit 27.2 takes the cards' content as the least width of a grid of cards
 * (`repeat(auto-fit, minmax(min(100%, 16rem), 1fr))`, an item of the page's own grid), where Chromium, Firefox and
 * WebKit 26 do not. The HUD panel's states widened that grid to 100,034px and laid out 367 columns, the card of its
 * three choices narrowed from 294 to 257px, and the read took the page's 294px for the card's 260px (#911).
 *
 * @param row - A row of controls, an HTML element.
 * @param members - Its children in the flow.
 * @returns The inner width the row can take, in px.
 */
function roomOf(row: HTMLElement, members: Element[]): number {
  const children = members.filter(
    (member): member is HTMLElement => member instanceof HTMLElement,
  )
  const holders: HTMLElement[] = []
  // The boxes above the row, up to the page's body
  for (
    let holder = row.parentElement;
    holder !== null && holder !== document.body;
    holder = holder.parentElement
  ) {
    holders.push(holder)
  }
  const widthsBefore = holders.map(
    (holder) => holder.getBoundingClientRect().width,
  )
  // The grids above the row whose least width is their content's, which WebKit 27.2 would widen with the children
  const freedHolders = holders.filter((holder) => {
    const style = getComputedStyle(holder)
    return style.minWidth === 'auto' && style.display.includes('grid')
  })
  const styles = [...children, ...freedHolders].map((box) =>
    box.getAttribute('style'),
  )
  freedHolders.forEach((holder) => {
    holder.style.setProperty('min-width', '0', 'important')
  })
  // Each child wider than any row, so that a row that follows its children takes all the room it is given
  for (const child of children) {
    child.style.setProperty('flex', 'none', 'important')
    child.style.setProperty('width', '100000px', 'important')
    child.style.setProperty('min-width', '0', 'important')
  }
  const innerOf = (box: Element): number => {
    const style = getComputedStyle(box)
    return (
      box.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight)
    )
  }
  const grown = innerOf(row)
  const kept = holders.find(
    (holder, index) =>
      Math.abs(
        holder.getBoundingClientRect().width - (widthsBefore[index] ?? 0),
      ) < 0.5,
  )
  const cap =
    kept === undefined ? document.documentElement.clientWidth : innerOf(kept)
  giveStylesBack([...children, ...freedHolders], styles)
  return Math.min(grown, cap)
}

/**
 * Finds the rows of choices that stand in a column where one row of them fits: the stack point of a row
 * (`calc((<length> - 100%) * 999)`) is the width one row of its own choices needs, and a length written for the widest
 * row of a specimen and given to all of them stacked the two count filters of the pill under one another at every width
 * (issue #503: the stack point went from 320 to 358px for three filters and held two filters of 273px with it). A row
 * stands in a column only where it is narrower than one row of its choices, give or take 16px, at the width the page is
 * opened at. {@link readStackPointFaults} holds the stack point itself to 4px of one row of the choices, at every width
 * at once (`DESIGN.md`, "A set of equal choices or equal cards stands in one row or in one column").
 *
 * @returns One line for each row, none for a page whose rows stack only where they must.
 *
 * @example
 * ```ts
 * await fromPage(page, readStackedChoices) // => ['2 choices in div.row stand in a column, though one row of them takes 273px of its 326px']
 * ```
 */
export function readStackedChoices(): string[] {
  const slackPx = 16
  const lines: string[] = []
  // Each wrapping row of the page whose controls take the stack rule
  for (const { row, members } of wrappingRows()) {
    // A row that takes no stack rule, or that stands its controls on fewer rows than it has, is left to the other reads
    if (
      !takesTheStackRule(row, members) ||
      rowsOfMembers(members).length < members.length
    ) {
      continue
    }
    const room = roomOf(row, members)
    const needed = oneRowWidthOf(row, members)
    // A column where one row of them fits with room to spare
    if (room - needed > slackPx) {
      lines.push(
        `${String(members.length)} choices in ${nameOf(row)} stand in a column, though one row of them takes ${String(Math.round(needed))}px of the ${String(Math.round(room))}px it has`,
      )
    }
  }
  return lines
}

/**
 * Finds the box whose width a row's stack rule reads: the row itself where the basis reads `100%`, and the nearest box
 * above it with a `container-type` where it reads `100cqw`, which the engine writes back as a length with no percentage.
 *
 * @param row - A row of controls that takes the stack rule.
 * @param members - Its children in the flow.
 * @returns The box to widen and narrow for a measure of the row's stack point.
 */
function stackReferenceOf(row: HTMLElement, members: Element[]): HTMLElement {
  const readsItsRow = members.some((member) =>
    getComputedStyle(member).flexBasis.includes('%'),
  )
  let container: HTMLElement | null = row.parentElement
  // The nearest box above the row that is a container, whose width a `100cqw` reads
  while (
    container !== null &&
    getComputedStyle(container).containerType === 'normal'
  ) {
    container = container.parentElement
  }
  return readsItsRow || container === null ? row : container
}

/**
 * Tells whether a row of controls takes the stack rule at some width, whatever width it has now. A basis that reads the
 * row (`100%`) keeps its percentage in the engine's computed style at every width, but a basis that reads a container
 * (`100cqw`) is a length there, and the engine writes a negative length back as `0px`: a row that stands in one row
 * shows no trace of its rule. Such a row shows its huge basis once its container is narrow, which the container is
 * made for the moment of the measure.
 *
 * @param row - An element of the page.
 * @param members - Its children in the flow.
 * @returns Whether the row stacks its controls by a length of its own at some width.
 */
function takesTheStackRuleAtSomeWidth(
  row: Element,
  members: Element[],
): boolean {
  // A row whose rule shows at its width needs no other measure
  if (takesTheStackRule(row, members)) {
    return true
  }
  let container: HTMLElement | null = row.parentElement
  // The nearest box above the row that is a container, whose width a `100cqw` reads
  while (
    container !== null &&
    getComputedStyle(container).containerType === 'normal'
  ) {
    container = container.parentElement
  }
  // A row with no container above it reads no container's width
  if (container === null) {
    return false
  }
  const style = container.getAttribute('style')
  container.style.setProperty('width', '1px', 'important')
  container.style.setProperty('min-width', '0', 'important')
  container.style.setProperty('flex', 'none', 'important')
  const takesIt = takesTheStackRule(row, members)
  giveStylesBack([container], [style])
  return takesIt
}

/**
 * Lays a row's controls out while the box its stack rule reads is a given width, for the moment of the measure: the box
 * takes that width as its content's width, and every style set for it is taken off again.
 *
 * @param reference - The box the stack rule reads, from {@link stackReferenceOf}.
 * @param members - The row's children in the flow.
 * @param widthPx - The width of the box's content, in px.
 * @param rowWidths - `null` for the controls as they are (the stack rule), or the width each takes in one row (the
 * stack rule's floor of 44px included), at which each is laid out (`flex: 0 0 <width>`) to tell where one row of them
 * fits.
 * @returns How many rows the controls stand on (0 where the width hides them), whether each is as wide as the row that
 * holds them, as the stack rule stands them in its column, and the width of each.
 */
function layoutAtWidth(
  reference: HTMLElement,
  members: Element[],
  widthPx: number,
  rowWidths: readonly number[] | null,
): {
  readonly rows: number
  readonly eachFillsTheRow: boolean
  readonly widths: readonly number[]
} {
  const boxes = [reference, ...members].filter(
    (box): box is HTMLElement => box instanceof HTMLElement,
  )
  const styles = boxes.map((box) => box.getAttribute('style'))
  reference.style.setProperty('box-sizing', 'content-box', 'important')
  reference.style.setProperty('flex', 'none', 'important')
  reference.style.setProperty('width', `${String(widthPx)}px`, 'important')
  reference.style.setProperty('min-width', '0', 'important')
  reference.style.setProperty('max-width', 'none', 'important')
  // The controls laid out at the width each takes in one row, where one row of them fits is asked
  if (rowWidths !== null) {
    // Each control at its width in one row
    members.forEach((member, index) => {
      // Only an HTML element takes a style
      if (member instanceof HTMLElement) {
        member.style.setProperty(
          'flex',
          `0 0 ${String(rowWidths[index] ?? 0)}px`,
          'important',
        )
      }
    })
  }
  const isHidden = members.some(
    (member) => member.getBoundingClientRect().width === 0,
  )
  const rows = isHidden ? 0 : rowsOfMembers(members).length
  const row = members[0]?.parentElement ?? reference
  const eachFillsTheRow = members.every((member) => fillsItsRow(member, row))
  const widths = members.map((member) => member.getBoundingClientRect().width)
  giveStylesBack(boxes, styles)
  return { rows, eachFillsTheRow, widths }
}

/**
 * Finds the least width of a box at which a row's controls stand in one row, to the pixel, by halving the span of
 * widths: the controls stand on fewer rows as the box widens.
 *
 * @param reference - The box the stack rule reads.
 * @param members - The row's children in the flow.
 * @param rowWidths - `null` for the controls as they are, or the width each takes in one row.
 * @returns The width in px, or `null` where no width up to 4,000px stands them in one row or a width hides them.
 */
function leastOneRowWidthOf(
  reference: HTMLElement,
  members: Element[],
  rowWidths: readonly number[] | null,
): number | null {
  let narrow = 0
  let wide = 4000
  // A row that no width holds in one row has no stack point to read
  if (layoutAtWidth(reference, members, wide, rowWidths).rows !== 1) {
    return null
  }
  // Each step halves the span between a width too narrow and a width that holds one row
  while (wide - narrow > 1) {
    const middle = Math.floor((narrow + wide) / 2)
    const { rows } = layoutAtWidth(reference, members, middle, rowWidths)
    // A width that hides the row says nothing of its stack point
    if (rows === 0) {
      return null
    }
    // A width that holds one row is wide enough, and the span narrows from above
    if (rows === 1) {
      wide = middle
    } else {
      narrow = middle
    }
  }
  return wide
}

/**
 * Finds the rows of controls whose stack point does not match their own choices, at any width and not only at the
 * widths the page is opened at (issue #580). The stack point of a row is the least width at which its controls stand in
 * one row; one row of them as they are laid out at their own width needs a width of its own. A stack point more than
 * 4px above that width stands the row in a column where one row fits: the gap choices of the sidebar layout stood in a
 * column with 3px to spare in the stage at 768px, under a stack point written as one row of them and 8px. A stack point
 * under it leaves the row two and one, or three and two, between the two widths: the choices take their own width
 * there, and they do not fit one row. The stack point is one row of the choices as the widest engine lays them out, and
 * 2px; the three engines lay one row out within 1px of each other, so 4px holds it in each (`DESIGN.md`, "A set of
 * equal choices or equal cards stands in one row or in one column").
 *
 * @returns One line for each row, none for a page whose rows stack where one row of their choices stops fitting.
 *
 * @example
 * ```ts
 * await fromPage(page, readStackPointFaults) // => ['3 choices in div.row.gap stand in a column below 305px, though one row of them fits from 296px']
 * ```
 */
export function readStackPointFaults(): string[] {
  return wrappingRows()
    .filter(({ row, members }) => takesTheStackRuleAtSomeWidth(row, members))
    .flatMap(({ row, members }) => stackPointFaultsOf(row, members))
}

/**
 * Measures the width each control of a row takes in one row, where the rule has room and the control is kept from
 * growing: its own width, or the rule's floor of 44px. {@link stackPointFaultsOf} lays the controls out at these widths
 * to tell where one row of them fits.
 *
 * @param reference - The box the stack rule reads, from {@link stackReferenceOf}.
 * @param members - The row's children in the flow.
 * @returns The width of each control in one row, in px.
 */
function rowWidthsOf(
  reference: HTMLElement,
  members: Element[],
): readonly number[] {
  const memberStyles = members.map((member) => member.getAttribute('style'))
  // Each control kept from growing for the moment of the measure
  for (const member of members) {
    // Only an HTML element takes a style
    if (member instanceof HTMLElement) {
      member.style.setProperty('flex-grow', '0', 'important')
    }
  }
  const { widths } = layoutAtWidth(reference, members, 4000, null)
  giveStylesBack(members, memberStyles)
  return widths
}

/**
 * Finds the faults of one row's stack point ({@link readStackPointFaults}): a stack point more than 4px above the width
 * one row of its choices needs, and a row that stands at its choices' own widths just under its stack point.
 *
 * @param row - A row of controls that takes the stack rule at some width.
 * @param members - Its children in the flow.
 * @returns One line for each fault, none for a row whose stack point matches its choices.
 */
function stackPointFaultsOf(row: HTMLElement, members: Element[]): string[] {
  const slackPx = 4
  const reference = stackReferenceOf(row, members)
  const stackPoint = leastOneRowWidthOf(reference, members, null)
  const fits = leastOneRowWidthOf(
    reference,
    members,
    rowWidthsOf(reference, members),
  )
  // A row that some width hides, or that no width holds in one row, has no stack point to compare
  if (stackPoint === null || fits === null) {
    return []
  }
  const count = String(members.length)
  const name = nameOf(row)
  const below = layoutAtWidth(reference, members, stackPoint - 1, null)
  return [
    // A stack point well above the width one row needs stands the row in a column where it fits
    ...(stackPoint - fits > slackPx
      ? [
          `${count} choices in ${name} stand in a column below ${String(stackPoint)}px, though one row of them fits from ${String(fits)}px`,
        ]
      : []),
    // Just under the stack point the rule stands the row in one column of choices as wide as it; a row that wraps at
    // its choices' own widths there has a stack point under one row of them
    ...(below.rows !== members.length || !below.eachFillsTheRow
      ? [
          `${count} choices in ${name} stand on ${String(below.rows)} rows at their own widths just below their stack point of ${String(stackPoint)}px, where the rule should stand them in one column`,
        ]
      : []),
  ]
}

/**
 * Tells whether the words of a column of choices start at one place, nearer each choice's start than its end: the look
 * {@link readStackedLooks} holds a stacked row to. Words of different widths that start at one place are at the start
 * whatever room is left after them (a mark before the words of the widest choice leaves less after them than before);
 * words of one width (`1`, `2`, `3`) are also held nearer the start than the end, which centred words are not.
 *
 * @param starts - For each choice, the room before its words, the room after them and their width, in px (the room is
 * infinite for a choice with no words, a star or a swatch).
 * @returns Whether the words stand at the start, true for choices with no words.
 */
function wordsStandAtTheStart(
  starts: readonly {
    readonly before: number
    readonly after: number
    readonly words: number
  }[],
): boolean {
  // A choice with no words (a star, a swatch) has no place where its words start
  const worded = starts.filter((start) => Number.isFinite(start.before))
  const befores = worded.map((start) => start.before)
  const widths = worded.map((start) => start.words)
  const isOnePlace = Math.max(...befores) - Math.min(...befores) <= 2
  const isOneWidth = Math.max(...widths) - Math.min(...widths) <= 2
  return (
    worded.length === 0 ||
    (isOnePlace &&
      (!isOneWidth || worded.every((start) => start.before <= start.after + 1)))
  )
}

/**
 * Finds the rows of choices that stand in a column and do not take its one look (issue #580): each choice as wide as
 * the column, and its mark and its words at its start, so that the marks and the first letters stand under one another
 * as in a list. A stacked row took four looks across the specimens (bars with their words centred, bars with their
 * words at the start, capsules, two by two), and the shared choice switch (`specimens/shared/RadioRow.tsx`) stood its
 * stacked choices at their own widths. A choice is a check box or a radio with its label, a tab, a radio button or a
 * button that holds a state. A row is stacked when it stands one choice to a line, whatever put it there: the stack
 * rule, a column direction, or choices that each wrap on their own in a narrow window, which stood thirteen rows one
 * choice to a line at the choices' own widths with their words centred, a column that nothing stacked (#597).
 *
 * @returns One line for each stacked row, none for a page whose stacked rows all look alike.
 *
 * @example
 * ```ts
 * await fromPage(page, readStackedLooks) // => ['3 choices in div.row stand in a column with their words centred']
 * ```
 */
export function readStackedLooks(): string[] {
  const choiceSelector =
    'label:has(> input[type="radio"], > input[type="checkbox"]), [role="radio"], [role="tab"], [aria-pressed]'
  const lines: string[] = []
  // Each wrapping flex box of the page, whose children may be choices
  for (const { row, style, members } of wrappingRows()) {
    const isStacked =
      members.length >= 2 &&
      members.every((member) => member.matches(choiceSelector)) &&
      rowsOfMembers(members).length === members.length
    // A row that stands in one row, or in rows of more than one choice, is left to the other reads
    if (!isStacked) {
      continue
    }
    const inner =
      row.clientWidth -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight)
    const starts = members.map((member) => {
      const box = member.getBoundingClientRect()
      const walker = document.createTreeWalker(member, NodeFilter.SHOW_TEXT)
      let left = Number.POSITIVE_INFINITY
      let right = Number.NEGATIVE_INFINITY
      // Each text of the choice that shows a letter
      for (
        let node = walker.nextNode();
        node !== null;
        node = walker.nextNode()
      ) {
        // A text of spaces alone shows nothing
        if ((node.textContent ?? '').trim() === '') {
          continue
        }
        const range = document.createRange()
        range.selectNodeContents(node)
        // Each box of the text's lines
        for (const rect of range.getClientRects()) {
          left = Math.min(left, rect.left)
          right = Math.max(right, rect.right)
        }
      }
      return {
        before: left - box.left,
        after: box.right - right,
        words: right - left,
      }
    })
    const count = String(members.length)
    const name = nameOf(row)
    // A choice narrower than the column stands at its own width
    if (
      members.some((member) => member.getBoundingClientRect().width < inner - 1)
    ) {
      lines.push(
        `${count} choices in ${name} stand in a column, not each as wide as it`,
      )
    }
    // Words that start at different places, or nearer the end, are centred or set at the end
    if (!wordsStandAtTheStart(starts)) {
      lines.push(
        `${count} choices in ${name} stand in a column with their words centred`,
      )
    }
  }
  return lines
}

/**
 * Tells whether an element is a card that a set may hold: a box in the flow that a grid or a flex box places, no control
 * (a button, a link, a label, a choice: the sets of choices have their own read), not left out of the fit measure, no part
 * of a picture, and not placed by hand (`data-placed-by-hand` on the parent that places it: the boxes of a diagram). It
 * need not be drawn: three gauges, three figures or three list items that stand two and one are as lone as three drawn
 * cards (the visual scan of version 1, round 2: `v1-scan-S02-6`).
 *
 * @param cell - An element of the page.
 * @returns Whether the element is a card of a set.
 */
function isCardOfASet(cell: Element): boolean {
  const controlSelector =
    'button, a[href], label, summary, input, select, textarea, [role="radio"], [role="tab"], [role="option"], [aria-pressed]'
  const parent = cell.parentElement
  const display = parent === null ? '' : getComputedStyle(parent).display
  const isPlaced = display.includes('grid') || display.includes('flex')
  const { position } = getComputedStyle(cell)
  // A box in a grid or a flex box that no control, no hand and no picture explains
  return (
    isPlaced &&
    position !== 'absolute' &&
    position !== 'fixed' &&
    !cell.matches(controlSelector) &&
    parent?.hasAttribute('data-placed-by-hand') !== true &&
    cell.closest('svg, [aria-hidden="true"], [role="img"]') === null &&
    !isLeftOutOfFit(cell)
  )
}

/**
 * Groups the cards of one parent by width: cards within 2px of each other are as wide as each other.
 *
 * @param cards - The cards of one parent.
 * @returns The groups of equal width, widest first.
 */
function groupsOfEqualWidth(cards: Element[]): Element[][] {
  const sorted = cards.toSorted(
    (first, second) =>
      second.getBoundingClientRect().width -
      first.getBoundingClientRect().width,
  )
  const groups: Element[][] = []
  // Each card joins the group whose widest card it matches, or starts one
  for (const card of sorted) {
    const group = groups.find(
      (candidate) =>
        Math.abs(
          (candidate[0]?.getBoundingClientRect().width ?? 0) -
            card.getBoundingClientRect().width,
        ) <= 2,
    )
    // A card as wide as a group's first joins it
    if (group === undefined) {
      groups.push([card])
    } else {
      group.push(card)
    }
  }
  return groups
}

/**
 * Lists the sets of equal cards of the page: the boxes in the flow that share a grid or a flex box and are as wide as
 * each other, three or more of them (a set of equal cards, such as the three angles of the linear gradient, the four
 * directions of the chevron, the three gutters beside a wide card, or a grid of five or more state cells; issue #341).
 * A parent that holds cards of other widths as well keeps the set of each width: a wide card beside three or five
 * narrow ones no longer hides that the narrow ones leave one card alone on the last row.
 *
 * @returns The sets, each with its parent. A group of fewer than three equal cards is left out.
 */
function cardSets(): EqualSet[] {
  const byParent = new Map<Element, Element[]>()
  // Each element of the body that is a card joins the cards of its parent
  for (const cell of document.body.querySelectorAll('*')) {
    const parent = cell.parentElement
    const isShown = cell.getBoundingClientRect().width > 0 && !isHidden(cell)
    // A shown card that a grid or a flex box places
    if (parent !== null && isShown && isCardOfASet(cell)) {
      byParent.set(parent, [...(byParent.get(parent) ?? []), cell])
    }
  }
  // Equal cards only: each width of a parent is a set of its own, three or more cards
  return Array.from(byParent).flatMap(([parent, cards]) =>
    groupsOfEqualWidth(cards)
      .filter((group) => group.length >= 3)
      .map((members) => ({ parent, members })),
  )
}

/**
 * Finds the sets of equal cards that leave one card alone on a row while another row holds more: the three angles of the
 * linear gradient that stand as two and one at 1280px, the four directions of the chevron that stand as three and one
 * (the visual scan of production, finding `v1-scan-P01-10`, the class of `pr235-mi-3`), and the three states that stand
 * two and one over a card as wide as the row (`v1-scan-S03-2`). A set of equal cards stands in one row, in one column, or
 * in a count of columns that divides it.
 *
 * @returns One line for each set, none for a page whose cards never stand one alone.
 *
 * @example
 * ```ts
 * await fromPage(page, readLoneCards) // => ['3 cards in div.grid stand 2 and 1 on 2 rows']
 * ```
 */
export function readLoneCards(): string[] {
  return cardSets()
    .map((set) => loneMemberOf(set, 'cards'))
    .filter((fault) => fault !== null)
}

/**
 * Tells the kind of a box of a key of states: its tag and its class list, the classes that hold a state on left out, so
 * that `btn` and `btn is-hover` are one kind.
 *
 * @param box - A box that holds, or is, a held copy of a state.
 * @returns A key that two boxes of one kind share.
 */
function kindOfStateBox(box: Element): string {
  const held = /^is-(?:hover|hovered|focus|active|pressed|press|drag)$/u
  const names = Array.from(box.classList).filter((name) => !held.test(name))
  return `${box.localName}.${names.toSorted().join('.')}`
}

/**
 * Lists a box with the boxes of its kind ({@link kindOfStateBox}) that stand beside it in a row of their parent.
 *
 * @param box - The copy of a state, or one of the boxes that hold it.
 * @returns The box's parent and the boxes of its kind there, the box among them.
 */
function boxesOfItsKind(box: Element): EqualSet {
  const parent = box.parentElement ?? box
  const kind = kindOfStateBox(box)
  const members = Array.from(parent.children).filter(
    (sibling) => kindOfStateBox(sibling) === kind && isInARow(sibling),
  )
  return { parent, members }
}

/**
 * Finds the set of states a held copy stands in: the copy itself or one of its two nearest boxes, the nearest whose
 * parent holds three or more boxes of its kind in a row.
 *
 * @param copy - A copy of a state held on by a class.
 * @returns The set, or none for a copy that stands in no row of three states.
 */
function stateSetOf(copy: Element): EqualSet | null {
  const boxes = [
    copy,
    copy.parentElement,
    copy.parentElement?.parentElement,
  ].filter((box) => box instanceof Element)
  return (
    boxes.map(boxesOfItsKind).find((set) => set.members.length >= 3) ?? null
  )
}

/**
 * Finds the keys of states that leave one state alone on a row while another row holds more: the boxes of one kind that
 * stand beside a copy of a state held on by a class (`is-hover`, `is-focus`, `is-active`), whatever their widths. Each
 * box of a key is as wide as its own note ("Rest", "Hover held", "Press held"), so the sets of equal cards
 * ({@link readLoneCards}), which count cards of one width, never held the four states of the activity rings' Pressable
 * card, which stood three and one at 342 and 390px (`v1-vl-12`; `DESIGN.md`, "State key").
 *
 * @returns One line for each key, none for a page whose states never stand one alone.
 *
 * @example
 * ```ts
 * await fromPage(page, readLoneStates) // => ['4 states in div.row.four stand 3 and 1 on 2 rows']
 * ```
 */
export function readLoneStates(): string[] {
  const selector =
    '.is-hover, .is-hovered, .is-focus, .is-active, .is-pressed, .is-press, .is-drag'
  const lines = Array.from(document.body.querySelectorAll(selector))
    .map(stateSetOf)
    .filter((set) => set !== null)
    .map((set) => loneMemberOf(set, 'states'))
    .filter((fault) => fault !== null)
  // A key that several of its copies find is one fault
  return Array.from(new Set(lines))
}

/**
 * Words the fault of a field that cuts its own placeholder. The engine lays the placeholder's words out as a value in the
 * field's real box for a moment, beside whatever else the field draws inside it (the arrow of a suggestion list takes
 * room at the end in Chromium), and puts the value back with no event fired.
 *
 * @param field - A field that shows its placeholder.
 * @returns The line of the fault, none when the placeholder shows whole or an ellipsis says that it goes on.
 */
function cutPlaceholderOf(field: HTMLInputElement): string | null {
  const { value } = field
  field.value = field.placeholder
  const hidden = field.scrollWidth - field.clientWidth
  field.value = value
  return hidden > 1 && getComputedStyle(field).textOverflow !== 'ellipsis'
    ? `the placeholder "${field.placeholder.slice(0, 32)}" of ${nameOf(field)} is cut by its field: ${String(hidden)}px of it is hidden`
    : null
}

/**
 * Finds the fields that cut their placeholder in the middle of a word: the search field's "Invoice, client or number"
 * lost its last letters in the phone's 342px stage, and in Chromium in the 704px stage of a tablet, where the arrow of
 * its suggestion list took room (#934). The lines of the page do not hold a placeholder, so {@link readFitFaults} never
 * reads one.
 *
 * @returns One line for each field that cuts its placeholder, none for a page whose hints show whole.
 *
 * @example
 * ```ts
 * await fromPage(page, readCutPlaceholders) // => ['the placeholder "Invoice, client or number" of input is cut by its field: 12px of it is hidden']
 * ```
 */
export function readCutPlaceholders(): string[] {
  const fields = document.body.querySelectorAll('input:placeholder-shown')
  return Array.from(fields)
    .filter(
      (field): field is HTMLInputElement =>
        field instanceof HTMLInputElement && !isLeftOutOfFit(field),
    )
    .map(cutPlaceholderOf)
    .filter((fault) => fault !== null)
}

/** Every function that a read needs in the page: {@link fromPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  nameOf,
  isPainted,
  hasEdgesOnBothSides,
  isDrawn,
  isClippedToNothing,
  isHidden,
  isLeftOutOfFit,
  saysItIsCut,
  ancestorsOf,
  isOwnPlace,
  containingBlockOf,
  clippedBy,
  spanCutBy,
  cardOf,
  readSeen,
  faultOfSeen,
  sideCutFault,
  downCutFault,
  pastCardFault,
  letterRoomOf,
  faultsOfTextNode,
  readLineFaults,
  faultOfControl,
  readControlFaults,
  readFitFaults,
  isDrawnBoxInFlow,
  isCardOfARow,
  emptyRoomOf,
  readStretchedCells,
  countLines,
  isOnManyLines,
  shownTextNodes,
  brokenFiguresOf,
  isShortCodeInLine,
  contentWidthOf,
  oneLineWidthOf,
  brokenCodeOf,
  readBrokenFigures,
  holdFoldsStill,
  readInEachDisclosure,
  asksForBrokenWords,
  isWordBroken,
  lineStarterOf,
  isNameAlone,
  brokenWordsOf,
  pseudoWordsOf,
  standInsFor,
  readPseudoWordFaults,
  readWordFaults,
  readBrokenWords,
  isCodeText,
  lineRoomOf,
  brokenCodeTokensOf,
  readCodeTokenFaults,
  readBrokenCodeTokens,
  brokenWordsMatching,
  brokenFunctionNamesOf,
  readFunctionNameFaults,
  readBrokenFunctionNames,
  blockWordsOf,
  brokenHyphenatedWordsOf,
  readHyphenatedWordBreaks,
  readBrokenHyphenatedWords,
  isShownControl,
  isButtonLink,
  shownButtons,
  lineHolderOf,
  brokenLabelOf,
  readLabelFaults,
  readBrokenLabels,
  isInARow,
  lookOfControl,
  choicesByParent,
  plainControlsByLook,
  choiceSets,
  rowsOfMembers,
  fillsItsRow,
  loneMemberOf,
  readLoneChoices,
  giveStylesBack,
  wrappingRows,
  takesTheStackRule,
  roomOf,
  oneRowWidthOf,
  readStackedChoices,
  takesTheStackRuleAtSomeWidth,
  stackReferenceOf,
  layoutAtWidth,
  leastOneRowWidthOf,
  rowWidthsOf,
  stackPointFaultsOf,
  readStackPointFaults,
  wordsStandAtTheStart,
  readStackedLooks,
  isCardOfASet,
  groupsOfEqualWidth,
  cardSets,
  readLoneCards,
  kindOfStateBox,
  boxesOfItsKind,
  stateSetOf,
  readLoneStates,
  cutPlaceholderOf,
  readCutPlaceholders,
]

/**
 * Runs one of the reads of this file in a page: the source of every function of the file goes to the page, and the read
 * is called there. The page needs no copy of the file: a function declaration carries its own name and its body.
 *
 * Called by `tests/site/specimen-fit.spec.ts` at each window width.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param read - One of {@link readFitFaults}, {@link readStretchedCells}, {@link readBrokenFigures},
 * {@link readBrokenWords}, {@link readBrokenCodeTokens}, {@link readBrokenLabels}, {@link readLoneChoices},
 * {@link readStackedChoices}, {@link readStackPointFaults}, {@link readStackedLooks}, {@link readLoneCards},
 * {@link readCutPlaceholders} and {@link readBrokenHyphenatedWords}.
 * @returns What the read returns in the page: one line for each fault.
 *
 * @example
 * ```ts
 * await fromPage(page, readFitFaults) // => []
 * ```
 */
export async function fromPage(
  page: Page,
  read: () => string[],
): Promise<string[]> {
  const sources = PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')
  return page.evaluate(
    `(() => {\nconst LETTER_ROOM_TOP_SHARE = ${String(LETTER_ROOM_TOP_SHARE)}\nconst LETTER_ROOM_BOTTOM_SHARE = ${String(LETTER_ROOM_BOTTOM_SHARE)}\n${sources}\nreturn ${read.name}()\n})()`,
  )
}
