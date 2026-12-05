/**
 * Works out how far a scroller must scroll to bring the bottom of a box into view: the box's bottom edge past the
 * scroller's bottom edge, and nothing when the box already ends inside it.
 *
 * The specimen calls it when a field raises the keyboard, which lies below the window on a phone, so that the keys are
 * on the screen as they are on a device. It scrolls the one scroller and never the page round the frame.
 *
 * @param boxBottomPx - Where the box ends, in the window's pixels.
 * @param scrollerBottomPx - Where the scroller ends, in the window's pixels.
 * @returns How many pixels to scroll down; 0 where the box is in view already.
 *
 * @example
 * ```ts
 * scrollDeltaToReveal(1236, 844) // => 392
 * scrollDeltaToReveal(700, 844) // => 0
 * ```
 */
export function scrollDeltaToReveal(
  boxBottomPx: number,
  scrollerBottomPx: number,
): number {
  return Math.max(0, boxBottomPx - scrollerBottomPx)
}
