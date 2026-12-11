/** The row of pills that leads to the sections of a page (`theme.css`, "Section track"): the box that scrolls. */
const TRACK = '.section-track'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far a scroll position may be from an end and still count as at it: a fractional position never reaches it. */
const END_TOLERANCE_PX = 1

/** Width of the edge fade on each side of a scrolling section track (`--space-64` in `theme.css`). */
const FADE_WIDTH_PX = 64

/** Geometry of a section track's visible inner box and its horizontal scroll bounds. */
interface TrackViewport {
  /** Inner left edge of the track in viewport pixels. */
  readonly left: number
  /** Inner right edge of the track in viewport pixels. */
  readonly right: number
  /** Current horizontal scroll offset. */
  readonly scrollLeft: number
  /** Width of the visible scrollport. */
  readonly clientWidth: number
  /** Total scrollable content width. */
  readonly scrollWidth: number
}

/** Horizontal span of a focused pill in viewport pixels. */
interface PillSpan {
  /** Left edge of the pill in viewport pixels. */
  readonly left: number
  /** Right edge of the pill in viewport pixels. */
  readonly right: number
}

/** Which sides of a track hold pills out of sight. */
interface SidesWithMore {
  /** Whether pills lie beyond the start edge. */
  readonly before: boolean
  /** Whether pills lie beyond the end edge. */
  readonly after: boolean
}

/**
 * Says which sides of a scrolling row hold more than the row shows: where its fades are drawn, which the page's CSS ties
 * to the row's scroll itself (`theme.css`, "Section track" in `DESIGN.md`).
 *
 * {@link scrollLeftToRevealPill} calls it to know which fade a focused pill must clear.
 *
 * @param scrollLeft - How far the row has scrolled from its start.
 * @param clientWidth - The width the row shows.
 * @param scrollWidth - The width of everything in the row.
 * @returns Whether pills lie beyond the start and beyond the end; neither when they all fit.
 *
 * @example
 * ```ts
 * sidesWithMore(0, 340, 414) // => { before: false, after: true }
 * sidesWithMore(74, 340, 414) // => { before: true, after: false }
 * sidesWithMore(0, 340, 340) // => { before: false, after: false }
 * ```
 */
export function sidesWithMore(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
): SidesWithMore {
  return {
    before: scrollLeft > END_TOLERANCE_PX,
    after: scrollLeft + clientWidth < scrollWidth - END_TOLERANCE_PX,
  }
}

/**
 * Works out the horizontal scroll position that keeps a keyboard-focused pill clear of a row's sticky edge fades.
 *
 * When a reader tabs through a row that scrolls sideways, the browser may leave the focused pill tucked behind the
 * sticky fade on either end: Chromium and WebKit leave a control where it is once 32px of it shows, whatever the row's
 * `scroll-padding`. This shifts `scrollLeft` just enough to clear the active fade, clamped to the row's scroll bounds,
 * or returns the current `scrollLeft` when the pill already sits in the clear middle band.
 *
 * {@link installSectionTracks} calls it on `focusin` inside any `.section-track`, and {@link installChipRow} inside the
 * search dialog's row of filter chips.
 *
 * @param track - The row's visible viewport span and scroll bounds.
 * @param pill - The focused pill's horizontal span in viewport pixels: with its focus ring, where the ring is to clear
 *   the fade too.
 * @param fadeWidth - How far in from each edge the pill must stand: 64px on a section track, and on the row of chips
 *   its `scroll-padding-inline`, 36px (the 32px fade and the 4px its double ring reaches past a chip).
 * @returns The clamped `scrollLeft` to apply to the row.
 *
 * @example
 * ```ts
 * scrollLeftToRevealPill(
 *   { left: 24, right: 364, scrollLeft: 0, clientWidth: 340, scrollWidth: 500 },
 *   { left: 290, right: 360 },
 *   64,
 * ) // => 60
 * ```
 */
export function scrollLeftToRevealPill(
  track: TrackViewport,
  pill: PillSpan,
  fadeWidth: number,
): number {
  const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
  // A track whose pills all fit needs no scroll
  if (maxScroll <= END_TOLERANCE_PX) {
    return track.scrollLeft
  }
  const { before, after } = sidesWithMore(
    track.scrollLeft,
    track.clientWidth,
    track.scrollWidth,
  )
  const clearStart = track.left + (before ? fadeWidth : 0)
  const clearEnd = track.right - (after ? fadeWidth : 0)
  // Pill sits under or before the start fade: scroll back until it clears the fade, by whole pixels (WebKit keeps a
  // scroll position to whole pixels, and would round a fraction back under the fade)
  if (pill.left < clearStart) {
    return Math.max(
      0,
      Math.min(
        maxScroll,
        Math.floor(track.scrollLeft - (clearStart - pill.left)),
      ),
    )
  }
  // Pill sits under or past the end fade: scroll forward until it clears the fade, by whole pixels
  if (pill.right > clearEnd) {
    return Math.max(
      0,
      Math.min(
        maxScroll,
        Math.ceil(track.scrollLeft + (pill.right - clearEnd)),
      ),
    )
  }
  return track.scrollLeft
}

/**
 * Scrolls a keyboard-focused pill of any section track clear of the track's sticky edge fades, which Chromium and WebKit
 * leave a pill under once 32px of it shows, whatever the track's `scroll-padding`, and keeps each track from being a Tab
 * stop of its own, which Firefox makes of a box that scrolls: the first Tab into the track stopped on the list, with all
 * its pills for a name, before the first pill (#697, as the search dialog's row of chips did). The fades themselves need
 * no script: the page's CSS ties them to where the track is scrolled (`theme.css`).
 *
 * {@link SiteHeader} runs it once per page load from its bundled script, next to the menu's toggle, so that the system
 * page and the exhibitions need no script of their own. A focus move does bubble (`focusin`), so one listener on the
 * document hears every track, whenever the router brought it in; the tracks of each page the router brings in are taken
 * out of the Tab order as the page arrives (`astro:page-load`).
 *
 * @param browserWindow - The window whose document holds the tracks.
 * @returns A function that removes the listeners again.
 *
 * @example
 * ```ts
 * installSectionTracks(window)
 * ```
 */
export function installSectionTracks(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  document.addEventListener(
    'focusin',
    (event) => {
      const target = event.target
      // Only a focusable pill inside a section track needs edge-fade clearance
      if (!(target instanceof HTMLElement)) {
        return
      }
      const track = target.closest<HTMLElement>(TRACK)
      // Focus outside a track, or on the track itself, needs no pill reveal
      if (!track || target === track) {
        return
      }
      const trackBox = track.getBoundingClientRect()
      const innerLeft = trackBox.left + track.clientLeft
      const pillBox = target.getBoundingClientRect()
      const nextScrollLeft = scrollLeftToRevealPill(
        {
          left: innerLeft,
          right: innerLeft + track.clientWidth,
          scrollLeft: track.scrollLeft,
          clientWidth: track.clientWidth,
          scrollWidth: track.scrollWidth,
        },
        pillBox,
        FADE_WIDTH_PX,
      )
      // Shift the track when the focused pill sat under a fade
      if (nextScrollLeft !== track.scrollLeft) {
        track.scrollLeft = nextScrollLeft
      }
    },
    { signal: listeners.signal },
  )
  const leaveTheTabOrder = (): void => {
    // Each track of the page: its pills are the stops, never the list that holds them
    for (const track of document.querySelectorAll<HTMLElement>(TRACK)) {
      track.tabIndex = -1
    }
  }
  document.addEventListener(PAGE_LOAD_EVENT, leaveTheTabOrder, {
    signal: listeners.signal,
  })
  leaveTheTabOrder()
  return (): void => {
    listeners.abort()
  }
}
