/**
 * What a reader reads or presses in a layer: a control, or an element that holds words of its own. A box of a layer that
 * holds neither (a scrim, a frame that only places the layer, an empty region kept for messages) covers nothing that a
 * fade could wash out.
 */
const PART_SELECTOR =
  'a[href], button, input, select, textarea, summary, [tabindex], [role="button"], [role="link"], [contenteditable]'

/**
 * Says whether an element holds words of its own: a text node among its children that is more than white space.
 *
 * @param element - An element of the frame's document.
 * @returns Whether it draws a line of words itself.
 */
function holdsWordsOfItsOwn(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) =>
      node.nodeType === Node.TEXT_NODE &&
      (node.textContent ?? '').trim() !== '',
  )
}

/**
 * Says whether a computed style pins its element to the window's foot, where no scroll of the page moves it: `fixed`
 * (every popover and modal dialog in the top layer is, by the browser's own style), or `sticky` by its bottom edge (a
 * notice docked at the foot of the page while the page scrolls under it).
 *
 * @param style - The element's computed style.
 * @returns Whether no scroll of the page moves the element.
 */
function isPinnedStyle(style: CSSStyleDeclaration): boolean {
  return (
    style.position === 'fixed' ||
    (style.position === 'sticky' && style.bottom !== 'auto')
  )
}

/**
 * Says whether a line or a control of a layer pinned to the frame's window lies in the window's lowest band: the band
 * over which the stage draws its fade, which marks what a reader can scroll to (`DESIGN.md`, "The fade marks only what
 * a reader can scroll to"). A layer pinned there (a docked notice, a panel fixed to the window's foot, a sheet, a
 * popover that opens down into the band) is no more to scroll to: no scroll moves it out from under the fade, which
 * washed out its last buttons for good (#653).
 *
 * {@link useMoreBelow} calls it at each read while the specimen has more below. It reads the frame's document, of the
 * same origin: each part that lies in the band, and the computed position of the part and of the elements around it,
 * once each, until it finds a pinned one. A part that is hidden (`visibility`) or has no box is not drawn, and does not
 * count.
 *
 * @param frameDocument - The frame's document.
 * @param frameWindow - The frame's window, used to read computed styles.
 * @param bandHeightPx - How high the fade is, in the frame's own pixels.
 * @returns Whether a pinned layer has a line or a control under the fade.
 *
 * @example
 * ```ts
 * isFootHeldByPinnedLayer(frame.contentDocument, frame.contentWindow, 64) // => true while a docked notice's buttons stand in the lowest 64px
 * ```
 */
export function isFootHeldByPinnedLayer(
  frameDocument: Document,
  frameWindow: Window,
  bandHeightPx: number,
): boolean {
  const windowHeight = frameDocument.documentElement.clientHeight
  const bandTop = windowHeight - bandHeightPx
  // What each element already said: whether it, or an element around it, is pinned
  const pinnedAnswers = new Map<Element, boolean>()
  const isPinned = (element: Element): boolean => {
    const asked: Element[] = []
    let answer = false
    // From the part outwards to the document's root, until an element pins it or one already answered
    for (
      let around: Element | null = element;
      around !== null && around !== frameDocument.documentElement;
      around = around.parentElement
    ) {
      const known = pinnedAnswers.get(around)
      // An element asked before answers for every element inside it
      if (known !== undefined) {
        answer = known
        break
      }
      asked.push(around)
      // The first element that no scroll moves pins everything inside it
      if (isPinnedStyle(frameWindow.getComputedStyle(around))) {
        answer = true
        break
      }
    }
    // Every element passed on the way shares the answer
    for (const passed of asked) {
      pinnedAnswers.set(passed, answer)
    }
    return answer
  }
  // Each element that a reader reads or presses, until one of a pinned layer lies under the fade
  for (const element of Array.from(frameDocument.body.querySelectorAll('*'))) {
    // A box that is neither a control nor a line of words is no part a fade washes out
    if (!element.matches(PART_SELECTOR) && !holdsWordsOfItsOwn(element)) {
      continue
    }
    const box = element.getBoundingClientRect()
    const isInTheBand =
      box.width > 0 &&
      box.height > 0 &&
      box.bottom > bandTop &&
      box.top < windowHeight
    // A part above the band, below the window or with no box is not under the fade
    if (!isInTheBand) {
      continue
    }
    const { visibility } = frameWindow.getComputedStyle(element)
    // A part the page hides is not drawn
    if (visibility === 'hidden' || visibility === 'collapse') {
      continue
    }
    // The first part of a pinned layer that lies in the band is the answer
    if (isPinned(element)) {
      return true
    }
  }
  return false
}
