/** A link of a decision page's contents ("On this page"), which leads to the heading of one part of the page. */
const CONTENTS_LINK = '.decision-contents a[href^="#"]'

/** The mark of the link to the part on screen, as Blume's own "On this page" marks it (`aria-current`). */
const PART_ON_SCREEN = 'location'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far from the line its link puts it a heading may stand and still count as there: a position may be a fraction. */
const LANDED_TOLERANCE_PX = 1

/** How far from the end of the page a scroll position may be and still count as at it. */
const PAGE_END_TOLERANCE_PX = 2

/** Where a part's heading stands now, and where a press on its link puts it. */
interface PlacedHeading {
  /** The heading's top, in pixels from the top of the window. */
  readonly top: number
  /** The top a press on the heading's link scrolls it to: the page's `scroll-padding-top` and its own `scroll-margin-top`. */
  readonly landing: number
}

/**
 * Says which part of a decision page is on screen, so that its contents mark that part's link (the contents are a
 * scrollspy: `DESIGN.md`, "The decision page", #813). A part is on screen once its heading has come up to the line a press
 * on its link scrolls it to, so that the mark lands where the press lands; before any has, the first part is; at the end
 * of the page the last part is, which a short last part could never reach otherwise.
 *
 * {@link installDecisionContents} calls it on every frame the page scrolls.
 *
 * @param headings - Each part's heading, in the order of the page.
 * @param isAtPageEnd - Whether the page is scrolled to its end.
 * @returns The index of the part on screen; -1 for a page with no part.
 *
 * @example
 * ```ts
 * partOnScreen([{ top: -400, landing: 72 }, { top: 70, landing: 72 }, { top: 600, landing: 168 }], false) // => 1
 * partOnScreen([{ top: 300, landing: 72 }, { top: 900, landing: 72 }], false) // => 0
 * partOnScreen([{ top: -400, landing: 72 }, { top: 500, landing: 168 }], true) // => 1
 * ```
 */
export function partOnScreen(
  headings: readonly PlacedHeading[],
  isAtPageEnd: boolean,
): number {
  // At the end of the page the last part is on screen, however short it is
  if (isAtPageEnd) {
    return headings.length - 1
  }
  const lastComeUp = headings.findLastIndex(
    (heading) => heading.top <= heading.landing + LANDED_TOLERANCE_PX,
  )
  // Before the first heading has come up, the first part is the one the reader is coming to
  return headings.length === 0 ? -1 : Math.max(lastComeUp, 0)
}

/** A link of the contents and the heading it leads to. */
interface ContentsRow {
  readonly link: HTMLAnchorElement
  readonly heading: HTMLElement
}

/**
 * Lists the links of the page's contents with the heading each leads to, leaving out a link whose heading is missing or
 * drawn nowhere (no box), which no scroll can bring up.
 *
 * @param document - The page.
 * @returns The rows, in the order of the contents.
 */
function contentsRowsOf(document: Document): ContentsRow[] {
  return [...document.querySelectorAll<HTMLAnchorElement>(CONTENTS_LINK)]
    .map((link) => ({
      link,
      heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
    }))
    .filter(
      (row): row is ContentsRow =>
        row.heading !== null && row.heading.getClientRects().length > 0,
    )
}

/**
 * Measures where a heading stands and where a press on its link puts it.
 *
 * @param browserWindow - The window that scrolls.
 * @param heading - The heading.
 * @returns Its place now and its landing line.
 */
function placeOf(browserWindow: Window, heading: HTMLElement): PlacedHeading {
  const scrollPadding = Number.parseFloat(
    browserWindow.getComputedStyle(browserWindow.document.documentElement)
      .scrollPaddingTop,
  )
  const scrollMargin = Number.parseFloat(
    browserWindow.getComputedStyle(heading).scrollMarginTop,
  )
  return {
    top: heading.getBoundingClientRect().top,
    // A scroll padding of `auto` reads as no number, and so as none
    landing:
      (Number.isNaN(scrollPadding) ? 0 : scrollPadding) +
      (Number.isNaN(scrollMargin) ? 0 : scrollMargin),
  }
}

/**
 * Makes the contents of a decision page a scrollspy: the link of the part on screen carries `aria-current="location"`,
 * which `decision-page.css` draws as the page tree draws "you are here", and it follows the page as a wheel, a finger or
 * the keyboard scrolls it. A press on a link marks that link at once and holds the mark there while the page scrolls to
 * its part, so that the mark does not run through the parts in between (the Scrollspy entry's checks); the hold ends once
 * the part's heading has arrived at its line, when the scroll the press started ends, or at the reader's own wheel,
 * finger, key or Back, whichever comes first. The end of a scroll from before the press, which WebKit and Firefox can
 * send just after it, is not that end (the page stands where the press found it), nor is the end of the page when the
 * part could not come up to its line (a short last part in a tall window): the press names the part the reader asked
 * for.
 *
 * {@link DecisionPage} runs it once per page load from its bundled script. One listener on the window and the document
 * hears every page the router brings in, and each page is marked as it arrives (`astro:page-load`); a page with no
 * contents is left alone.
 *
 * @param browserWindow - The window whose document holds the contents.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installDecisionContents(window)
 * ```
 */
export function installDecisionContents(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  const { signal } = listeners
  let pressedLink: HTMLAnchorElement | null = null
  let scrollAtPress = 0
  let isMarkAsked = false

  const mark = (): void => {
    const rows = contentsRowsOf(document)
    const places = rows.map(({ heading }) => placeOf(browserWindow, heading))
    const pressedIndex = rows.findIndex(({ link }) => link === pressedLink)
    const pressedPlace = places[pressedIndex]
    // A pressed part whose heading has arrived at its line, from below or from above, or one the page no longer holds,
    // holds the mark no more
    if (
      pressedPlace === undefined ||
      Math.abs(pressedPlace.top - pressedPlace.landing) <= LANDED_TOLERANCE_PX
    ) {
      pressedLink = null
    }
    const current =
      pressedLink ?? rows[partOnScreen(places, isAtPageEnd())]?.link ?? null
    // Exactly one link carries the mark: the one of the part on screen
    for (const { link } of rows) {
      // The part on screen is marked, every other link unmarked
      if (link === current) {
        link.setAttribute('aria-current', PART_ON_SCREEN)
      } else {
        link.removeAttribute('aria-current')
      }
    }
  }

  const isAtPageEnd = (): boolean =>
    browserWindow.innerHeight + browserWindow.scrollY >=
    document.documentElement.scrollHeight - PAGE_END_TOLERANCE_PX

  const isPressedPartOutOfReach = (): boolean => {
    const heading = contentsRowsOf(document).find(
      ({ link }) => link === pressedLink,
    )?.heading
    // No press holds the mark, or the page that holds its part is gone
    if (heading === undefined) {
      return false
    }
    const place = placeOf(browserWindow, heading)
    return isAtPageEnd() && place.top > place.landing + LANDED_TOLERANCE_PX
  }

  const giveTheMarkBack = (): void => {
    // Only a press holds the mark, and only the reader's own scroll or Back takes it from the press
    if (pressedLink === null) {
      return
    }
    pressedLink = null
    markInTheNextFrame()
  }

  const markInTheNextFrame = (): void => {
    // One measure a frame, however many scroll events the frame brings
    if (isMarkAsked) {
      return
    }
    isMarkAsked = true
    browserWindow.requestAnimationFrame(() => {
      isMarkAsked = false
      mark()
    })
  }

  browserWindow.addEventListener('scroll', markInTheNextFrame, {
    passive: true,
    signal,
  })
  browserWindow.addEventListener('resize', markInTheNextFrame, {
    passive: true,
    signal,
  })
  // The reader's own wheel, finger or key, or Back, ends a press's hold at once, wherever the press's scroll stands
  for (const type of ['wheel', 'touchstart', 'keydown', 'popstate']) {
    browserWindow.addEventListener(type, giveTheMarkBack, {
      passive: true,
      signal,
    })
  }
  browserWindow.addEventListener(
    'scrollend',
    () => {
      // The end of a scroll from before the press, which a browser can send just after it, ends where the press found
      // the page: it leaves the hold in place
      if (pressedLink !== null && browserWindow.scrollY === scrollAtPress) {
        return
      }
      // A part the page ended before it could bring up to its line is still the one the reader asked for
      if (isPressedPartOutOfReach()) {
        return
      }
      // A scroll that ends, even one a wheel cut short, gives the mark back to the part on screen
      pressedLink = null
      mark()
    },
    { signal },
  )
  document.addEventListener(
    'click',
    (event) => {
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>(CONTENTS_LINK)
          : null
      // Only a press on a link of the contents moves the mark ahead of the scroll
      if (link === null) {
        return
      }
      pressedLink = link
      scrollAtPress = browserWindow.scrollY
      mark()
    },
    { signal },
  )
  document.addEventListener(
    PAGE_LOAD_EVENT,
    () => {
      pressedLink = null
      mark()
    },
    { signal },
  )
  mark()
  return (): void => {
    listeners.abort()
  }
}
