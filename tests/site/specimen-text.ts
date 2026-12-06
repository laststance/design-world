import type { Page } from '@playwright/test'

/**
 * The read of how small a specimen's text is drawn (`DESIGN.md`, "Specimens: feedback, motion and states", the rule "No
 * text of a specimen is drawn under 13px"). {@link readSmallText} runs in the browser's page and returns one line for
 * each size and place of text that a reader is meant to read and that is drawn under the floor.
 *
 * A read is a set of small function declarations that use nothing outside themselves but one another: {@link fromPage}
 * sends the source of every one of them to the page and calls the read there, so that each function is as small as a
 * function of a unit-tested module.
 */

/** The text that no element draws: a script's, a style sheet's, a title or a description that an SVG only names. */
const NOT_DRAWN_TAGS = ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE', 'DESC']

/**
 * The least a transform may shrink an HTML element by and still be a movement and no size: the give of a press
 * (`--press-scale` 0.96, `scale-95`, `scale-[0.99]`) is held on in the picture of a pressed state, and a pinned 13px label
 * that stands at 0.96 is the label a reader presses, not a label of 12.5px. Below it a scale is a size (a floating label at
 * 0.75, a picture drawn at half).
 */
const GIVE_SCALE_MIN = 0.9

/**
 * Names an element for a line to read: its tag and its first classes.
 *
 * @param element - The element.
 * @returns For example `span.text-xs.font-mono`.
 */
function nameOf(element: Element): string {
  return [element.localName, ...Array.from(element.classList).slice(0, 3)].join(
    '.',
  )
}

/**
 * Tells whether a reader sees an element's words: it is a text that an element draws, it is neither removed nor hidden nor
 * clear, and its box is more than a speck (the text that only a screen reader gets is clipped to one pixel).
 *
 * @param element - The parent of a text node.
 * @returns Whether the words are on the screen.
 */
function isSeen(element: Element): boolean {
  // A script, a style sheet or an SVG title draws no text
  if (NOT_DRAWN_TAGS.includes(element.tagName.toUpperCase())) {
    return false
  }
  const { width, height } = element.getBoundingClientRect()
  return (
    width > 1 &&
    height > 1 &&
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  )
}

/**
 * Works out how much the page draws an SVG text larger or smaller than its own font size: the scale of the matrix that
 * takes its user units to the screen (the `viewBox` against the box, and every transform above it).
 *
 * @param element - An SVG element that holds text.
 * @returns The scale, 1 for none.
 */
function svgScaleOf(element: SVGGraphicsElement): number {
  const matrix = element.getScreenCTM()
  // An element with no screen matrix is not laid out: it is drawn at its own size or not at all
  if (matrix === null) {
    return 1
  }
  return Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c))
}

/**
 * Leaves out of a scale the give of a press: a shrink of less than 10% is a movement, and counts as no shrink.
 *
 * @param scale - The scale of one transform.
 * @returns The scale as a size: 1 for a give, the scale itself otherwise.
 */
function withoutGive(scale: number): number {
  // A scale between the give and no change is a press's movement
  return scale >= GIVE_SCALE_MIN && scale < 1 ? 1 : scale
}

/**
 * Works out how much the transforms above an HTML element draw it larger or smaller: the product of the scale of each
 * ancestor's `transform` and its `scale` property, less the give of a press ({@link withoutGive}).
 *
 * @param element - An HTML element that holds text.
 * @returns The scale, 1 for none.
 */
function htmlScaleOf(element: Element): number {
  let scale = 1
  // Each element up to the root, the element itself included
  for (
    let current: Element | null = element;
    current !== null;
    current = current.parentElement
  ) {
    const style = getComputedStyle(current)
    // A transform scales by the square root of its matrix's determinant
    if (style.transform !== 'none') {
      const matrix = new DOMMatrix(style.transform)
      scale *= withoutGive(
        Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)),
      )
    }
    // The `scale` property is a transform of its own: one number, or two (x then y)
    if (style.scale !== 'none') {
      const [x = 1, y = x] = style.scale.split(' ').map(Number)
      scale *= withoutGive(Math.sqrt(Math.abs(x * y)))
    }
  }
  return scale
}

/**
 * Works out the size a reader gets of an element's text: its computed font size, drawn larger or smaller by the scale of
 * its drawing (an SVG chart in a box that is narrower than its `viewBox`, a picture drawn at half size).
 *
 * @param element - The parent of a text node.
 * @returns The size in CSS px.
 */
function drawnSizeOf(element: Element): number {
  const fontSize = Number.parseFloat(getComputedStyle(element).fontSize)
  return (
    fontSize *
    (element instanceof SVGGraphicsElement
      ? svgScaleOf(element)
      : htmlScaleOf(element))
  )
}

/**
 * Reads the reason that a picture gives for small text of its own: the `data-small-text` of the nearest element that has
 * one. A reason is a sentence of 20 characters or more, as `data-machine-face` has.
 *
 * @param element - The parent of a text node.
 * @returns The reason, `null` when no element above says its text is small on purpose, and `''` for one with a reason too
 * short to be one.
 */
function reasonOf(element: Element): string | null {
  const reason = element
    .closest('[data-small-text]')
    ?.getAttribute('data-small-text')
  // No element says it
  if (reason === undefined || reason === null) {
    return null
  }
  return reason.trim().length >= 20 ? reason : ''
}

/**
 * Lists every text node of the page, in the order of the document.
 *
 * @returns The text nodes.
 */
function textNodesOf(): Text[] {
  const nodes: Text[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  // Each text node of the page
  while (node !== null) {
    // A node of a text is a Text, whatever the walker is typed to give
    if (node instanceof Text) {
      nodes.push(node)
    }
    node = walker.nextNode()
  }
  return nodes
}

/**
 * Words the fault of one text node, or none.
 *
 * @param node - A text node.
 * @param floorPx - The smallest size that is allowed.
 * @returns A line for a text drawn under the floor, or for a picture whose reason is too short; no line for text that is
 * big enough, hidden, or small on purpose with a reason.
 */
function faultOf(node: Text, floorPx: number): string | null {
  const element = node.parentElement
  const text = (node.textContent ?? '').trim()
  // A node with no words, or one that no reader sees, has no size to judge
  if (element === null || text === '' || !isSeen(element)) {
    return null
  }
  const size = drawnSizeOf(element)
  // Text of the floor's size or more is the rule's
  if (size >= floorPx - 0.01) {
    return null
  }
  const reason = reasonOf(element)
  // A picture that says why its text is small is left out; one that gives no real reason is a fault of its own
  if (reason === '') {
    return `"${text.slice(0, 24)}" in <${nameOf(element)}> is small on purpose (data-small-text) but gives no reason of 20 characters or more`
  }
  // A text of a picture with a reason is left out
  if (reason !== null) {
    return null
  }
  return `${String(Math.round(size * 10) / 10)}px "${text.slice(0, 24)}" in <${nameOf(element)}>`
}

/**
 * Reads what a specimen's page draws under the floor: for each text node that a reader sees, its drawn size (computed font
 * size times the scale of its drawing), and a line for each size and place under `floorPx`, unless a picture says in its
 * markup, with a reason, that its text is small on purpose (`data-small-text`).
 *
 * Runs in the page (`page.evaluate`), through {@link fromPage}.
 *
 * @param floorPx - The smallest size of text a reader is meant to read.
 * @returns One line for each size and element, in the order of the page; a line is listed once.
 *
 * @example
 * ```ts
 * await fromPage(page, 13) // => ['12px "Last saved" in <span.text-xs>']
 * ```
 */
function readSmallText(floorPx: number): string[] {
  const lines: string[] = []
  // Each text node of the page, one line for each way it is small
  for (const node of textNodesOf()) {
    const line = faultOf(node, floorPx)
    // A line that is not there yet: the same size in the same element is one fault
    if (line !== null && !lines.includes(line)) {
      lines.push(line)
    }
  }
  return lines
}

/** Every function that {@link readSmallText} calls in the page, and itself last. */
const PAGE_FUNCTIONS = [
  nameOf,
  isSeen,
  svgScaleOf,
  withoutGive,
  htmlScaleOf,
  drawnSizeOf,
  reasonOf,
  textNodesOf,
  faultOf,
  readSmallText,
]

/**
 * Runs {@link readSmallText} in a page: the source of every function of the read goes to the page, and the read is
 * called there. The page needs no copy of the file: a function declaration carries its own name and its body.
 *
 * Called by `tests/site/specimen-text.spec.ts` for each specimen page at each window width.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param floorPx - The smallest size of text a reader is meant to read.
 * @returns What the read returns in the page: one line for each text drawn under the floor.
 *
 * @example
 * ```ts
 * await fromPage(page, 13) // => []
 * ```
 */
export async function fromPage(page: Page, floorPx: number): Promise<string[]> {
  const sources = PAGE_FUNCTIONS.map((fn) => fn.toString()).join('\n')
  return page.evaluate(
    `(() => {\nconst NOT_DRAWN_TAGS = ${JSON.stringify(NOT_DRAWN_TAGS)}\nconst GIVE_SCALE_MIN = ${String(GIVE_SCALE_MIN)}\n${sources}\nreturn readSmallText(${String(floorPx)})\n})()`,
  )
}
