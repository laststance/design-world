/**
 * How many tiles the Variants index shows before "Show more": about thirty rows of a desktop's window, sixty of a
 * phone's. A list the filters keep shorter shows whole; a longer one shows this many more at each press.
 */
export const TILE_WINDOW = 120

/**
 * Says for each tile, in the page's order, whether it is on screen: a tile the filters keep, among the first `shown` of
 * them. The rest of the kept tiles wait for "Show more".
 *
 * The filter island calls it each time the kept tiles or the window change, and hides the tiles it does not show.
 *
 * @param kept - One flag for each tile: whether the filters keep it.
 * @param shown - How many of the kept tiles the window holds.
 * @returns One flag for each tile: whether it is on screen.
 *
 * @example
 * ```ts
 * windowedTiles([true, false, true, true], 2) // => [true, false, true, false]
 * ```
 */
export function windowedTiles(
  kept: readonly boolean[],
  shown: number,
): boolean[] {
  let keptSoFar = 0
  return kept.map((isKept) => {
    keptSoFar += Number(isKept)
    return isKept && keptSoFar <= shown
  })
}

/**
 * Finds the first tile that "Show more" brings on screen: the kept tile just after the window, which the keyboard's
 * focus moves to, so that a reader who pressed the pill goes on reading where the list went on.
 *
 * The filter island calls it when the reader presses "Show more".
 *
 * @param kept - One flag for each tile: whether the filters keep it.
 * @param shown - How many of the kept tiles the window holds before the press.
 * @returns The tile's place in the page's order, or -1 when the window holds every kept tile.
 *
 * @example
 * ```ts
 * firstTileAfterWindow([true, false, true, true], 2) // => 3
 * ```
 */
export function firstTileAfterWindow(
  kept: readonly boolean[],
  shown: number,
): number {
  const onScreen = windowedTiles(kept, shown)
  return kept.findIndex((isKept, index) => isKept && onScreen[index] !== true)
}
