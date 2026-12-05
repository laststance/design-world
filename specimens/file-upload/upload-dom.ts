/** What marks the file input, which the page focuses when no row is left to take focus. */
export const FILE_INPUT_ATTRIBUTE = 'data-specimen-start'

/** The attribute a row's Remove button carries, with the row's id. */
export const REMOVE_BUTTON_ATTRIBUTE = 'data-remove-for'

/**
 * Puts focus where it belongs after a row is removed: on the Remove button of the row that took its place, or on the
 * file input when no row is left. Without it focus would fall to the page, because the button that held it is gone.
 *
 * The specimen calls it right after it has drawn the list without the removed row.
 *
 * @param root - The element that holds the specimen's list and input.
 * @param neighbourId - The id of the row to focus, or `null` for the file input.
 *
 * @example
 * ```ts
 * focusAfterRemoval(root, 'file-3') // the Remove button of file-3 has focus
 * ```
 */
export function focusAfterRemoval(
  root: ParentNode | null,
  neighbourId: string | null,
): void {
  // The next row's button, or the input when the list has no row left
  const selector =
    neighbourId === null
      ? `[${FILE_INPUT_ATTRIBUTE}]`
      : `[${REMOVE_BUTTON_ATTRIBUTE}="${neighbourId}"]`
  root?.querySelector<HTMLElement>(selector)?.focus()
}
