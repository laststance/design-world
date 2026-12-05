/** The attribute that carries a block's id on its element, which the observer and the end-to-end spec find it by. */
export const BLOCK_ID_ATTRIBUTE = 'data-block-id'

/**
 * Finds the elements of the blocks inside the scroll container, in page order.
 *
 * The hook reads them to arm the blocks below the fold and to give each to the observer.
 *
 * @param scroller - The scroll container.
 * @returns The block elements.
 *
 * @example
 * ```ts
 * blockElementsOf(scroller).length // => 8
 * ```
 */
export function blockElementsOf(scroller: ParentNode): HTMLElement[] {
  return Array.from(
    scroller.querySelectorAll<HTMLElement>(`[${BLOCK_ID_ATTRIBUTE}]`),
  )
}

/**
 * Reads where each block's top edge stands on the screen, with the block's id.
 *
 * The hook gives the list to {@link blocksBelowLine} once the page has mounted.
 *
 * @param scroller - The scroll container.
 * @returns Each block's id and the y of its top edge.
 *
 * @example
 * ```ts
 * blockTopsOf(scroller) // => [{ id: 'route', top: 16 }, { id: 'pack', top: 176 }]
 * ```
 */
export function blockTopsOf(
  scroller: ParentNode,
): { id: string; top: number }[] {
  return blockElementsOf(scroller).map((element) => ({
    id: element.getAttribute(BLOCK_ID_ATTRIBUTE) ?? '',
    top: element.getBoundingClientRect().top,
  }))
}

/**
 * Sorts what the observer reported into the blocks that came into view and the blocks that went out of it.
 *
 * The observer's callback calls it with each batch of entries.
 *
 * @param entries - The observer's entries, each with the element and whether it intersects the container.
 * @returns The ids of the blocks that came in and those that went out.
 *
 * @example
 * ```ts
 * crossingsOf(entries) // => { entering: ['pack'], leaving: ['route'] }
 * ```
 */
export function crossingsOf(
  entries: readonly Pick<
    IntersectionObserverEntry,
    'target' | 'isIntersecting'
  >[],
): { entering: string[]; leaving: string[] } {
  const entering: string[] = []
  const leaving: string[] = []
  // Each entry is one block that crossed the line one way or the other
  for (const entry of entries) {
    const id = entry.target.getAttribute(BLOCK_ID_ATTRIBUTE)
    const crossing = entry.isIntersecting ? entering : leaving
    // An element that carries no id is no block of this page
    if (id !== null) {
      crossing.push(id)
    }
  }
  return { entering, leaving }
}
