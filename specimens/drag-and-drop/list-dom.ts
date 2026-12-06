/** The attribute that names a task's slot in the list, so that the page can find the rows it measures. */
export const ITEM_ATTRIBUTE = 'data-item-id'

/** The attribute that names the grip of a task, so that the focus can go back to it. */
export const GRIP_ATTRIBUTE = 'data-grip-for'

/**
 * Reads the vertical middles of the slots of the tasks that are not in hand, from the page. The pointer's height is
 * compared with them to tell where the item in hand would land.
 *
 * The pointer drag asks it on every move of the pointer.
 *
 * @param list - The element that holds the slots.
 * @param heldId - The id of the task in hand, whose own slot is left out.
 * @returns The middles in the page's units, first to last.
 *
 * @example
 * ```ts
 * readOtherMiddles(listElement, 'invoice') // => [140, 200, 260]
 * ```
 */
export function readOtherMiddles(list: ParentNode, heldId: string): number[] {
  return Array.from(list.querySelectorAll(`[${ITEM_ATTRIBUTE}]`))
    .filter((slot) => slot.getAttribute(ITEM_ATTRIBUTE) !== heldId)
    .map((slot) => {
      const box = slot.getBoundingClientRect()
      return box.top + box.height / 2
    })
}

/**
 * Gives the focus to the grip of a task. A row that moved in the page lost the focus (a browser blurs an element that is
 * moved), so the page gives it back to the grip that had it.
 *
 * The page calls it after a drop, once the row is in its new place.
 *
 * @param list - The element that holds the slots, or `null` before it is on the page.
 * @param id - The task whose grip takes the focus.
 *
 * @example
 * ```ts
 * focusGrip(listElement, 'invoice')
 * ```
 */
export function focusGrip(list: ParentNode | null, id: string): void {
  list?.querySelector<HTMLElement>(`[${GRIP_ATTRIBUTE}="${id}"]`)?.focus()
}
