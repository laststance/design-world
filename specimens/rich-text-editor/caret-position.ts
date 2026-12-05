/**
 * Measures where the caret stands in the region as a count of characters from the region's start, so that the place can be
 * found again after a command has moved the text into new blocks.
 *
 * The editor reads it before a list command. Only a caret is measured: a selected stretch of text keeps its selection
 * through the command in every engine.
 *
 * @param region - The editing region.
 * @returns The characters before the caret, or `null` when nothing is selected in the region or the selection is a stretch.
 *
 * @example
 * ```ts
 * textOffsetOfCaret(region) // => 3 with the caret after "One"
 * ```
 */
export function textOffsetOfCaret(region: HTMLElement): number | null {
  const selection = document.getSelection()
  // A selection that is no caret, or that is outside the region, has no place to keep
  if (
    selection === null ||
    selection.anchorNode === null ||
    !selection.isCollapsed ||
    !region.contains(selection.anchorNode)
  ) {
    return null
  }
  const range = document.createRange()
  range.selectNodeContents(region)
  range.setEnd(selection.anchorNode, selection.anchorOffset)
  return range.toString().length
}

/**
 * Puts the caret back at a count of characters from the region's start: in the text node that holds that character, at its
 * place in the node.
 *
 * The editor calls it after a list command, because Chromium leaves the caret at the start of the first item.
 *
 * @param region - The editing region.
 * @param offset - The characters before the caret, as {@link textOffsetOfCaret} measured them.
 *
 * @example
 * ```ts
 * placeCaretAtTextOffset(region, 3) // the caret stands after "One" again
 * ```
 */
export function placeCaretAtTextOffset(
  region: HTMLElement,
  offset: number,
): void {
  const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT)
  let remaining = offset
  // The caret goes into the first text node whose end it does not pass
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0
    // The node that holds the character is the one with enough characters left in it
    if (remaining <= length) {
      document.getSelection()?.collapse(node, remaining)
      return
    }
    remaining -= length
  }
}
