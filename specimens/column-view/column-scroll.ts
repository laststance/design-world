/**
 * Where the column view's strip scrolls to after a move, and which of its edges fade, as plain numbers: the newest
 * column whole in sight when the path outgrows the strip (check 5 of the entry), the focused column whole and clear of
 * the fade too, and a fade over each edge past which columns lie (`DESIGN.md`, "A scroll area shows that more lies
 * beyond its edge").
 */

/** How wide the fade over an edge of the strip is, in CSS pixels: the `w-4` of its classes. */
const STRIP_FADE_WIDTH_PX = 16

/** What {@link scrollLeftFor} needs to know of the strip, in CSS pixels from the start of what it scrolls. */
interface StripPlace {
  /** The left edge of the column that holds the focus. */
  readonly focusedLeft: number
  /** The width of the column that holds the focus. */
  readonly focusedWidth: number
  /** The right edge of the newest column, the last one. */
  readonly newestRight: number
  /** The width the strip shows. */
  readonly clientWidth: number
}

/**
 * Tells how far the strip scrolls sideways after a move: as far as it takes to show the newest column whole at its right
 * edge, where no fade is then drawn, so that the earliest column leaves on the left under the fade. Where the focused
 * column would then leave too, or stand under that fade (the reader went Left in a strip that holds two columns), the
 * focused column stands whole in the middle of the strip instead, since the reader moved there, with a part of a column
 * on each side of it under the fades: an edge that fell between two columns would show nothing of the columns past it.
 *
 * The view calls it after each move and each press, and when the strip changes its width.
 *
 * @param place - Where the focused and the newest column stand, and the strip's width.
 * @returns The scroll position.
 *
 * @example
 * ```ts
 * scrollLeftFor({ focusedLeft: 288, focusedWidth: 144, newestRight: 576, clientWidth: 310 }) // => 266
 * scrollLeftFor({ focusedLeft: 144, focusedWidth: 144, newestRight: 720, clientWidth: 310 }) // => 61
 * scrollLeftFor({ focusedLeft: 0, focusedWidth: 144, newestRight: 576, clientWidth: 1100 }) // => 0
 * ```
 */
export function scrollLeftFor(place: StripPlace): number {
  const toShowNewest = Math.max(place.newestRight - place.clientWidth, 0)
  // The newest column stands at the right edge where the focused one stays whole and clear of the fade beside it
  if (toShowNewest <= Math.max(place.focusedLeft - STRIP_FADE_WIDTH_PX, 0)) {
    return toShowNewest
  }
  return Math.max(
    Math.round(
      place.focusedLeft - (place.clientWidth - place.focusedWidth) / 2,
    ),
    0,
  )
}

/** What {@link edgesWithMoreOf} reads of the strip. */
interface StripScroll {
  readonly scrollLeft: number
  readonly clientWidth: number
  readonly scrollWidth: number
}

/** The edges of the strip past which columns lie, which the view fades. */
interface EdgesWithMore {
  readonly start: boolean
  readonly end: boolean
}

/**
 * Tells past which edges of the strip columns lie: the view fades those edges, and none at the end of the path. A
 * browser may scroll by a fraction of a pixel short of either end, so less than one pixel more is none.
 *
 * The view calls it at each scroll of the strip and each change of its width.
 *
 * @param scroll - The strip's scroll and widths.
 * @returns Whether columns lie past its start and past its end.
 *
 * @example
 * ```ts
 * edgesWithMoreOf({ scrollLeft: 124, clientWidth: 308, scrollWidth: 432 }) // => { start: true, end: false }
 * ```
 */
export function edgesWithMoreOf(scroll: StripScroll): EdgesWithMore {
  return {
    start: scroll.scrollLeft >= 1,
    end: scroll.scrollLeft + scroll.clientWidth < scroll.scrollWidth - 1,
  }
}
