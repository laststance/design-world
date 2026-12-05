/**
 * How far a tab is kept from the edge of its track, in px: the width of the fade that says there are more tabs
 * (`--space-32` in `entry-page.css`), so that a tab that is brought into view is not left under it.
 */
export const TAB_REVEAL_MARGIN_PX = 32

/**
 * Half a pixel's worth of room: a scroll position is a fraction of a px on a screen with a device pixel ratio of 2 or
 * 3, so "at the end" is within this of the end, not exactly at it.
 */
const SCROLL_POSITION_TOLERANCE_PX = 1

/** The sizes of a track of tabs that scrolls sideways, as the browser reports them. */
interface TabTrackSizes {
  /** How far the track is scrolled from its start. */
  readonly scrollLeft: number
  /** The width of the track's box without its scrollbar. */
  readonly clientWidth: number
  /** The width of everything in the track. */
  readonly scrollWidth: number
}

/** The sides of a track of tabs that hold more tabs than are in view. */
interface TabTrackEdges {
  readonly hasMoreBefore: boolean
  readonly hasMoreAfter: boolean
}

/**
 * Says on which sides a track of tabs holds more than shows, which the track's edge fades mark.
 *
 * The stage's tab list calls it whenever the track scrolls or changes size. A track whose tabs all fit has no more on
 * either side.
 *
 * @param track - The track's sizes.
 * @returns Whether there are tabs before the first one shown and after the last one shown.
 *
 * @example
 * ```ts
 * tabTrackEdges({ scrollLeft: 0, clientWidth: 342, scrollWidth: 426 }) // => { hasMoreBefore: false, hasMoreAfter: true }
 * tabTrackEdges({ scrollLeft: 84, clientWidth: 342, scrollWidth: 426 }) // => { hasMoreBefore: true, hasMoreAfter: false }
 * ```
 */
export function tabTrackEdges(track: TabTrackSizes): TabTrackEdges {
  return {
    hasMoreBefore: track.scrollLeft > SCROLL_POSITION_TOLERANCE_PX,
    hasMoreAfter:
      track.scrollLeft + track.clientWidth <
      track.scrollWidth - SCROLL_POSITION_TOLERANCE_PX,
  }
}

/**
 * Works out how far to scroll a track of tabs so that one tab lies whole inside it, clear of the fades.
 *
 * The stage's tab list calls it when the variant on the stage changes, so that the selected tab is in view whether it
 * was chosen by the address, a press or a key. A tab that is in view already needs no scroll.
 *
 * @param track - The track's scroll position and width.
 * @param tab - The tab's left edge from the start of the track's content, and its width.
 * @returns The scroll position that shows the tab; the current one when the tab is in view.
 *
 * @example
 * ```ts
 * scrollLeftToReveal({ scrollLeft: 0, clientWidth: 342 }, { left: 300, width: 143 }) // => 133
 * scrollLeftToReveal({ scrollLeft: 0, clientWidth: 342 }, { left: 4, width: 139 }) // => 0
 * scrollLeftToReveal({ scrollLeft: 0, clientWidth: 342 }, { left: 150, width: 400 }) // => 118
 * ```
 */
export function scrollLeftToReveal(
  track: Pick<TabTrackSizes, 'scrollLeft' | 'clientWidth'>,
  tab: { readonly left: number; readonly width: number },
): number {
  const tabRight = tab.left + tab.width
  const viewLeft = track.scrollLeft + TAB_REVEAL_MARGIN_PX
  const viewRight = track.scrollLeft + track.clientWidth - TAB_REVEAL_MARGIN_PX
  const isWiderThanView =
    tab.width > track.clientWidth - 2 * TAB_REVEAL_MARGIN_PX
  // A tab before the view, or one too wide for it (a long name shows from its first word), brings its start to the margin
  if (tab.left < viewLeft || (isWiderThanView && tabRight > viewRight)) {
    return Math.max(0, tab.left - TAB_REVEAL_MARGIN_PX)
  }
  // A tab past the view brings its end to the margin
  if (tabRight > viewRight) {
    return tabRight + TAB_REVEAL_MARGIN_PX - track.clientWidth
  }
  return track.scrollLeft
}
