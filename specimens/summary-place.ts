/** Frames in a row in which the pressed summary has not moved before the hold ends: the 200ms fold and some to spare. */
const STILL_FRAMES_TO_END = 12

/** The most frames a hold lasts, whatever the page does. */
const MOST_FRAMES = 90

/** Inputs by which the reader moves the page themselves: the hold lets go at once, and never scrolls against them. */
const READER_MOVES = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const

/**
 * Finds the box that scrolls an element: its nearest ancestor that scrolls, else the document's scroller.
 *
 * @param element - The element.
 * @returns The box whose scroll moves the element.
 */
function scrollerOf(element: Element): Element {
  const view = element.ownerDocument.defaultView
  // Each ancestor, from the nearest
  for (let box = element.parentElement; box !== null; box = box.parentElement) {
    const overflow = view?.getComputedStyle(box).overflowY ?? 'visible'
    const scrolls =
      (overflow === 'auto' || overflow === 'scroll') &&
      box.scrollHeight > box.clientHeight
    // The first box that scrolls is the one that moves the element
    if (scrolls) {
      return box
    }
  }
  return element.ownerDocument.scrollingElement ?? element.ownerDocument.body
}

/**
 * Tells whether a press on a summary opens its `<details>` and so closes an open member of the same exclusive group
 * above it, which moves the summary up by the height of what folds.
 *
 * @param summary - The pressed summary.
 * @returns Whether the press folds an open section above it.
 */
function foldsSectionAbove(summary: Element): boolean {
  const details = summary.parentElement
  const name = details?.getAttribute('name') ?? ''
  // Only the summary of a closed member of an exclusive group (one `name`) opens it and closes another
  if (
    !(details instanceof HTMLDetailsElement) ||
    details.open ||
    name === '' ||
    details.querySelector(':scope > summary') !== summary
  ) {
    return false
  }
  return [...details.ownerDocument.querySelectorAll('details[open]')].some(
    (other) =>
      other !== details &&
      other.getAttribute('name') === name &&
      (other.compareDocumentPosition(details) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
        0,
  )
}

/**
 * Holds a pressed element under the reader's pointer while what stands above it folds: the host scrolls the element's
 * scroller by the element's drift, frame by frame, until it has stood still for a while ({@link STILL_FRAMES_TO_END}),
 * or the reader moves the page themselves, or the page scrolls by any hand but the hold's (a scroll bar, a focus, the
 * next header brought to the middle of the window): at the page's top, where the hold cannot take the fold back, it ran
 * its 90 frames and pulled every such scroll back, so that the accordion's next header stayed low and its own press
 * lifted it 43px in WebKit on Linux (#850).
 *
 * A press never moves the page under the pointer (`DESIGN.md`, "A press moves nothing under the pointer"). An
 * accordion that shows one section at a time closes its open section as another opens, and the header pressed below it
 * went up by the open body's height. Where the scroller cannot follow (the page's top), the element moves as far as
 * the scroll cannot take back.
 *
 * {@link keepPressedSummariesInPlace} calls it for a static specimen's summary, and the accordion specimen's header
 * button calls it from its own press.
 *
 * @param element - The element just pressed.
 * @param until - A signal that ends the hold early (the specimen's unmount); none by default.
 *
 * @example
 * ```tsx
 * <button onClick={(event) => { holdInPlace(event.currentTarget) }} type="button">Returns</button>
 * ```
 */
export function holdInPlace(element: Element, until?: AbortSignal): void {
  const view = element.ownerDocument.defaultView
  // A document with no window has no frames to hold in
  if (view === null) {
    return
  }
  const placeAtPress = element.getBoundingClientRect().top
  const scroller = scrollerOf(element)
  const hold = new AbortController()
  // The reader's own move ends the hold
  for (const type of READER_MOVES) {
    view.addEventListener(
      type,
      () => {
        hold.abort()
      },
      { capture: true, once: true, signal: hold.signal },
    )
  }
  let stillFrames = 0
  let frames = 0
  // Where the hold left the scroller, so that a scroll by another hand is told from its own
  let heldTop = scroller.scrollTop
  const keepPlace = (): void => {
    // A hold that the reader or the page ended, or a scroll that the hold did not make, ends the hold
    if (
      hold.signal.aborted ||
      until?.aborted === true ||
      Math.abs(scroller.scrollTop - heldTop) > 1
    ) {
      hold.abort()
      return
    }
    const drift = element.getBoundingClientRect().top - placeAtPress
    // The fold above moved the element: the page follows it back under the pointer
    if (Math.abs(drift) >= 0.5) {
      scroller.scrollBy({ top: drift, behavior: 'instant' })
      heldTop = scroller.scrollTop
      stillFrames = 0
    } else {
      stillFrames += 1
    }
    frames += 1
    // The element has stood still long enough, or the hold has run its longest
    if (stillFrames >= STILL_FRAMES_TO_END || frames >= MOST_FRAMES) {
      hold.abort()
      return
    }
    view.requestAnimationFrame(keepPlace)
  }
  view.requestAnimationFrame(keepPlace)
}

/**
 * Keeps the page of a static specimen at least as tall as it was when a press is about to change it: a press that makes
 * the markup shorter (a section that folds, a choice that shows fewer items or a shorter sample) near the page's end
 * makes the page shorter, the browser pulls the window up, and the control just pressed drops under the pointer (40 to
 * 182px on the heading structure, the design tokens' tree and the disclosure triangle, 101px on the avatar group's
 * summary, 20 to 68px on the stack's, the centring's and the chunking's choices; issue #657, and #788 for a section the
 * reader opened first). The room is the document's, under the block, so the block itself keeps the height its markup
 * gives it: a block that a stage centres in its window stays centred as it was.
 *
 * @param root - The block that holds the specimen's markup.
 */
function holdHeightOnPress(root: HTMLElement): void {
  const page = root.ownerDocument.documentElement
  // The page's own height, never what overflows it: a held height past it stretched a backdrop drawn to the page's foot
  const held = Math.max(
    page.getBoundingClientRect().height,
    Number.parseFloat(page.style.minHeight) || 0,
  )
  page.style.minHeight = `${String(held)}px`
}

/**
 * Keeps the summary of an exclusive accordion under the reader's pointer when its press opens it: the open section
 * above it closes and folds, and the host holds the summary in place ({@link holdInPlace}).
 *
 * An exclusive accordion (`<details name>`) closes its open member as another opens, and a press on the summary below it
 * moved that summary up by the open body's height: 166px on the form's sections (`form--sections`, #499). A static
 * specimen has no script, so the host keeps the place, as a browser's scroll anchoring would where it has one; the
 * reader's own wheel, touch, key or press ends the hold, so it never scrolls against them.
 *
 * The static specimen's component calls it on the block that holds the markup, and calls the returned function when it
 * unmounts.
 *
 * @param root - The block that holds the specimen's markup.
 * @returns A function that stops listening.
 *
 * @example
 * ```ts
 * const release = keepPressedSummariesInPlace(block)
 * ```
 */
export function keepPressedSummariesInPlace(root: HTMLElement): () => void {
  const listeners = new AbortController()
  root.addEventListener(
    'click',
    (event) => {
      // Every press keeps the block's height, so that a page at its end does not pull the window up
      holdHeightOnPress(root)
      const summary =
        event.target instanceof Element ? event.target.closest('summary') : null
      // Only a press that opens a section below an open one moves the pressed summary
      if (summary !== null && foldsSectionAbove(summary)) {
        holdInPlace(summary, listeners.signal)
      }
    },
    { capture: true, signal: listeners.signal },
  )
  return (): void => {
    listeners.abort()
  }
}
