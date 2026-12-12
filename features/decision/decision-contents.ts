/**
 * A link of a decision page's contents ("On this page"), which leads to the heading of one part of the page: in the
 * column beside the article from 64rem, or in the row stuck under the top bar below it. Each part has a link in each.
 */
const CONTENTS_LINK =
  ':is(.decision-contents, .decision-contents-row) a[href^="#"]'

/** The row of the contents below 64rem: a section track, a box that scrolls sideways. */
const CONTENTS_ROW = '.decision-contents-row .section-track'

/** The band the row stands on, stuck under the top bar below 64rem. */
const CONTENTS_BAND = '.decision-contents-row'

/** The mark the band carries while the end of the reading part has pushed it up from under the top bar: it is gone. */
const BAND_GONE_MARK = 'data-band-gone'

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
 * Says where the row of the contents should stand so that its marked link is in its middle: clear of the fades at both
 * edges, with the parts before and after it beside it, as far as the row can scroll.
 *
 * {@link revealMarkInTheRow} calls it after each move of the mark.
 *
 * @param row - The row: where its inner box starts, how wide it shows and holds, and how far it has scrolled.
 * @param marked - Where the marked link stands, in the same coordinates as the row's start.
 * @returns The row's scroll from its start, in whole px.
 *
 * @example
 * ```ts
 * scrollLeftToCentreMark({ left: 17, scrollLeft: 0, clientWidth: 356, scrollWidth: 900 }, { left: 500, width: 100 }) // => 355
 * scrollLeftToCentreMark({ left: 17, scrollLeft: 0, clientWidth: 356, scrollWidth: 900 }, { left: 30, width: 100 }) // => 0
 * ```
 */
export function scrollLeftToCentreMark(
  row: {
    readonly left: number
    readonly scrollLeft: number
    readonly clientWidth: number
    readonly scrollWidth: number
  },
  marked: { readonly left: number; readonly width: number },
): number {
  const centre = marked.left + marked.width / 2 - row.left + row.scrollLeft
  const furthest = Math.max(0, row.scrollWidth - row.clientWidth)
  return Math.round(
    Math.min(furthest, Math.max(0, centre - row.clientWidth / 2)),
  )
}

/**
 * Scrolls the row of the contents sideways so that its marked link stands in its middle once the mark has moved: as the
 * page scrolls, the mark goes to links the row has not shown yet, and a phone must see it move. A row that is not drawn
 * (from 64rem, where the column stands beside the article) has no box and stays.
 *
 * {@link installDecisionContents} calls it after each move of the mark.
 *
 * @param document - The page.
 */
function revealMarkInTheRow(document: Document): void {
  const row = document.querySelector<HTMLElement>(CONTENTS_ROW)
  const marked = row?.querySelector<HTMLElement>(
    `a[aria-current="${PART_ON_SCREEN}"]`,
  )
  // No row, no link of it marked, or a row that is not drawn and so shows nothing
  if (!row || !marked || row.clientWidth === 0) {
    return
  }
  const box = marked.getBoundingClientRect()
  const left = scrollLeftToCentreMark(
    {
      left: row.getBoundingClientRect().left + row.clientLeft,
      scrollLeft: row.scrollLeft,
      clientWidth: row.clientWidth,
      scrollWidth: row.scrollWidth,
    },
    { left: box.left, width: box.width },
  )
  // A row that stands elsewhere moves to its marked link
  if (left !== row.scrollLeft) {
    row.scrollLeft = left
  }
}

/**
 * Says whether the band of the contents stands above the place it sticks to: the band sticks inside the reading part,
 * and where the page's foot under that part is taller than the window below the band (760px at 390px, against 706px of
 * an 844px window), the part's end comes up into the band's place before the page ends and pushes it up behind the top
 * bar (#883: the band stood at 10..84px under a bar of 0..64px, its pills faint through the glass and, in WebKit, deaf
 * to a tap).
 *
 * {@link showTheBandWholeOrNone} calls it on every frame the page scrolls.
 *
 * @param bandTop - The band's top, in px from the top of the window.
 * @param stuckTop - The top the band sticks to: the foot of the top bar.
 * @returns Whether the band stands higher than its place, by more than the fraction of a pixel a scroll can leave.
 *
 * @example
 * ```ts
 * isBandPushedUp(10, 64) // => true
 * isBandPushedUp(64, 64) // => false
 * isBandPushedUp(900, 64) // => false: the band still stands in the page's flow, below its place
 * ```
 */
export function isBandPushedUp(bandTop: number, stuckTop: number): boolean {
  return bandTop < stuckTop - LANDED_TOLERANCE_PX
}

/**
 * Hides the band of the contents whole while the end of the reading part pushes it up from under the top bar, and
 * shows it again once it stands whole in its place: a band half behind the bar showed its pills through the bar's glass
 * and took no tap there. `decision-page.css` draws the mark ({@link BAND_GONE_MARK}). A band that is not drawn (from
 * 64rem) is left alone.
 *
 * {@link installDecisionContents} calls it with each measure of the mark.
 *
 * @param browserWindow - The window that scrolls.
 */
function showTheBandWholeOrNone(browserWindow: Window): void {
  const band = browserWindow.document.querySelector(CONTENTS_BAND)
  // No band on the page, or one that is not drawn
  if (band === null || band.getClientRects().length === 0) {
    return
  }
  const isGone = isBandPushedUp(
    band.getBoundingClientRect().top,
    Number.parseFloat(browserWindow.getComputedStyle(band).top),
  )
  // Only a change is written, so that a frame that moves nothing writes nothing
  if (isGone !== band.hasAttribute(BAND_GONE_MARK)) {
    band.toggleAttribute(BAND_GONE_MARK, isGone)
  }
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
 * the keyboard scrolls it. Below 64rem the contents are a row stuck under the top bar, which scrolls sideways to keep its
 * marked link in view as the mark moves ({@link revealMarkInTheRow}), and which is gone whole while the end of the
 * reading part pushes it up behind the bar ({@link showTheBandWholeOrNone}). A press on a link marks that link at once and holds the mark there while the page scrolls to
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
  let isRevealAsked = false

  const mark = (): void => {
    const rows = contentsRowsOf(document)
    // Each part once, though the column and the row each have a link to it
    const headings = [...new Set(rows.map(({ heading }) => heading))]
    const places = headings.map((heading) => placeOf(browserWindow, heading))
    const pressedHeading = rows.find(
      ({ link }) => link === pressedLink,
    )?.heading
    const pressedPlace =
      pressedHeading === undefined
        ? undefined
        : places[headings.indexOf(pressedHeading)]
    // A pressed part whose heading has arrived at its line, from below or from above, or one the page no longer holds,
    // holds the mark no more
    if (
      pressedPlace === undefined ||
      Math.abs(pressedPlace.top - pressedPlace.landing) <= LANDED_TOLERANCE_PX
    ) {
      pressedLink = null
    }
    const current =
      pressedLink === null
        ? headings[partOnScreen(places, isAtPageEnd())]
        : pressedHeading
    let hasMoved = false
    // One part carries the mark, in the column and in the row alike: the part on screen
    for (const { link, heading } of rows) {
      const isCurrent = heading === current
      // A link that already shows what it should is left as it is, so that a frame that moves nothing writes nothing
      if (isCurrent === link.hasAttribute('aria-current')) {
        continue
      }
      hasMoved = true
      // The part on screen is marked, every other link unmarked
      if (isCurrent) {
        link.setAttribute('aria-current', PART_ON_SCREEN)
      } else {
        link.removeAttribute('aria-current')
      }
    }
    // The row follows the mark when it moves, or when the window changes size (a row that comes into being as a window
    // narrows past 64rem stood at its start), so that a reader who slides the row keeps it where they put it
    if (hasMoved || isRevealAsked) {
      revealMarkInTheRow(document)
    }
    isRevealAsked = false
    showTheBandWholeOrNone(browserWindow)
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
  browserWindow.addEventListener(
    'resize',
    () => {
      isRevealAsked = true
      markInTheNextFrame()
    },
    {
      passive: true,
      signal,
    },
  )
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
