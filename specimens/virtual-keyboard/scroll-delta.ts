/** The room kept between a field and the keyboard's top edge once the field is brought out from behind the keyboard. */
const CLEARANCE_PX = 8

/**
 * Works out how far a scroller must scroll to bring a field out from behind the keyboard: the field's bottom edge, with a
 * little room for its focus ring, above the keyboard's top edge, and nothing when the field is above the keyboard
 * already. A field that is in view is never moved, so that a press on it moves nothing under the pointer
 * (`DESIGN.md`, "A press moves nothing under the pointer").
 *
 * The specimen calls it when a field raises the keyboard, which sticks to the foot of the scroller as a device's keyboard
 * lies over the foot of its screen. It scrolls the one scroller and never the page round the frame.
 *
 * @param fieldBottomPx - Where the field ends, in the window's pixels.
 * @param keyboardTopPx - Where the keyboard begins, in the window's pixels.
 * @returns How many pixels to scroll down; 0 where the field is clear of the keyboard already.
 *
 * @example
 * ```ts
 * scrollDeltaToClearKeyboard(700, 564) // => 144
 * scrollDeltaToClearKeyboard(444, 564) // => 0
 * ```
 */
export function scrollDeltaToClearKeyboard(
  fieldBottomPx: number,
  keyboardTopPx: number,
): number {
  return Math.max(0, fieldBottomPx + CLEARANCE_PX - keyboardTopPx)
}
