/** The columns of the grid the tiles stand in: 1, 2, 3 and 4 tiles to a row each divide it, so a row of any of them fills it. */
const GRID_COLUMNS = 12

/** The most tiles a row holds at each width the style sheet steps at (`SearchMissPanel.astro`): 2, 3 and 4. */
const MOST_PER_ROW = [2, 3, 4] as const

/**
 * Divides a count of equal tiles into rows that hold at most `most` of them and differ by one tile at most, the longer
 * rows first, so that no row leaves a tile alone where the width has room for more: 13 tiles that four fit across stand
 * 4, 3, 3 and 3, where a plain grid stood 4, 4, 4 and 1.
 *
 * {@link spansOf} calls it for each width the panel steps at.
 *
 * @param count - How many tiles there are.
 * @param most - The most tiles the width holds in a row.
 * @returns The number of tiles in each row, from the first row to the last.
 *
 * @example
 * ```ts
 * rowSizesOf(13, 4) // => [4, 3, 3, 3]
 * rowSizesOf(13, 3) // => [3, 3, 3, 2, 2]
 * rowSizesOf(13, 2) // => [2, 2, 2, 2, 2, 2, 1]
 * ```
 */
export function rowSizesOf(count: number, most: number): number[] {
  const rowCount = Math.ceil(count / most)
  const shortest = Math.floor(count / rowCount)
  const longerRows = count % rowCount
  // The first rows take the tile left over from an uneven division
  return Array.from({ length: rowCount }, (_, row) =>
    row < longerRows ? shortest + 1 : shortest,
  )
}

/**
 * Gives each tile the share of the twelve columns of the grid that its row leaves it: 3 for a row of four, 4 for a row
 * of three, 6 for a row of two, and the whole width for a tile that has a row of its own, as the "Page not found" page's
 * pills do for an odd one out.
 *
 * @param count - How many tiles there are.
 * @param most - The most tiles the width holds in a row.
 * @returns One span for each tile, in order.
 *
 * @example
 * ```ts
 * spansOf(13, 4) // => [3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4]
 * ```
 */
export function spansOf(count: number, most: number): number[] {
  // Each row's tiles share the row's width equally
  return rowSizesOf(count, most).flatMap((size) =>
    Array.from({ length: size }, () => GRID_COLUMNS / size),
  )
}

/**
 * Writes the inline style that gives one tile of the miss panel its span at each width the panel steps at, as custom
 * properties the panel's style sheet reads (`--span-2` from 27rem of the panel's width, `--span-3` from 40rem and
 * `--span-4` from 53.5rem; narrower, a tile has the whole row).
 *
 * {@link SearchMissPanel} calls it for each live area, so that the number of areas, which grows with the Atlas, never
 * leaves one tile alone on the last row.
 *
 * @param position - The tile's place in the list, from 0.
 * @param count - How many tiles there are.
 * @returns The `style` attribute's value.
 *
 * @example
 * ```ts
 * areaTileStyle(0, 13) // => '--span-2: 6; --span-3: 4; --span-4: 3'
 * ```
 */
export function areaTileStyle(position: number, count: number): string {
  return MOST_PER_ROW.map(
    (most) =>
      `--span-${String(most)}: ${String(spansOf(count, most)[position])}`,
  ).join('; ')
}
