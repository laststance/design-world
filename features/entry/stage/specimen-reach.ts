/**
 * What a reader can do inside the running specimen once the stage lets them in: put the focus on something in it and act
 * on it, only scroll it, or nothing at all (a drawing of a few states side by side that fits its window: #636).
 */
export type SpecimenReach = 'operate' | 'scroll' | 'nothing'

/** The elements that take the focus from a Tab or a press. */
const FOCUSABLE =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex^="-"])'

/**
 * What takes an element and everything in it out of a reader's reach. The `inert` of the page's root is no part of it:
 * that is the stage's own hold on a page the reader has not entered, which entering lifts.
 */
const OUT_OF_REACH =
  'body [inert], [aria-hidden="true"], [hidden], fieldset:disabled'

/** One pixel's worth of room: a box whose content is less than this taller than the box does not scroll. */
const SCROLL_TOLERANCE_PX = 1

/**
 * Tells whether an element of the specimen's page is in the reader's reach and drawn: no `inert`, `aria-hidden` or
 * `hidden` part holds it, it is not disabled, and the browser draws it.
 *
 * @param element - An element of the frame's document.
 * @returns Whether a reader can reach it.
 */
function isWithinReach(element: Element): boolean {
  return (
    element.closest(OUT_OF_REACH) === null &&
    !element.matches(':disabled') &&
    element.checkVisibility({ visibilityProperty: true })
  )
}

/**
 * Tells whether a box of the specimen's page scrolls: its content is taller or wider than the box, and the box lets a
 * reader move it (the page's root always does).
 *
 * @param box - An element of the frame's document.
 * @param overflow - The box's computed `overflow-x` and `overflow-y`.
 * @param isRoot - Whether the box is the page's root, which scrolls whatever its `overflow` says.
 * @returns Whether a reader can scroll it.
 */
function scrolls(
  box: Element,
  overflow: { readonly x: string; readonly y: string },
  isRoot: boolean,
): boolean {
  const canMove = (value: string): boolean =>
    isRoot || /auto|scroll/u.test(value)
  return (
    (canMove(overflow.y) &&
      box.scrollHeight > box.clientHeight + SCROLL_TOLERANCE_PX) ||
    (canMove(overflow.x) &&
      box.scrollWidth > box.clientWidth + SCROLL_TOLERANCE_PX)
  )
}

/**
 * Reads what a reader can do inside the specimen's page, so that the stage offers "Operate the specimen" only where
 * something takes the focus, "Scroll the specimen" where the page or a box of it only scrolls, and says in words that
 * there is nothing to operate where neither is so. It reads the running page itself, of the stage's own origin, so a
 * React specimen and a static one are read alike, and no list of variants is kept by hand.
 *
 * {@link useSpecimenReach} calls it once the frame says its specimen is ready, and again when the frame changes its
 * size.
 *
 * @param frameDocument - The document of the stage's frame.
 * @returns What a reader can do inside it.
 *
 * @example
 * ```ts
 * specimenReachOf(frame.contentDocument) // => 'operate' for the drawer's Overlay, 'nothing' for Breakout's three widths at 1280px wide
 * ```
 */
export function specimenReachOf(frameDocument: Document): SpecimenReach {
  const body = frameDocument.body
  const focusables = [...body.querySelectorAll(FOCUSABLE)]
  // A control that takes the focus is something to operate
  if (focusables.some(isWithinReach)) {
    return 'operate'
  }
  const view = frameDocument.defaultView
  const root = frameDocument.documentElement
  const boxes = [root, ...body.querySelectorAll('*')]
  const isScrollable = boxes.some((box) => {
    const style = view?.getComputedStyle(box)
    return (
      (box === root || isWithinReach(box)) &&
      scrolls(
        box,
        { x: style?.overflowX ?? 'visible', y: style?.overflowY ?? 'visible' },
        box === root,
      )
    )
  })
  return isScrollable ? 'scroll' : 'nothing'
}
