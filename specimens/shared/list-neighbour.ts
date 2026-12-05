/**
 * Finds where the focus goes when an item leaves a list: the item after it, else the item before it, else nowhere.
 *
 * A control that removes its own row would otherwise leave the focus on the page's body, which closes a popup whose focus
 * left it and strands a keyboard reader. The undo toast's list of workspaces and the notification panel's list of
 * notices ask it.
 *
 * @param ids - The ids of the items in the list before the move.
 * @param id - The id that leaves.
 * @returns The id of the neighbour, or `null` when the list is left empty.
 *
 * @example
 * ```ts
 * neighbourOf(['a', 'b', 'c'], 'b') // => 'c'
 * neighbourOf(['a', 'b', 'c'], 'c') // => 'b'
 * ```
 */
export function neighbourOf(ids: readonly string[], id: string): string | null {
  const place = ids.indexOf(id)
  return ids[place + 1] ?? ids[place - 1] ?? null
}
