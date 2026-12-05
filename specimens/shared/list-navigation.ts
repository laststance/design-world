/**
 * Finds the item the keyboard goes to when an arrow key or Home or End moves within a list. The cascader's columns and
 * the drill-down menu's levels both move this way: Down and Up step by one and stop at the ends, Home and End go to
 * the ends.
 *
 * Each of them asks it first for every key press on a row, before its own keys (Right, Left, Enter).
 *
 * @param key - The key's name, as `KeyboardEvent.key` gives it.
 * @param ids - The ids of the list's items, in order.
 * @param index - The place of the item that has the keyboard, in `ids`.
 * @returns The id of the item to move to, or `null` for a key that does not move within a list.
 *
 * @example
 * ```ts
 * idForListKey('ArrowDown', ['a', 'b', 'c'], 0) // => 'b'
 * idForListKey('ArrowDown', ['a', 'b', 'c'], 2) // => 'c'
 * idForListKey('Tab', ['a', 'b', 'c'], 0) // => null
 * ```
 */
export function idForListKey(
  key: string,
  ids: readonly string[],
  index: number,
): string | null {
  const last = ids.length - 1
  // One place to go for each key the list takes
  const places: Readonly<Record<string, number>> = {
    ArrowDown: Math.min(last, index + 1),
    ArrowUp: Math.max(0, index - 1),
    Home: 0,
    End: last,
  }
  const place = places[key]
  return place === undefined ? null : (ids[place] ?? null)
}
