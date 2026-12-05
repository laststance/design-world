/** The attribute that marks a card of the pile (`data-stack-card` on each card of the page), which the handler finds the cards by. */
const CARD_ATTRIBUTE = 'data-stack-card'

/**
 * Reads where each card of the pile is, as a distance below the top of the scroll box's content, from the page.
 *
 * The distance is measured from the top edge of the box's content (inside its border and its top padding), which is the
 * line a sticky card's `top` is measured from, so that a card that has stuck reads exactly its own `top`.
 *
 * @param scroller - The scroll box.
 * @returns The distances in pixels, one for each card, in the pile's order.
 *
 * @example
 * ```ts
 * readOffsets(scroller) // => [12, 304, 596, 888] at the start of the scroll
 * ```
 */
export function readOffsets(scroller: HTMLElement): number[] {
  // A box with no top padding (or one the browser cannot measure) starts its content at its padding edge
  const paddingTop =
    Number.parseFloat(getComputedStyle(scroller).paddingTop) || 0
  const contentTop =
    scroller.getBoundingClientRect().top + scroller.clientTop + paddingTop
  return Array.from(
    scroller.querySelectorAll(`[${CARD_ATTRIBUTE}]`),
    (card) => card.getBoundingClientRect().top - contentTop,
  )
}
