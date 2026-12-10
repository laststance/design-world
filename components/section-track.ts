/** The row of pills that leads to the sections of a page (`theme.css`, "Section track"): the box that scrolls. */
const TRACK = '.section-track'

/** The Astro router's event that fires on the first load and after every change of page. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far a scroll position may be from an end and still count as at it: a fractional position never reaches it. */
const END_TOLERANCE_PX = 1

/** Width of the edge fade on each side of a scrolling section track (`--space-56` in `theme.css`). */
const FADE_WIDTH_PX = 56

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
 * Says which sides of a scrolling row hold more than the row shows.
 *
 * {@link markSectionTrack} calls it on each scroll and each change of the track's size.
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
 * Marks a track with the sides that hold pills out of sight (`data-more-before`, `data-more-after`), which the page's
 * CSS draws as a fade at that end, as the stage's row of tabs does ("Section track" in `DESIGN.md`).
 *
 * @param track - The scroll box of a section track.
 *
 * @example
 * ```ts
 * markSectionTrack(document.querySelector('.section-track'))
 * ```
 */
export function markSectionTrack(track: HTMLElement): void {
  const { before, after } = sidesWithMore(
    track.scrollLeft,
    track.clientWidth,
    track.scrollWidth,
  )
  track.toggleAttribute('data-more-before', before)
  track.toggleAttribute('data-more-after', after)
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
 * @param fadeWidth - How wide each edge fade is: 56px on a section track, 32px on the row of chips.
 * @returns The clamped `scrollLeft` to apply to the row.
 *
 * @example
 * ```ts
 * scrollLeftToRevealPill(
 *   { left: 24, right: 364, scrollLeft: 0, clientWidth: 340, scrollWidth: 500 },
 *   { left: 290, right: 360 },
 *   56,
 * ) // => 52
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
 * Keeps every section track of the page marked with the sides that hold more pills, and scrolls keyboard-focused pills
 * clear of the sticky edge fades: after the page loads, after the router swaps a page in, on each scroll or focus move
 * inside a track, on a change of the window's width and when a face arrives and the pills change their width.
 *
 * {@link SiteHeader} runs it once per page load from its bundled script, next to the menu's toggle, so that the system
 * page and the exhibitions need no script of their own. A scroll does not bubble, so one listener on the document in
 * the capture phase hears every track, whenever the router brought it in.
 *
 * @param browserWindow - The window whose document holds the tracks.
 * @returns A function that removes the listeners and the observer again.
 *
 * @example
 * ```ts
 * installSectionTracks(window)
 * ```
 */
export function installSectionTracks(browserWindow: Window): () => void {
  const { document } = browserWindow
  const listeners = new AbortController()
  const tracks = (): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>(TRACK),
  ]
  const markAll = (): void => {
    // Each track of the page in turn
    for (const track of tracks()) {
      markSectionTrack(track)
    }
  }
  // A pill that changes its width (a face arrives) or a track that changes its own is a new measure
  const observer = new ResizeObserver(markAll)
  const observeAll = (): void => {
    observer.disconnect()
    // The track and each pill in it: the track's own box does not change when a pill does
    for (const track of tracks()) {
      observer.observe(track)
      // Each pill of the track
      for (const pill of track.children) {
        observer.observe(pill)
      }
    }
    markAll()
  }
  document.addEventListener(
    'scroll',
    (event) => {
      // Only a section track is marked; the page and every other box that scrolls are none of this
      if (event.target instanceof HTMLElement && event.target.matches(TRACK)) {
        markSectionTrack(event.target)
      }
    },
    { capture: true, passive: true, signal: listeners.signal },
  )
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
      // Shift the track and refresh its fade marks when the focused pill sat under a fade
      if (nextScrollLeft !== track.scrollLeft) {
        track.scrollLeft = nextScrollLeft
        markSectionTrack(track)
      }
    },
    { signal: listeners.signal },
  )
  document.addEventListener(PAGE_LOAD_EVENT, observeAll, {
    signal: listeners.signal,
  })
  observeAll()
  return (): void => {
    listeners.abort()
    observer.disconnect()
  }
}
