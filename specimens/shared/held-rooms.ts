/** The room that a row or chip a press has just removed still holds in its list: where it stood and how large it was. */
export interface HeldRoom {
  /** The removed item's id. */
  readonly id: string
  /** The id of the list the item stood in (a section or a group), so that each list draws the rooms that are its own. */
  readonly listId: string
  /** The place the item stood at, counted in the places of its list as it was drawn (rooms held earlier included). */
  readonly index: number
  /** The item's height, in pixels. */
  readonly heightPx: number
  /** The item's width, in pixels, for a horizontal or wrapping flow such as a row of chips. */
  readonly widthPx?: number
}

/** One place of a list: an item, or the empty room of an item that a press has just removed. */
type ListSlot<Item> =
  | { readonly type: 'item'; readonly item: Item }
  | {
      readonly type: 'room'
      readonly id: string
      readonly heightPx: number
      readonly widthPx?: number
    }

/**
 * Lays out a list: a place for each item, and at the place of an item that a press has just removed an empty room of its
 * size. A room keeps every item after it where it was, so that the Remove button of the next item never slides under the
 * point that was pressed (`DESIGN.md`, "A control that removes something from a flow leaves no destructive control under
 * the pointer after the press"). A room whose item is back in the list (Undo, or added again) is no room any more.
 *
 * Resource lists, chip rows and rule groups draw one item for each slot.
 *
 * @param items - The items the list holds now, in order.
 * @param rooms - The rooms the list still holds, in the order they were left.
 * @returns The places of the list, in reading order.
 *
 * @example
 * ```ts
 * listSlotsOf([{ id: 'b' }, { id: 'c' }], [{ id: 'a', listId: 'reading', index: 0, heightPx: 56 }]).map((slot) => slot.type)
 * // => ['room', 'item', 'item']
 * ```
 */
export function listSlotsOf<Item extends { readonly id: string }>(
  items: readonly Item[],
  rooms: readonly HeldRoom[],
): ListSlot<Item>[] {
  const slots: ListSlot<Item>[] = items.map((item) => ({ type: 'item', item }))
  // A room whose item is back in the list holds nothing
  const stillRooms = rooms.filter(
    (room) => !items.some((item) => item.id === room.id),
  )
  // Each room goes back to the place its item stood at, the earlier ones first so that the later places stay true
  for (const room of stillRooms.toSorted((a, b) => a.index - b.index)) {
    slots.splice(Math.min(room.index, slots.length), 0, {
      type: 'room',
      id: room.id,
      heightPx: room.heightPx,
      ...(room.widthPx === undefined ? {} : { widthPx: room.widthPx }),
    })
  }
  return slots
}

/**
 * Finds the place an item stands at in a list as it is drawn, rooms included.
 *
 * An item's Remove button asks it, to know where the item's room goes.
 *
 * @param slots - The places of the list.
 * @param id - The item's id.
 * @returns The place's index, or -1 when no item of the list holds the id.
 *
 * @example
 * ```ts
 * slotIndexOf(listSlotsOf([{ id: 'b' }], [{ id: 'a', listId: 'x', index: 0, heightPx: 56 }]), 'b') // => 1
 * ```
 */
export function slotIndexOf<Item extends { readonly id: string }>(
  slots: readonly ListSlot<Item>[],
  id: string,
): number {
  return slots.findIndex((slot) => slot.type === 'item' && slot.item.id === id)
}
