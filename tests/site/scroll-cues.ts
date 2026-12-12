import type { Page } from '@playwright/test'

import { runInPage } from './run-in-page.ts'

/**
 * The read of the scroll areas of a specimen page and what each shows of more beyond its edge (`DESIGN.md`, "Specimens: feedback,
 * motion and states", the rule "A scroll area shows that more lies beyond its edge"). It runs in the browser's page and
 * returns one line for each scroll area that gives no sign: {@link readAreasWithNoCue}.
 *
 * A read is a set of small function declarations that use nothing outside themselves but one another: {@link fromPage}
 * sends the source of every one of them to the page and calls the read there.
 */

/** How far an item must lie on each side of the edge to count as cut by it: a sliver is no item half seen. */
const CUT_MARGIN_PX = 6

/** The share of what an area scrolls that a box may fill and still be an item of it: a wrapper that fills it is none. */
const WHOLE_CONTENT_SHARE = 0.9

/**
 * Names an element for a line to read: its tag, its id and its first classes.
 *
 * @param element - An element of the page.
 * @returns For example `div#bv-region.track`.
 */
function nameOf(element: Element): string {
  const id = element.id === '' ? '' : `#${element.id}`
  return `${element.localName}${id}${Array.from(element.classList)
    .slice(0, 2)
    .map((name) => `.${name}`)
    .join('')}`
}

/**
 * Tells whether a box is an area that a reader operates as a part of the page: it is drawn, no picture or inert box holds it,
 * and it is not the specimen's `main` that fills the window (the stage says "more below" of the window, and a picture is not
 * operated).
 *
 * @param element - An element of the page.
 * @returns Whether the box is drawn and operated, and not the window's own scroller.
 */
function isOperatedArea(element: Element): boolean {
  const box = element.getBoundingClientRect()
  const isWindowHigh =
    element.localName === 'main' && box.height >= window.innerHeight - 2
  return (
    box.width > 0 &&
    !isWindowHigh &&
    element.checkVisibility() &&
    element.closest('[aria-hidden="true"], [inert]') === null
  )
}

/**
 * Tells whether a box lets a reader move its content along an axis: its content is wider or taller than it by more than
 * a sliver ({@link CUT_MARGIN_PX}: a box that scrolls 2px for the bar under a tab holds nothing more to show) and its
 * overflow is `auto` or `scroll`.
 *
 * @param element - An element of the page.
 * @param axis - The axis to ask about.
 * @returns Whether the box scrolls along the axis.
 */
function scrollsAlong(element: Element, axis: 'x' | 'y'): boolean {
  const style = getComputedStyle(element)
  const overflow = axis === 'x' ? style.overflowX : style.overflowY
  const isMore =
    axis === 'x'
      ? element.scrollWidth > element.clientWidth + CUT_MARGIN_PX
      : element.scrollHeight > element.clientHeight + CUT_MARGIN_PX
  return /auto|scroll/u.test(overflow) && isMore
}

/**
 * Tells which way an area scrolls, if it is one: a box that a reader operates and whose content is wider or taller than it.
 *
 * @param element - An element of the page.
 * @returns `x` or `y` for the axis it scrolls on, `null` for a box that does not scroll as an area of the page.
 */
function axisOfScrollArea(element: Element): 'x' | 'y' | null {
  // A box a reader cannot move, the window's own and a picture are no area of the page
  if (!isOperatedArea(element)) {
    return null
  }
  // A box that moves sideways is an area of that axis, else one that moves downwards is
  if (scrollsAlong(element, 'x')) {
    return 'x'
  }
  return scrollsAlong(element, 'y') ? 'y' : null
}

/**
 * Tells whether a colour paints anything visible: not transparent and not alpha 0.
 *
 * @param colour - A computed CSS colour string.
 * @returns Whether the colour is visible.
 */
function isPaintedColour(colour: string): boolean {
  return (
    colour !== 'transparent' &&
    !/^rgba\([^)]*,\s*0\)$/u.test(colour) &&
    !/\/\s*0(?:\.0+)?\s*\)$/u.test(colour)
  )
}

/**
 * Finds the visible far edge of a scroll area: its own edge, or the top of a sticky footer pinned to the foot of a
 * vertical scroller (content scrolls behind that footer, so its top is the edge the reader sees).
 *
 * @param area - A scroll area.
 * @param axis - The axis it scrolls on.
 * @returns The edge coordinate in viewport pixels.
 */
function visibleEndOf(area: Element, axis: 'x' | 'y'): number {
  const areaBox = area.getBoundingClientRect()
  let end = axis === 'x' ? areaBox.right : areaBox.bottom
  // Only vertical scrollers have a sticky footer pinned along their foot
  if (axis === 'y') {
    // Check each descendant for a footer stuck to the scroller's lower edge
    for (const child of area.querySelectorAll('*')) {
      const style = getComputedStyle(child)
      // A sticky bar resting on the bottom of the area moves the visible scroll edge up to its top
      if (style.position === 'sticky' && style.bottom !== 'auto') {
        const box = child.getBoundingClientRect()
        // Ignore collapsed bars or bars that cover the whole scroller
        if (
          box.height > 0 &&
          box.bottom >= areaBox.bottom - 2 &&
          box.top > areaBox.top
        ) {
          end = Math.min(end, box.top)
        }
      }
    }
  }
  return end
}

/**
 * Tells whether an element is a block of wrapped prose (a paragraph, quote, description or caption spanning more than
 * one line) or a plain transparent wrapper around paragraphs: its lines are the units, not the block as a whole, so
 * cutting through a paragraph's lines is no half-seen item (`DESIGN.md`, "A scroll area shows that more lies beyond its
 * edge").
 *
 * @param item - A descendant box inside a vertical scroll area.
 * @param style - Its computed style.
 * @returns Whether the element is a prose text block rather than a distinct card or row item.
 */
function isProseBlock(item: Element, style: CSSStyleDeclaration): boolean {
  const proseTags = ['p', 'blockquote', 'dd', 'figcaption']
  // A prose element whose text wraps across multiple lines is no single item
  if (proseTags.includes(item.localName)) {
    const range = document.createRange()
    range.selectNodeContents(item)
    const lineTops = new Set(
      Array.from(range.getClientRects())
        .filter((rect) => rect.width > 0 && rect.height > 0)
        .map((rect) => Math.round(rect.top / 4)),
    )
    return lineTops.size > 1
  }
  const hasCardLook =
    isPaintedColour(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    parseFloat(style.borderTopWidth) > 0 ||
    parseFloat(style.borderBottomWidth) > 0 ||
    parseFloat(style.borderLeftWidth) > 0
  // A plain wrapper with no ground, picture or border that merely holds prose paragraphs is no distinct item
  return !hasCardLook && item.querySelector('p') !== null
}

/**
 * Tells whether a descendant is ignored by the vertical cut check (sticky footers pinned to the foot of the scroller or
 * multi-line blocks of prose whose own lines are the units).
 *
 * @param item - A descendant box inside the scroll area.
 * @param style - Its computed style.
 * @param axis - The axis the area scrolls on.
 * @returns Whether to skip the element when looking for cut items.
 */
function isIgnoredCutCandidate(
  item: Element,
  style: CSSStyleDeclaration,
  axis: 'x' | 'y',
): boolean {
  // Only vertical scrollers exclude sticky footers and wrapped prose blocks
  if (axis !== 'y') {
    return false
  }
  const isStickyFooter = style.position === 'sticky' && style.bottom !== 'auto'
  return isStickyFooter || isProseBlock(item, style)
}

/**
 * Tells whether a box is drawn as a box across the edge that cuts it: a ground or a picture of its own, or the two edges
 * that run across the cut (a card's top and bottom edges where a sideways edge cuts it, its two sides where a foot cuts
 * it), so that a reader sees a box that goes on past the edge. A rule along one side (a table's row line) says nothing:
 * it runs to the edge whether more lies past it or not.
 *
 * @param style - The box's computed style.
 * @param axis - The axis its area scrolls on.
 * @returns Whether the box itself is drawn across the cut.
 */
function isDrawnAcrossCut(
  style: CSSStyleDeclaration,
  axis: 'x' | 'y',
): boolean {
  const sides = axis === 'x' ? ['top', 'bottom'] : ['left', 'right']
  return (
    isPaintedColour(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    sides.every(
      (side) =>
        parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
        !['none', 'hidden'].includes(
          style.getPropertyValue(`border-${side}-style`),
        ),
    )
  )
}

/**
 * Tells whether a reader sees a text: it is shown, and no box clips it to nothing (the words kept for a screen reader,
 * which a range still measures at their whole width: the comparison table's "Not included" under its marks).
 *
 * @param holder - The element that holds the text.
 * @returns Whether the text is drawn for the eye.
 */
function isTextSeen(holder: Element): boolean {
  // Up the chain of boxes: one clipped to nothing hides the text
  for (
    let box: Element | null = holder;
    box !== null;
    box = box.parentElement
  ) {
    const { clip, clipPath } = getComputedStyle(box)
    // A box clipped to nothing is text kept for a screen reader
    if (clip !== 'auto' || /inset\((?:50|100)%/u.test(clipPath)) {
      return false
    }
  }
  return holder.checkVisibility({
    checkOpacity: true,
    checkVisibilityCSS: true,
  })
}

/**
 * Measures how far along the axis what a box draws for the eye reaches: its words that are no code and that a reader
 * sees ({@link isTextSeen}), and its pictures and controls. A line of code cut through its letters says nothing (the
 * diff's "nextDela"). The edge cuts an item where these cross it, not where only its blank end does (the data grid's
 * Shelf column, cut after its short values; the comparison table's Starter column, cut past its marks in the stage's
 * 342px window, with the plans after it wholly hidden).
 *
 * @param item - A box of the area.
 * @param axis - The axis its area scrolls on.
 * @returns The first and the last coordinate its drawn content takes, none for a box with none.
 */
function drawnExtentOf(
  item: Element,
  axis: 'x' | 'y',
): { readonly start: number; readonly finish: number } | null {
  const shown = [...seenWordBoxesOf(item), ...pictureBoxesOf(item)].filter(
    (box) => box.width > 0 && box.height > 0,
  )
  // A box with no words and no picture draws no content of its own
  if (shown.length === 0) {
    return null
  }
  const starts = shown.map((box) => (axis === 'x' ? box.left : box.top))
  const finishes = shown.map((box) => (axis === 'x' ? box.right : box.bottom))
  return { start: Math.min(...starts), finish: Math.max(...finishes) }
}

/**
 * Tells whether a text of a box is words a reader sees: no code, not blank, and not kept for a screen reader.
 *
 * @param node - A text of the box.
 * @returns Whether the text draws words for the eye.
 */
function isSeenWords(node: Node): boolean {
  const holder = node.parentElement
  return (
    holder !== null &&
    holder.closest('code, pre, kbd, samp') === null &&
    !/mono/iu.test(getComputedStyle(holder).fontFamily) &&
    (node.textContent ?? '').trim() !== '' &&
    isTextSeen(holder)
  )
}

/**
 * Lists the boxes of the lines of a box's words that a reader sees ({@link isSeenWords}).
 *
 * @param item - A box of the area.
 * @returns One box for each line of each such text.
 */
function seenWordBoxesOf(item: Element): DOMRect[] {
  const boxes: DOMRect[] = []
  const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT)
  // Each text of the box that a reader sees as words
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    // A line of code, a blank text and a text kept for a screen reader draw nothing that tells an item cut
    if (isSeenWords(node)) {
      const range = document.createRange()
      range.selectNodeContents(node)
      boxes.push(...Array.from(range.getClientRects()))
    }
  }
  return boxes
}

/**
 * Lists the boxes of a box's pictures and controls.
 *
 * @param item - A box of the area.
 * @returns One box for each picture and control inside it.
 */
function pictureBoxesOf(item: Element): DOMRect[] {
  return Array.from(
    item.querySelectorAll(
      'img, svg, video, canvas, input, select, textarea, button',
    ),
    (drawn) => drawn.getBoundingClientRect(),
  )
}

/**
 * Tells whether one descendant box is a drawn item of its own that the visible far edge cuts, signalling more scrolled
 * content beyond the edge: the box is drawn across the cut ({@link isDrawnAcrossCut}) and is no band that runs to the far
 * end of what a sideways area scrolls (a diff's line, a table's row), or its words or its picture cross the edge
 * ({@link drawnExtentOf}).
 *
 * @param item - A descendant box inside the scroll area.
 * @param axis - The axis it scrolls on.
 * @param end - The visible far edge coordinate in viewport pixels.
 * @param contentEnd - The far end of what the area scrolls, in viewport pixels.
 * @param content - Total scroll length along that axis.
 * @returns Whether the descendant is a half-seen item cut by the edge.
 */
function isItemCutByEdge(
  item: Element,
  axis: 'x' | 'y',
  end: number,
  contentEnd: number,
  content: number,
): boolean {
  const style = getComputedStyle(item)
  const box = item.getBoundingClientRect()
  const [start, finish] =
    axis === 'x' ? [box.left, box.right] : [box.top, box.bottom]
  const crosses = (from: number, to: number): boolean =>
    from < end - CUT_MARGIN_PX && to > end + CUT_MARGIN_PX
  // Only a box of its own that the edge crosses can be an item seen half
  if (
    !isItemBox(
      item,
      style,
      axis,
      finish - start < content * WHOLE_CONTENT_SHARE,
    ) ||
    !crosses(start, finish)
  ) {
    return false
  }
  const isBandToTheEnd = axis === 'x' && finish >= contentEnd - CUT_MARGIN_PX
  const drawnExtent = drawnExtentOf(item, axis)
  return (
    (isDrawnAcrossCut(style, axis) && !isBandToTheEnd) ||
    (drawnExtent !== null && crosses(drawnExtent.start, drawnExtent.finish))
  )
}

/**
 * Tells whether a descendant of an area is a box of its own that could be an item: drawn with a size, smaller than what
 * the area scrolls, and no wrapper, inline run, sticky chrome or multi-line block of prose.
 *
 * @param item - A descendant box inside the scroll area.
 * @param style - Its computed style.
 * @param axis - The axis its area scrolls on.
 * @param isDistinct - Whether it is smaller than what the area scrolls.
 * @returns Whether the box may be an item cut by the edge.
 */
function isItemBox(
  item: Element,
  style: CSSStyleDeclaration,
  axis: 'x' | 'y',
  isDistinct: boolean,
): boolean {
  const box = item.getBoundingClientRect()
  return (
    isDistinct &&
    box.width > 0 &&
    box.height > 0 &&
    style.display !== 'inline' &&
    style.display !== 'contents' &&
    !isIgnoredCutCandidate(item, style, axis)
  )
}

/**
 * Tells whether the room of an area moves with something other than its own content: an area, or a box that holds it,
 * placed by an anchor (`position-area`, or a script that names the room the window leaves it: Base UI's
 * `--available-height`), whose room is what the window leaves beside the anchor wherever the reader has scrolled the
 * page (the HUD's settings card, menu and panel, placed by their bar; the Edit menu, which ended through the words of
 * its last row at the stage's foot, #845), or the body of a sheet that rests at more than one height (Base UI's drawer
 * names the height it rests at, `--drawer-snap-point-offset`), whose room is the part of the sheet that shows (the
 * bottom sheet's facts, a strip 24px tall with no sign at its peek height, #852).
 *
 * @param area - A scroll area.
 * @returns Whether the area's height follows where its anchor stands or the height its sheet rests at.
 */
function hasRoomThatMoves(area: Element): boolean {
  const style = getComputedStyle(area)
  // A popup that a script places by its anchor names the room the window leaves it (Base UI's `--available-height`), and
  // a sheet names the height it rests at, which every box inside it inherits
  if (
    style.getPropertyValue('--available-height') !== '' ||
    style.getPropertyValue('--drawer-snap-point-offset') !== ''
  ) {
    return true
  }
  // Up the chain of boxes, the area itself first
  for (let box: Element | null = area; box !== null; box = box.parentElement) {
    const placement = getComputedStyle(box).getPropertyValue('position-area')
    // A box placed in a tile of its anchor's grid
    if (placement !== '' && placement !== 'none') {
      return true
    }
  }
  return false
}

/**
 * Tells whether an item of the area lies across its far edge: it starts inside by a few pixels and ends outside by as
 * many, so that an item is seen half, and more lies beyond. An item is a box of its own (a column, a row, a card, a tab,
 * a single-line list row) and smaller than what the area scrolls, and the edge crosses what it draws: its ground, its
 * edges, its words or its picture. The wrapper that holds it all, a multi-line block of text, a line of code cut through
 * its letters, words kept for a screen reader and a box whose blank end alone the edge cuts say nothing. An item cut by
 * the edge of an area whose room moves says nothing either ({@link hasRoomThatMoves}): at another scroll of the page, or
 * at another height of its sheet, the edge falls between two rows.
 *
 * @param area - A scroll area.
 * @param axis - The axis it scrolls on.
 * @returns Whether an item of the area is cut by the edge.
 */
function hasItemCutByEdge(area: Element, axis: 'x' | 'y'): boolean {
  // Where the area's room follows the page's scroll or its sheet's height, the edge that cuts a row at one falls between
  // two at another
  if (hasRoomThatMoves(area)) {
    return false
  }
  const end = visibleEndOf(area, axis)
  const areaBox = area.getBoundingClientRect()
  const content = axis === 'x' ? area.scrollWidth : area.scrollHeight
  const contentEnd =
    axis === 'x'
      ? areaBox.left + area.clientLeft - area.scrollLeft + content
      : areaBox.top + area.clientTop - area.scrollTop + content
  return Array.from(area.querySelectorAll('*')).some((item) =>
    isItemCutByEdge(item, axis, end, contentEnd, content),
  )
}

/**
 * Tells whether a box draws a fade to its ground that no press reaches: a gradient background on a box that takes no
 * press, which stands in the area, in the box that holds it, or on the `::before` or the `::after` of either.
 *
 * @param area - A scroll area.
 * @returns Whether a fade is drawn over the area's edge.
 */
function hasFadeAtEdge(area: Element): boolean {
  const boxes = [
    area,
    ...area.querySelectorAll('*'),
    ...(area.parentElement?.children ?? []),
    area.parentElement,
  ]
  // The area, what is in it, the box that holds it and its other children, and the two pseudo-elements of each
  return boxes.some((box) =>
    [null, '::before', '::after'].some((pseudo) => {
      const style = getComputedStyle(box ?? area, pseudo)
      const isLayer = box !== area || pseudo !== null
      return (
        isLayer &&
        /gradient/u.test(style.backgroundImage) &&
        style.pointerEvents === 'none'
      )
    }),
  )
}

/**
 * Tells whether an area draws a scroll shadow: a gradient background that moves with the content (`background-attachment:
 * local`) over gradients that stay with the box, so that an edge shows while more waits past it and is covered once the reader
 * has reached it, as the scroll view's `pane-cue` does.
 *
 * @param area - A scroll area.
 * @returns Whether the area's own background is a scroll shadow.
 */
function hasScrollShadow(area: Element): boolean {
  const { backgroundImage, backgroundAttachment } = getComputedStyle(area)
  return (
    /gradient/u.test(backgroundImage) && /local/u.test(backgroundAttachment)
  )
}

/**
 * Tells whether a scroll area says on purpose that it shows no sign: its subject is a box that gives none (a bar that
 * is hidden), and it says so in its markup, `data-no-scroll-cue="<why, in 20 characters or more>"` on the area or a box that
 * holds it.
 *
 * @param area - A scroll area.
 * @returns Whether the area has a reason of 20 characters or more.
 */
function saysItShowsNoCue(area: Element): boolean {
  const reason = area.closest('[data-no-scroll-cue]')
  return (reason?.getAttribute('data-no-scroll-cue') ?? '').length >= 20
}

/**
 * Tells whether a scroll area shows that more lies beyond its edge: an item cut by the edge, a fade at the edge, a scroll shadow, or a mask
 * that fades it. A scroll bar is no sign, since a phone draws none until the reader scrolls.
 *
 * @param area - A scroll area.
 * @param axis - The axis it scrolls on.
 * @returns Whether a reader of a touch screen sees that there is more.
 */
function showsThereIsMore(area: Element, axis: 'x' | 'y'): boolean {
  const { maskImage, webkitMaskImage } = getComputedStyle(area)
  return (
    maskImage !== 'none' ||
    webkitMaskImage !== 'none' ||
    hasItemCutByEdge(area, axis) ||
    hasScrollShadow(area) ||
    hasFadeAtEdge(area)
  )
}

/**
 * Finds the scroll areas of the page as it stands that give no sign of more beyond their edge: a table that ends flush at a
 * column, a box that shows three whole rows, a code block that stops mid-line with no fade (the visual scan of production,
 * findings `v1-scan-S04-11` and #249: 24 regions at 390px, 23 of them with no sign of the kind the blame view gives).
 * A reader on a touch screen sees no scroll bar until they scroll, so the area itself says it holds more.
 *
 * @returns One line for each scroll area with no sign, none for a page whose areas all show that there is more.
 */
function readAreasInOpenState(): string[] {
  return Array.from(document.body.querySelectorAll('*'))
    .map((area) => ({ area, axis: axisOfScrollArea(area) }))
    .filter(
      ({ area, axis }) =>
        axis !== null &&
        !saysItShowsNoCue(area) &&
        !showsThereIsMore(area, axis),
    )
    .map(
      ({ area, axis }) =>
        `${nameOf(area)} scrolls ${axis === 'x' ? 'sideways' : 'downwards'} and shows no sign of more`,
    )
}

/**
 * Finds the scroll areas of a specimen page that give no sign of more beyond their edge, on the page as it arrives and
 * in each popover that arrives closed, opened in turn: a HUD's settings card, menu and panel open over the page on a
 * press and scroll inside themselves where the window is short, and a read of the page as it arrives never met them
 * (#662). Each popover is closed again once it is read, and one open on arrival that it closed is opened again, so the
 * page is left as it was.
 *
 * @returns One line for each scroll area with no sign, each once, none for a page whose areas all show that there is more.
 *
 * @example
 * ```ts
 * await fromPage(page) // => ['div.scroll scrolls sideways and shows no sign of more']
 * ```
 */
export function readAreasWithNoCue(): string[] {
  const lines = new Set(readAreasInOpenState())
  const popovers = Array.from(
    document.body.querySelectorAll('[popover]'),
  ).filter(
    (popover): popover is HTMLElement =>
      popover instanceof HTMLElement &&
      popover.closest('[aria-hidden="true"], [inert]') === null,
  )
  const openOnArrival = popovers.filter((popover) =>
    popover.matches(':popover-open'),
  )
  // Each popover that arrives closed is opened alone, read, and closed again
  for (const popover of popovers.filter(
    (one) => !openOnArrival.includes(one),
  )) {
    popover.showPopover()
    readAreasInOpenState().forEach((line) => lines.add(line))
    popover.hidePopover()
    // A popover open on arrival that the one just opened closed (an automatic one) is opened again
    for (const arrived of openOnArrival.filter(
      (one) => !one.matches(':popover-open'),
    )) {
      arrived.showPopover()
    }
  }
  return Array.from(lines)
}

/** Every function that the read needs in the page: {@link fromPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  nameOf,
  isOperatedArea,
  scrollsAlong,
  axisOfScrollArea,
  isPaintedColour,
  visibleEndOf,
  isProseBlock,
  isIgnoredCutCandidate,
  isDrawnAcrossCut,
  isTextSeen,
  isSeenWords,
  seenWordBoxesOf,
  pictureBoxesOf,
  drawnExtentOf,
  isItemBox,
  isItemCutByEdge,
  hasRoomThatMoves,
  hasItemCutByEdge,
  hasFadeAtEdge,
  hasScrollShadow,
  saysItShowsNoCue,
  showsThereIsMore,
  readAreasInOpenState,
  readAreasWithNoCue,
]

/**
 * Runs {@link readAreasWithNoCue} in a page: the source of every function of this file goes to the page, and the read is
 * called there. The constants {@link CUT_MARGIN_PX} and {@link WHOLE_CONTENT_SHARE} go with them.
 *
 * Called by `tests/site/specimen-scroll-cues.spec.ts` for every specimen page.
 *
 * @param page - The browser's page, with a specimen on it.
 * @returns What the read returns in the page: one line for each scroll area with no sign of more.
 *
 * @example
 * ```ts
 * await fromPage(page) // => []
 * ```
 */
export async function fromPage(page: Page): Promise<string[]> {
  return runInPage<string[]>(
    page,
    PAGE_FUNCTIONS,
    'readAreasWithNoCue',
    `const CUT_MARGIN_PX = ${String(CUT_MARGIN_PX)}\nconst WHOLE_CONTENT_SHARE = ${String(WHOLE_CONTENT_SHARE)}`,
  )
}
