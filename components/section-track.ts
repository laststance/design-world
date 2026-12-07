/** The row of pills that leads to the sections of a page (`theme.css`, "Section track"): the box that scrolls. */
const TRACK = '.section-track'

/** The Astro router's event that fires on the first load and after every change of page. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far a scroll position may be from an end and still count as at it: a fractional position never reaches it. */
const END_TOLERANCE_PX = 1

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
 * Keeps every section track of the page marked with the sides that hold more pills, so that a reader on a phone sees
 * that a row which stops at its edge goes on: after the page loads, after the router swaps a page in, on each scroll
 * of a track, on a change of the window's width and when a face arrives and the pills change their width.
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
  document.addEventListener(PAGE_LOAD_EVENT, observeAll, {
    signal: listeners.signal,
  })
  observeAll()
  return (): void => {
    listeners.abort()
    observer.disconnect()
  }
}
