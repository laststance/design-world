/** What marks a chip's Remove button, which the page focuses once a chip is gone. */
export const CHIP_REMOVE_ATTRIBUTE = 'data-chip-remove'

/**
 * Puts focus where it belongs after a chip is removed: on the Remove button of the chip that took its place, or on the
 * last one when the removed chip was the last, or on the query line when no chip is left. Without it focus would fall
 * to the page, because the button that held it is gone.
 *
 * The specimen calls it right after it has drawn the chips without the removed one.
 *
 * @param root - The element that holds the chips.
 * @param index - The removed chip's place in the list.
 * @param fallback - Where focus goes when no chip is left.
 *
 * @example
 * ```ts
 * focusAfterChipRemoval(root, 2, lineElement) // the third chip's button has focus, or the last one's
 * ```
 */
export function focusAfterChipRemoval(
  root: ParentNode | null,
  index: number,
  fallback: HTMLElement | null,
): void {
  const buttons = root?.querySelectorAll<HTMLElement>(
    `[${CHIP_REMOVE_ATTRIBUTE}]`,
  )
  const next = buttons?.[Math.min(index, (buttons?.length ?? 0) - 1)]
  // A chip is left: its button takes the focus without scrolling; otherwise the line does
  if (next !== undefined) {
    next.focus({ preventScroll: true })
    return
  }
  fallback?.focus({ preventScroll: true })
}
