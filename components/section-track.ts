/** The row of pills that leads to the sections of a page (`theme.css`, "Section track"): the box that scrolls. */
const TRACK = '.section-track'

/** The router's event once a page is in place, the first load included. */
const PAGE_LOAD_EVENT = 'astro:page-load'

/** How far a scroll position may be from an end and still count as at it: a fractional position never reaches it. */
const END_TOLERANCE_PX = 1

/** Width of the edge fade on each side of a scrolling section track (`--space-64` in `theme.css`). */
const FADE_WIDTH_PX = 64

/** A pill of a track, whose words {@link pillPaddingThatCutsAPill} measures. */
const PILL = 'a.pill'

/** The inline padding of a pill of a track (`--space-16` of `theme.css`), from which {@link fitTrackEnd} moves the least. */
const PILL_PADDING_PX = 16

/** The least inline padding a pill of a track takes: 22px between the words of two pills, with the 2px gap. */
const LEAST_PILL_PADDING_PX = 10

/** The most inline padding a pill of a track takes: 46px between the words of two pills, still under the fade's 64px. */
const MOST_PILL_PADDING_PX = 22

/** How much of a cut pill's words stands in view at least: a fifth of the end fade, which covers them by four fifths there. */
const SEEN_OF_A_CUT_PILL_PX = 0.2 * FADE_WIDTH_PX

/** The custom property of a track that sets its pills' inline padding (`theme.css`, "Section track"). */
const PILL_PADDING_PROPERTY = '--track-pill-padding'

/** The inline paddings a pill may take, nearest the theme's first, the smaller first of two as near. */
const PILL_PADDINGS_PX = Array.from(
  { length: MOST_PILL_PADDING_PX - LEAST_PILL_PADDING_PX + 1 },
  (_, step) => LEAST_PILL_PADDING_PX + step,
).toSorted(
  (a, b) =>
    Math.abs(a - PILL_PADDING_PX) - Math.abs(b - PILL_PADDING_PX) || a - b,
)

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

/** Where the words of one pill stand in its track, in px from the track's inner start while the track is at its start. */
interface PillWords {
  /** Where its first letter begins. */
  readonly start: number
  /** Where its last letter ends. */
  readonly end: number
}

/** A track at its start, as {@link pillPaddingThatCutsAPill} reads it. */
interface TrackAtItsStart {
  /** The words of each pill, in order. */
  readonly words: readonly PillWords[]
  /** The track's inner end: the width it shows. */
  readonly edge: number
  /** The width of everything in the track. */
  readonly contentWidth: number
  /** The inline padding each pill has while the words were measured. */
  readonly padding: number
}

/**
 * Chooses the inline padding of a track's pills that makes its end, at rest, cut a pill through its words: at least a
 * fifth of the fade of that pill's letters in view and the rest past the edge, so that a reader sees that the track goes
 * on. A fade of the capsule's own ground shows only through letters, and where the edge fell between two pills' words
 * (34px at the theme's padding) the track ended on a whole pill and an empty band and read as finished: Five ways to wait
 * at 342px showed "What each one promises" and no letter of the four sections after it (#844, the reviews'
 * `pr832-dr-101`, `pr832-mi-101`). The padding nearest the theme's 16px that does it wins, from 10 to 22px; a padding at
 * which every pill fits needs no sign. A pill's words move by the padding of each side before them: the first pill's by
 * one, the next by three, and so on.
 *
 * {@link fitTrackEnd} calls it for each track that holds more than it shows.
 *
 * @param track - The track at its start, measured at the padding it has.
 * @returns The padding in px; nothing when no padding of the range cuts a pill.
 *
 * @example
 * ```ts
 * // Five ways to wait at 342px: the edge falls 28px past the end of the second pill's words
 * pillPaddingThatCutsAPill({ words: [{ start: 23, end: 86 }, { start: 120, end: 280 }, { start: 314, end: 376 }], edge: 308, contentWidth: 682, padding: 16 })
 * // => 12: "Choosing" moves 20px in, its first 14px of letters in view
 * ```
 */
export function pillPaddingThatCutsAPill(
  track: TrackAtItsStart,
): number | undefined {
  return PILL_PADDINGS_PX.find((padding) => {
    const change = padding - track.padding
    // A padding at which every pill fits leaves nothing past the edge to show
    if (
      track.contentWidth + 2 * track.words.length * change <=
      track.edge + END_TOLERANCE_PX
    ) {
      return true
    }
    // A pill whose words start well inside the edge and end past it
    return track.words.some((words, index) => {
      const moved = (2 * index + 1) * change
      return (
        words.start + moved <= track.edge - SEEN_OF_A_CUT_PILL_PX &&
        words.end + moved > track.edge
      )
    })
  })
}

/**
 * Sets the inline padding of a track's pills so that its end cuts a pill at rest ({@link pillPaddingThatCutsAPill}), or
 * leaves the theme's padding where it does already, or where the track holds no more than it shows.
 *
 * {@link installSectionTracks} calls it for each track as its page arrives, once the site's faces have loaded, and when
 * the window changes size.
 *
 * @param browserWindow - The window whose document holds the track.
 * @param track - The track, a box that scrolls sideways.
 */
function fitTrackEnd(browserWindow: Window, track: HTMLElement): void {
  track.style.removeProperty(PILL_PADDING_PROPERTY)
  const pills = [...track.querySelectorAll<HTMLElement>(PILL)]
  const [firstPill] = pills
  // A track whose pills all fit shows no edge to cut
  if (
    firstPill === undefined ||
    track.scrollWidth <= track.clientWidth + END_TOLERANCE_PX
  ) {
    return
  }
  const origin =
    track.getBoundingClientRect().left + track.clientLeft - track.scrollLeft
  const words = pills.map((pill) => {
    const range = track.ownerDocument.createRange()
    range.selectNodeContents(pill)
    const box = range.getBoundingClientRect()
    return { start: box.left - origin, end: box.right - origin }
  })
  const padding = Number.parseFloat(
    browserWindow.getComputedStyle(firstPill).paddingInlineStart,
  )
  const fitted = pillPaddingThatCutsAPill({
    words,
    edge: track.clientWidth,
    contentWidth: track.scrollWidth,
    padding,
  })
  // The theme's padding stays where it cuts a pill already, or where no padding of the range does
  if (fitted !== undefined && fitted !== padding) {
    track.style.setProperty(PILL_PADDING_PROPERTY, `${String(fitted)}px`)
  }
}

/**
 * Scrolls a keyboard-focused pill of any section track clear of the track's sticky edge fades, which Chromium and WebKit
 * leave a pill under once 32px of it shows, whatever the track's `scroll-padding`; a pill that a press focuses stays where
 * the press found it, so that the press ends on the pill it began on (#989). It keeps each track from being a Tab
 * stop of its own, which Firefox makes of a box that scrolls: the first Tab into the track stopped on the list, with all
 * its pills for a name, before the first pill (#697, as the search dialog's row of chips did). The fades themselves need
 * no script: the page's CSS ties them to where the track is scrolled (`theme.css`). It also sets each track's pills'
 * padding so that the track's end cuts a pill at rest ({@link fitTrackEnd}), as each page arrives, once the site's faces
 * have loaded (a face that arrives late changes the words' widths), and when the window changes size.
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
      // Focus outside a track, or on the track itself, needs no pill reveal; nor does a pill that a press focused (no
      // `:focus-visible`): Chromium and Firefox focus a link at the press, and a track moved then slid the pill from
      // under the pointer before the press ended, so the click went to the list (#989)
      if (!track || target === track || !target.matches(':focus-visible')) {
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
  const fitEveryTrack = (): void => {
    // Each track of the page, the one a window too narrow for it scrolls included
    for (const track of document.querySelectorAll<HTMLElement>(TRACK)) {
      fitTrackEnd(browserWindow, track)
    }
  }
  let isFitAsked = false
  const fitInTheNextFrame = (): void => {
    // One fit a frame, however many resizes the frame brings
    if (isFitAsked) {
      return
    }
    isFitAsked = true
    browserWindow.requestAnimationFrame(() => {
      isFitAsked = false
      fitEveryTrack()
    })
  }
  const arrive = (): void => {
    // Each track of the page: its pills are the stops, never the list that holds them
    for (const track of document.querySelectorAll<HTMLElement>(TRACK)) {
      track.tabIndex = -1
    }
    fitEveryTrack()
    // The faces may change the words' widths once they have loaded; a browser that tells nothing of its faces has none to wait for
    if ('fonts' in document) {
      void document.fonts.ready.then(() => {
        // A page whose listeners are gone needs no fit
        if (!listeners.signal.aborted) {
          fitEveryTrack()
        }
      })
    }
  }
  document.addEventListener(PAGE_LOAD_EVENT, arrive, {
    signal: listeners.signal,
  })
  browserWindow.addEventListener('resize', fitInTheNextFrame, {
    passive: true,
    signal: listeners.signal,
  })
  arrive()
  return (): void => {
    listeners.abort()
  }
}
