/**
 * Tells whether the focus has crossed the edge of a block: it came from outside it (on entering) or goes to
 * outside it (on leaving). Focus that moves from one control of the block to another crosses no edge.
 *
 * The block's focus handlers call it with the element the focus came from, or goes to.
 *
 * @param block - The block that holds the controls.
 * @param other - The element on the other side of the move, or `null` when the focus came from or goes to nowhere
 * (the browser's own interface, another window).
 * @returns Whether the other side is outside the block.
 *
 * @example
 * ```ts
 * isOutsideBlock(block, document.body) // => true
 * isOutsideBlock(block, block.querySelector('button')) // => false
 * ```
 */
export function isOutsideBlock(
  block: Element,
  other: EventTarget | null,
): boolean {
  // Nowhere, or something that is no node, lies outside the block
  if (!(other instanceof Node)) {
    return true
  }
  return !block.contains(other)
}
