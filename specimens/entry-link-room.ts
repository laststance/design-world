/** The band's own measures (`SpecimenDocument.astro`): the pill's height, and the room round it, in px. */
const PILL_HEIGHT_PX = 44
const BAND_PADDING_PX = 16

/** The width the pill is taken to have before it was ever drawn, in px: about the longest entry's title. */
const UNMEASURED_PILL_WIDTH_PX = 240

/**
 * Tells whether a layer of the specimen holds the page: an open dialog or sheet locks the page's scroll, as Base UI's
 * own lock does, by an `overflow` of `hidden` or `clip` on the box that scrolls the window (`<html>` when it scrolls on
 * its own, `<body>` otherwise).
 *
 * {@link watchEntryLinkRoom} asks it each time the page changes.
 *
 * @param view - The specimen page's window.
 * @returns Whether the page's scroll is locked.
 *
 * @example
 * ```ts
 * isPageHeld(window) // => true while the Manage cookies dialog is open
 * ```
 */
export function isPageHeld(view: Window): boolean {
  const rootOverflow = view.getComputedStyle(
    view.document.documentElement,
  ).overflowY
  // The window scrolls by <html> when <html> has an overflow of its own, and by <body> otherwise
  return /auto|scroll|hidden|clip/u.test(rootOverflow)
    ? /hidden|clip/u.test(rootOverflow)
    : /hidden|clip/u.test(view.getComputedStyle(view.document.body).overflowY)
}

/**
 * Tells whether a layer fixed to the window stands where the pill stands once the page is scrolled to its end: the
 * pill's box at the window's foot (16px in from the left and from the foot), asked of the browser at its corners and its
 * middle. A point counts when an element there, other than the band, is fixed to the window or stands in one that is.
 *
 * {@link watchEntryLinkRoom} asks it each time the page changes, with the pill's last measured width.
 *
 * @param view - The specimen page's window.
 * @param band - The band that holds the pill, which never counts.
 * @param pillWidth - The pill's width, in px.
 * @returns Whether a fixed layer takes the pill's place at the page's end.
 *
 * @example
 * ```ts
 * isFootTaken(window, band, 120) // => true on a page whose bar is fixed to the window's foot
 * ```
 */
export function isFootTaken(
  view: Window,
  band: Element,
  pillWidth: number,
): boolean {
  const bottom = view.innerHeight - BAND_PADDING_PX
  const top = bottom - PILL_HEIGHT_PX
  const left = BAND_PADDING_PX
  const right = left + pillWidth
  const xs = [left + 1, (left + right) / 2, right - 1]
  const ys = [top + 1, (top + bottom) / 2, bottom - 1]
  const isFixed = new Map<Element, boolean>()
  /** Tells whether an element, or one that holds it, is fixed to the window. */
  const standsInFixed = (element: Element | null): boolean => {
    // The page's own root is no layer
    if (element === null || element === view.document.body) {
      return false
    }
    const known = isFixed.get(element)
    // Each element is asked once
    if (known !== undefined) {
      return known
    }
    const answer =
      view.getComputedStyle(element).position === 'fixed' ||
      standsInFixed(element.parentElement)
    isFixed.set(element, answer)
    return answer
  }
  return xs.some((x) =>
    ys.some((y) =>
      view.document
        .elementsFromPoint(x, y)
        .some((element) => !band.contains(element) && standsInFixed(element)),
    ),
  )
}

/**
 * Keeps the band that links a specimen page's entry out of the way of the specimen's layers (#886): it leaves the page
 * while a layer holds the page (an open dialog locks its scroll) or while a layer fixed to the window stands where the
 * pill would stand at the page's end, and comes back when the layer has gone. The layer wins wherever the two cannot
 * both be seen: the pill is never drawn or pressed over a layer's control, and never stands covered, where neither a
 * finger nor the keyboard could reach it. Gone, the band adds no room to the page either, so that a browser that scrolls
 * a focused control into its padded window (Firefox) has no room to scroll a page that fits its window.
 *
 * {@link SpecimenEntryLink} calls it once the band is in the page, and calls what it returns when it leaves.
 *
 * @param view - The specimen page's window.
 * @param band - The band.
 * @returns The function that stops watching.
 *
 * @example
 * ```ts
 * const stop = watchEntryLinkRoom(window, band)
 * ```
 */
export function watchEntryLinkRoom(
  view: Window,
  band: HTMLElement,
): () => void {
  let pillWidth = UNMEASURED_PILL_WIDTH_PX
  const decide = (): void => {
    const pill = band.firstElementChild
    // The pill's width is read while it is drawn, and kept for the moments it is not
    if (!band.hidden && pill !== null) {
      pillWidth = pill.getBoundingClientRect().width || pillWidth
    }
    const shouldLeave = isPageHeld(view) || isFootTaken(view, band, pillWidth)
    // Only a change is written: the band's own attribute is one of those watched
    if (band.hidden !== shouldLeave) {
      band.hidden = shouldLeave
    }
  }
  decide()
  const observer = new MutationObserver(decide)
  observer.observe(view.document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'class', 'hidden', 'open', 'inert'],
    childList: true,
    subtree: true,
  })
  view.addEventListener('resize', decide)
  return (): void => {
    observer.disconnect()
    view.removeEventListener('resize', decide)
  }
}
