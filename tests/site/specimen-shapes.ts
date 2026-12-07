import type { Page } from '@playwright/test'

import {
  isClippedToNothing,
  isHidden,
  isPainted,
  nameOf,
} from './specimen-fit.ts'

/**
 * The reads of the shapes of a specimen: how round a surface is beside the surface that holds it, and whether a disclosure
 * draws a marker that differs between its two states (`DESIGN.md`, "Sizes, states and words in a specimen", the rules "A box
 * inside a rounded box takes the outer radius minus the distance between their edges" and "A disclosure shows whether it
 * is open or closed by a drawn marker"). Each read runs in the browser's page: {@link readShapeFaults} and
 * {@link readDisclosureFaults}.
 *
 * Like the reads of `specimen-fit.ts`, a read is a set of small function declarations that use nothing outside themselves
 * but one another, and {@link shapesFromPage} sends the source of every one of them to the page.
 */

/** What {@link readShapeFaults} found on a page: how many surfaces it compared and the lines of the ones that break the rule. */
export interface ShapeReading {
  /** How many surfaces stood inside a rounded surface and were compared with it. */
  readonly compared: number
  /** One line for each surface that is as round as, or rounder than, its holder allows. */
  readonly faults: string[]
}

/** What {@link readDisclosureFaults} found on a page: how many summaries it read and the lines of the ones that draw no marker. */
export interface DisclosureReading {
  /** How many summaries were shown and read. */
  readonly shown: number
  /** One line for each summary whose marker is missing, is a character, is the same open and closed, or turns under reduced motion. */
  readonly faults: string[]
}

/** One thing that a summary draws as its marker: what it is, where it stands and how it looks in one state. */
interface MarkerPart {
  /** `triangle` (the browser's own), `svg`, `drawn` (borders or a ground, in a box or a pseudo-element) or `character`. */
  readonly kind: string
  /** The element or pseudo-element that draws it, named for a line to read. */
  readonly where: string
  /** Everything of its shape that a state can change; colours are left out, since a colour alone is no marker. */
  readonly look: string
  /** Whether it eases under a reader's reduced-motion setting, which a marker must not. */
  readonly turns: boolean
}

/**
 * Tells whether one side of a box has a border that is drawn: a width, a style and a colour that paints.
 *
 * @param style - The box's computed style.
 * @param side - `top`, `right`, `bottom` or `left`.
 * @returns Whether that side's border shows.
 */
function isBorderSideDrawn(style: CSSStyleDeclaration, side: string): boolean {
  return (
    parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0 &&
    !['none', 'hidden'].includes(
      style.getPropertyValue(`border-${side}-style`),
    ) &&
    isPainted(style.getPropertyValue(`border-${side}-color`))
  )
}

/**
 * Tells whether an element is a surface: a box with a fill (a colour or a picture, or a picture that is the element) or a
 * border on all four sides. A rule under a row, or a border on one side, is no surface.
 *
 * @param element - The element.
 * @param style - Its computed style.
 * @returns Whether it is drawn as a surface.
 */
function isSurface(element: Element, style: CSSStyleDeclaration): boolean {
  return (
    isPainted(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    ['IMG', 'VIDEO', 'CANVAS'].includes(element.tagName) ||
    ['top', 'right', 'bottom', 'left'].every((side) =>
      isBorderSideDrawn(style, side),
    )
  )
}

/**
 * Reads one corner's computed radius as the two lengths it stands for.
 *
 * @param value - The computed `border-*-radius`: one or two lengths or shares (`8px`, `50%`, `10px 20px`).
 * @param rect - The box, which a share is a share of: its width for the first length, its height for the second.
 * @returns The horizontal and the vertical radius in px.
 */
function radiusPairOf(value: string, rect: DOMRect): [number, number] {
  const [horizontal = '0px', vertical = horizontal] = value.split(/\s+/u)
  const toPx = (length: string, whole: number): number =>
    length.endsWith('%')
      ? (parseFloat(length) / 100) * whole
      : parseFloat(length)
  return [toPx(horizontal, rect.width), toPx(vertical, rect.height)]
}

/**
 * Gives the factor that shrinks the radii of a box whose two corners on a side ask for more than the side holds: CSS
 * scales every radius of the box by the smallest of these factors.
 *
 * @param length - The side's length in px.
 * @param sum - The radii of the two corners on that side, along it, in px.
 * @returns 1 when they fit, else the share of them that fits.
 */
function shrinkFactorOf(length: number, sum: number): number {
  return sum > length ? length / sum : 1
}

/**
 * Reads the radius a box draws at each corner, as the browser draws it: a radius larger than half a side is cut down
 * (`999px` on a 40px bar is 20px), and two corners that ask for more than their side shrink together.
 *
 * @param element - The element.
 * @param rect - Its box.
 * @returns The corners' radii in px, from the top left clockwise (the larger of a corner's two lengths).
 */
function cornerRadiiOf(element: Element, rect: DOMRect): number[] {
  const style = getComputedStyle(element)
  const [
    topLeft = [0, 0],
    topRight = [0, 0],
    bottomRight = [0, 0],
    bottomLeft = [0, 0],
  ] = ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((corner) =>
    radiusPairOf(style.getPropertyValue(`border-${corner}-radius`), rect),
  )
  const factor = Math.min(
    1,
    shrinkFactorOf(rect.width, topLeft[0] + topRight[0]),
    shrinkFactorOf(rect.width, bottomLeft[0] + bottomRight[0]),
    shrinkFactorOf(rect.height, topLeft[1] + bottomLeft[1]),
    shrinkFactorOf(rect.height, topRight[1] + bottomRight[1]),
  )
  return [topLeft, topRight, bottomRight, bottomLeft].map(
    ([horizontal, vertical]) => Math.max(horizontal, vertical) * factor,
  )
}

/**
 * Tells whether a box is a capsule or a circle: every corner is as round as the box's smaller side allows. Such a box is
 * its own shape, and takes the radius of no box round it.
 *
 * @param rect - The box.
 * @param radii - Its corners' radii, from {@link cornerRadiiOf}.
 * @returns Whether it is fully rounded.
 */
function isOwnShape(rect: DOMRect, radii: number[]): boolean {
  const half = Math.min(rect.width, rect.height) / 2
  return radii.every((radius) => radius >= half - 0.5)
}

/**
 * Tells whether a surface is shown to a reader as one box: it takes room, nothing hides it, and an inline element
 * is not split over several lines (its rectangle would be the lines' union).
 *
 * @param element - An element of the page.
 * @returns Whether its box can be compared with another.
 */
function isShownBox(element: Element): boolean {
  const rect = element.getBoundingClientRect()
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    !isHidden(element) &&
    !isClippedToNothing(element) &&
    element.getClientRects().length === 1
  )
}

/**
 * Finds the surface that holds an element: the nearest box above it that is drawn as a surface, is shown, and has a
 * rounded corner. A square box between them holds nothing in the sense of this rule.
 *
 * @param element - The element.
 * @returns The holder, or `null` when the element stands on the page itself or on square surfaces.
 */
function holderOf(element: Element): Element | null {
  // Up the chain of parents
  for (
    let parent = element.parentElement;
    parent !== null && parent !== document.body;
    parent = parent.parentElement
  ) {
    // A surface with a rounded corner, which is shown, holds it
    if (
      isSurface(parent, getComputedStyle(parent)) &&
      isShownBox(parent) &&
      cornerRadiiOf(parent, parent.getBoundingClientRect()).some(
        (radius) => radius > 0.5,
      )
    ) {
      return parent
    }
  }
  return null
}

/**
 * Gives the least distance between the edges of a box and the edges of the box that holds it.
 *
 * @param held - The held box.
 * @param holder - The holder's box.
 * @returns The smallest of the four distances (padding plus border where the holder has them all round), or -1 when the
 * held box lies outside its holder (a badge on a corner, a tooltip), which this rule leaves alone.
 */
function gapBetween(held: DOMRect, holder: DOMRect): number {
  const distances = [
    held.left - holder.left,
    held.top - holder.top,
    holder.right - held.right,
    holder.bottom - held.bottom,
  ]
  return distances.some((distance) => distance < -1)
    ? -1
    : Math.max(0, Math.min(...distances))
}

/**
 * Shortens a number of px for a line to read.
 *
 * @param value - A length in px.
 * @returns At most one decimal, with no trailing zero.
 */
function pxOf(value: number): string {
  return `${String(Math.round(value * 10) / 10)}px`
}

/**
 * Names an element for a line: its tag and first classes, and the first words of its text where it has some.
 *
 * @param element - The element.
 * @returns For example `button.btn "Download for lap"`.
 */
function labelOf(element: Element): string {
  const words = (element.textContent ?? '').replace(/\s+/gu, ' ').trim()
  return words === ''
    ? nameOf(element)
    : `${nameOf(element)} "${words.slice(0, 18)}"`
}

/**
 * Finds the corner at which a held surface is too round for its holder, and says how.
 *
 * The held radius may be at most the holder's radius minus the gap, never under 2px, where the gap is under the holder's
 * radius (a concentric corner); where the gap is as wide as the radius it only has to be under it. A flush box (no gap)
 * may take the holder's radius, since it fills the holder's corner.
 *
 * @param held - The held surface.
 * @param holder - The surface that holds it.
 * @param gap - The least distance between their edges, from {@link gapBetween}.
 * @returns The line of the corner that is furthest over its limit, or `null` when no corner is.
 */
function faultOfPair(
  held: Element,
  holder: Element,
  gap: number,
): string | null {
  const heldRadii = cornerRadiiOf(held, held.getBoundingClientRect())
  const holderRadii = cornerRadiiOf(holder, holder.getBoundingClientRect())
  let worst: { excess: number; line: string } | null = null
  // Each corner is read against the same corner of the holder
  for (const [index, holderRadius] of holderRadii.entries()) {
    const heldRadius = heldRadii[index] ?? 0
    const isConcentric = gap < holderRadius
    const limit = isConcentric
      ? Math.max(holderRadius - gap, 2)
      : holderRadius - 0.5
    const excess = heldRadius - limit
    // A square corner holds no pair, and a corner within its limit is right (half a pixel is a rounding)
    if (
      holderRadius > 0.5 &&
      heldRadius > 0.5 &&
      excess > (isConcentric ? 0.5 : 0) &&
      (worst === null || excess > worst.excess)
    ) {
      worst = {
        excess,
        line: `${labelOf(held)} (${pxOf(heldRadius)}) in ${labelOf(holder)} (${pxOf(holderRadius)}), ${pxOf(gap)} in: ${
          isConcentric
            ? `takes at most ${pxOf(limit)}`
            : `takes under ${pxOf(holderRadius)}`
        }`,
      }
    }
  }
  return worst === null ? null : worst.line
}

/**
 * Reads every surface of the page that stands inside a rounded surface and lists those whose radius breaks the rule: as
 * round as, or rounder than, the holder's, or rounder than the holder's radius minus the gap where the gap is narrower
 * than that radius. A capsule or a circle is its own shape, a box that lies outside its holder is left alone, and an
 * element that carries `data-own-shape` (with its reason written in it) is neither held to its holder nor holds
 * what is inside it to itself.
 *
 * @returns How many surfaces were compared, and a line for each that breaks the rule.
 *
 * @example
 * ```ts
 * await shapesFromPage(page, readShapeFaults)
 * // => { compared: 14, faults: ['div.card (14px) in div.stage (10px), 8px in: takes at most 2px'] }
 * ```
 */
export function readShapeFaults(): ShapeReading {
  const faults: string[] = []
  let compared = 0
  // Each element of the page that is a surface with a rounded corner
  for (const element of document.body.querySelectorAll('*')) {
    // A box that is no surface, says it keeps its own shape or is hidden is no held surface
    if (
      !isSurface(element, getComputedStyle(element)) ||
      element.hasAttribute('data-own-shape') ||
      !isShownBox(element)
    ) {
      continue
    }
    const rect = element.getBoundingClientRect()
    const radii = cornerRadiiOf(element, rect)
    // A square box has no radius to compare, and a capsule or a circle is its own shape
    if (isOwnShape(rect, radii) || radii.every((radius) => radius <= 0.5)) {
      continue
    }
    const holder = holderOf(element)
    // A surface that stands on the page, or in a holder that keeps its own shape, has nothing to be round beside
    if (holder === null || holder.hasAttribute('data-own-shape')) {
      continue
    }
    const gap = gapBetween(rect, holder.getBoundingClientRect())
    // A box that lies outside its holder, as a badge on a corner does, is no part of the rule
    if (gap < 0) {
      continue
    }
    compared += 1
    const fault = faultOfPair(element, holder, gap)
    // A surface that breaks the rule gives its line
    if (fault !== null) {
      faults.push(fault)
    }
  }
  return { compared, faults }
}

/**
 * Tells whether a style's text is empty or only the generated marks of nothing: what a pseudo-element's `content` holds
 * once its quotes are taken off.
 *
 * @param content - A computed `content`.
 * @returns The text, `''` for no text.
 */
function contentTextOf(content: string): string {
  return content === 'none' || content === 'normal'
    ? ''
    : content.replace(/^"|"$/gu, '').replace(/\s*\/\s*"[^"]*"$/u, '')
}

/**
 * Gives everything of a part's shape that a state can change, as one string: its content, its box and its transforms,
 * the widths and styles of its borders and its picture. A colour is left out, so that a marker that only changes colour
 * does not count as one that differs.
 *
 * @param style - The computed style of the part, or of its pseudo-element.
 * @returns The string two states of the part share when they look alike in shape.
 */
function lookOfPart(style: CSSStyleDeclaration): string {
  return [
    'content',
    'display',
    'visibility',
    'opacity',
    'transform',
    'rotate',
    'scale',
    'translate',
    'width',
    'height',
    'background-image',
    'mask-image',
    'clip-path',
    'border-top-width',
    'border-right-width',
    'border-bottom-width',
    'border-left-width',
    'border-top-style',
    'border-right-style',
    'border-bottom-style',
    'border-left-style',
  ]
    .map((property) => style.getPropertyValue(property))
    .join('|')
}

/**
 * Tells whether a part eases when it changes: a transition or an animation with a time over 0. A marker does that only
 * under `prefers-reduced-motion: no-preference`, so a read in a window that asks for reduced motion finds none.
 *
 * @param style - The computed style of the part.
 * @returns Whether it moves between states with time.
 */
function turnsWithTime(style: CSSStyleDeclaration): boolean {
  const times = [
    ...style.transitionDuration.split(','),
    ...(style.animationName === 'none'
      ? []
      : style.animationDuration.split(',')),
  ]
  return times.some((time) => parseFloat(time) > 0)
}

/**
 * Lists what a pseudo-element of an element draws: nothing when it has no content, a character when its content is
 * text, a drawing when it has a border, a ground or a mask.
 *
 * @param element - The element whose `::before` or `::after` is read.
 * @param pseudo - `::before` or `::after`.
 * @returns The part, or an empty list when the pseudo-element draws nothing.
 */
function pseudoPartsOf(element: Element, pseudo: string): MarkerPart[] {
  const style = getComputedStyle(element, pseudo)
  const text = contentTextOf(style.content)
  const isGenerated = style.content !== 'none' && style.content !== 'normal'
  const hasBox =
    isPainted(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    style.maskImage !== 'none' ||
    ['top', 'right', 'bottom', 'left'].some((side) =>
      isBorderSideDrawn(style, side),
    )
  // Nothing is generated, or the box is not drawn at all
  if (!isGenerated || style.display === 'none') {
    return []
  }
  const where = `${nameOf(element)}${pseudo}`
  // Text in the content is a character, whatever else the box has
  if (text.trim() !== '') {
    return [
      {
        kind: 'character',
        where,
        look: lookOfPart(style),
        turns: turnsWithTime(style),
      },
    ]
  }
  return hasBox
    ? [
        {
          kind: 'drawn',
          where,
          look: lookOfPart(style),
          turns: turnsWithTime(style),
        },
      ]
    : []
}

/**
 * Lists what a shown element inside a summary draws as a marker: an inline picture (`svg`), a box with no words that
 * has a border or a ground (a chevron made of two borders), and what its pseudo-elements draw (a drawing, or a
 * character).
 *
 * @param element - An element of the summary, or the summary itself.
 * @returns The parts it draws.
 */
function partsOfElement(element: Element): MarkerPart[] {
  const style = getComputedStyle(element)
  // An inline picture is one part, whole: what lies inside it is not read again
  if (element.localName === 'svg') {
    return [
      {
        kind: 'svg',
        where: nameOf(element),
        look: `${lookOfPart(style)}|${element.innerHTML}`,
        turns: turnsWithTime(style),
      },
    ]
  }
  const isDrawing =
    element.localName !== 'summary' &&
    element.children.length === 0 &&
    (element.textContent ?? '').trim() === '' &&
    (isPainted(style.backgroundColor) ||
      style.backgroundImage !== 'none' ||
      ['top', 'right', 'bottom', 'left'].some((side) =>
        isBorderSideDrawn(style, side),
      ))
  return [
    // A box with no words that has a border or a ground is a drawing (a chevron made of two borders)
    ...(isDrawing
      ? [
          {
            kind: 'drawn',
            where: nameOf(element),
            look: lookOfPart(style),
            turns: turnsWithTime(style),
          },
        ]
      : []),
    ...pseudoPartsOf(element, '::before'),
    ...pseudoPartsOf(element, '::after'),
  ]
}

/**
 * Lists everything that a summary draws as its marker in the state it is in now: the browser's own triangle while the
 * summary is a list item with a list style, and every drawing, picture or character that stands inside it.
 *
 * @param summary - A shown summary.
 * @returns The parts, in the order of the page.
 */
function markerPartsOf(summary: Element): MarkerPart[] {
  const style = getComputedStyle(summary)
  const markerStyle = getComputedStyle(summary, '::marker')
  const parts: MarkerPart[] = []
  // The browser's own marker is drawn while the summary is a list item that has a list style and the marker is not blanked
  if (
    style.display === 'list-item' &&
    (style.listStyleType !== 'none' || style.listStyleImage !== 'none') &&
    markerStyle.content !== '""' &&
    parseFloat(markerStyle.fontSize) > 0
  ) {
    parts.push({
      kind: 'triangle',
      where: nameOf(summary),
      look: `${style.listStyleType}|${style.listStyleImage}`,
      turns: false,
    })
  }
  // The summary and every shown element inside it, each with its own pseudo-elements
  for (const element of [summary, ...summary.querySelectorAll('*')]) {
    const picture = element.closest('svg')
    // What lies inside a picture is the picture's, and a hidden part draws nothing
    if (
      (picture !== null && picture !== element) ||
      !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    ) {
      continue
    }
    parts.push(...partsOfElement(element))
  }
  return parts
}

/**
 * Tells whether a summary is shown to a reader: the first child summary of a details, drawn and not hidden.
 *
 * @param summary - A summary element.
 * @returns Whether a reader sees it.
 */
function isShownSummary(summary: Element): boolean {
  return (
    summary.parentElement?.localName === 'details' &&
    summary.getBoundingClientRect().width > 0 &&
    !isHidden(summary) &&
    !isClippedToNothing(summary)
  )
}

/**
 * Brings every transition that is running to its end at once, so that a style read after a change is the settled one. An
 * animation that repeats for ever has no end and is left as it is.
 *
 * @returns Nothing.
 *
 * @example
 * ```ts
 * details.open = true
 * finishTransitions() // the chevron's turn is over: its transform is the open one
 * ```
 */
function finishTransitions(): void {
  // A transition has an end; an animation that repeats for ever has none
  for (const animation of document.getAnimations()) {
    // A transition is brought to its end
    if (animation instanceof CSSTransition) {
      animation.finish()
    }
  }
}

/**
 * Reads the marker of a summary closed and open, and gives the faults of it: no marker at all, a marker that is a character,
 * one that looks the same in both states, and one that eases under a reader's reduced-motion setting. The page's
 * `details` elements are put back as they were found, and every transition that the change started is finished at once,
 * so that the second look is the settled one.
 *
 * @param summary - A shown summary.
 * @returns One line for each fault, none for a right marker.
 */
function faultsOfSummary(summary: Element): string[] {
  const details = summary.closest('details')
  // A summary of no details has no state to read
  if (details === null) {
    return []
  }
  const arrivals = Array.from(document.querySelectorAll('details'), (each) => ({
    each,
    isOpen: each.open,
  }))
  const arrival = markerPartsOf(summary)
  details.open = !details.open
  finishTransitions()
  const other = markerPartsOf(summary)
  // Every details is put back as the page arrived: a group of exclusive ones closes its other member as one opens
  for (const { each, isOpen } of arrivals) {
    each.open = isOpen
  }
  finishTransitions()
  const name = labelOf(summary)
  const lookOf = (parts: MarkerPart[]): string =>
    parts.map((part) => `${part.kind}|${part.where}|${part.look}`).join('\n')
  const real = arrival.filter((part) => part.kind !== 'character')
  // No drawn marker: nothing, or only a character
  if (real.length === 0) {
    return [
      arrival.length === 0
        ? `${name} shows no marker`
        : `${name} marks itself with a character (${arrival.map((part) => part.where).join(', ')}), not a drawing`,
    ]
  }
  // The marker looks the same in both states
  if (lookOf(arrival) === lookOf(other)) {
    return [`${name} has the same marker open and closed`]
  }
  const turning = arrival.filter((part) => part.turns)
  // A marker that eases while the reader asked for less motion
  return turning.length === 0
    ? []
    : [
        `${name} turns its marker (${turning.map((part) => part.where).join(', ')}) under reduced motion`,
      ]
}

/**
 * Reads every shown summary of the page: it draws a marker (the browser's triangle, an inline picture or a drawing, never
 * a character) that looks different open and closed, and eases between them only where a reader allows motion. Run it in a
 * window that asks for reduced motion, where an ease that stands outside `prefers-reduced-motion: no-preference` shows.
 *
 * @returns How many summaries were read, and a line for each fault.
 *
 * @example
 * ```ts
 * await shapesFromPage(page, readDisclosureFaults)
 * // => { shown: 3, faults: ['summary.faq "Can I change my" shows no marker'] }
 * ```
 */
export function readDisclosureFaults(): DisclosureReading {
  const summaries = Array.from(
    document.body.querySelectorAll('summary'),
  ).filter(isShownSummary)
  return {
    shown: summaries.length,
    faults: summaries.flatMap(faultsOfSummary),
  }
}

/** Every function that a read needs in the page: {@link shapesFromPage} sends the source of each. */
const PAGE_FUNCTIONS: readonly ((...args: never[]) => unknown)[] = [
  nameOf,
  isPainted,
  isHidden,
  isClippedToNothing,
  isBorderSideDrawn,
  isSurface,
  radiusPairOf,
  shrinkFactorOf,
  cornerRadiiOf,
  isOwnShape,
  isShownBox,
  holderOf,
  gapBetween,
  pxOf,
  labelOf,
  faultOfPair,
  readShapeFaults,
  contentTextOf,
  lookOfPart,
  turnsWithTime,
  pseudoPartsOf,
  partsOfElement,
  markerPartsOf,
  isShownSummary,
  finishTransitions,
  faultsOfSummary,
  readDisclosureFaults,
]

/**
 * Runs one of the reads of this file in a page: the source of every function of the file goes to the page, and the read
 * is called there.
 *
 * Called by `tests/site/specimen-shapes.spec.ts` at each window width.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param read - {@link readShapeFaults} or {@link readDisclosureFaults}.
 * @returns What the read returns in the page.
 *
 * @example
 * ```ts
 * await shapesFromPage(page, readShapeFaults) // => { compared: 0, faults: [] }
 * ```
 */
export async function shapesFromPage<Reading>(
  page: Page,
  read: () => Reading,
): Promise<Reading> {
  const sources = PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')
  return page.evaluate<Reading>(
    `(() => {\n${sources}\nreturn ${read.name}()\n})()`,
  )
}
