/** What {@link nextTileIndex} needs to know about the grid and where the focus is. */
interface GridPosition {
  /** The index of the tile that has the focus. */
  readonly index: number
  /** How many tiles stand in a row. */
  readonly columns: number
  /** How many tiles the grid holds. */
  readonly count: number
}

/**
 * Works out which tile a key of the keyboard moves the focus to, for a grid of tiles in rows: the left and right arrows
 * go to the neighbour in reading order, the up and down arrows to the tile a row above or below (a last row that is
 * short takes the down arrow to its last tile), Home and End to the first and the last tile. The focus stops at the
 * edges; it does not wrap round.
 *
 * The panel's grid asks it on every key press that bubbles from a tile.
 *
 * @param position - The focused tile's index, the number of columns and the number of tiles.
 * @param key - The `key` of the key press.
 * @returns The index to focus, or `null` for a key the grid does not take, which the page keeps for itself.
 *
 * @example
 * ```ts
 * nextTileIndex({ index: 1, columns: 3, count: 9 }, 'ArrowDown') // => 4
 * nextTileIndex({ index: 8, columns: 3, count: 9 }, 'ArrowRight') // => 8
 * nextTileIndex({ index: 1, columns: 3, count: 9 }, 'a') // => null
 * ```
 */
export function nextTileIndex(
  { index, columns, count }: GridPosition,
  key: string,
): number | null {
  const last = count - 1
  // Each key moves to its own tile
  switch (key) {
    case 'ArrowRight':
      return Math.min(index + 1, last)
    case 'ArrowLeft':
      return Math.max(index - 1, 0)
    case 'ArrowDown': {
      // A row below the focus has a tile at the same column, or it is short: then the last tile is the nearest
      if (index + columns <= last) {
        return index + columns
      }
      const isInLastRow =
        Math.floor(index / columns) === Math.floor(last / columns)
      return isInLastRow ? index : last
    }
    case 'ArrowUp':
      // The top row has nothing above it
      return index - columns >= 0 ? index - columns : index
    case 'Home':
      return 0
    case 'End':
      return last
    default:
      return null
  }
}
