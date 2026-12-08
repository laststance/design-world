/** The twelve columns of a balanced grid: 1, 2, 3 and 4 tiles to a row each divide 12, so every row fills the width. */
const GRID_COLUMNS = 12

/** Whether the rows with an extra tile stand first or last when a count does not divide evenly. */
type RowOrder = 'longer-first' | 'shorter-first'

/**
 * Divides a count of equal tiles into rows that hold at most `most` of them and differ by one tile at most, so that no
 * row leaves a tile alone where the width has room for more: 13 tiles where four fit stand 4, 3, 3 and 3 (or 3, 3, 3
 * and 4 with `shorter-first`, which keeps the top rows wider), where a plain grid stood 4, 4, 4 and 1.
 *
 * {@link twelveColumnSpans}, `components/area-tiles.ts`, `features/indexes/atlas-view.ts` and
 * `features/indexes/index-lists.ts` call it.
 *
 * @param count - How many tiles there are.
 * @param most - The most tiles the width holds in a row.
 * @param order - Whether the longer rows stand first (`longer-first`, the default) or last (`shorter-first`).
 * @returns The number of tiles in each row, from the first row to the last; none when `count` is zero or less.
 *
 * @example
 * ```ts
 * balancedRowSizes(13, 4) // => [4, 3, 3, 3]
 * balancedRowSizes(13, 3, 'shorter-first') // => [2, 2, 3, 3, 3]
 * ```
 */
export function balancedRowSizes(
  count: number,
  most: number,
  order: RowOrder = 'longer-first',
): number[] {
  // An empty set has no rows
  if (count <= 0) {
    return []
  }
  const rowCount = Math.ceil(count / most)
  const shortest = Math.floor(count / rowCount)
  const longerRows = count % rowCount
  const shorterRows = rowCount - longerRows
  // Shorter rows first puts the wider tiles at the top; longer rows first fills the top rows first
  return Array.from({ length: rowCount }, (_, row) =>
    order === 'shorter-first'
      ? row < shorterRows
        ? shortest
        : shortest + 1
      : row < longerRows
        ? shortest + 1
        : shortest,
  )
}

/**
 * Gives each tile the share of twelve grid columns that its balanced row leaves it: 3 for a row of four, 4 for a row of
 * three, 6 for a row of two and 12 for a tile that has a row of its own.
 *
 * `components/area-tiles.ts`, `features/indexes/atlas-view.ts` and `features/indexes/index-lists.ts` call it to write
 * `--span-*` custom properties for twelve-column grids.
 *
 * @param count - How many tiles there are.
 * @param most - The most tiles the width holds in a row (1, 2, 3 or 4).
 * @param order - Whether the longer rows stand first or last.
 * @returns One column span per tile, in order.
 *
 * @example
 * ```ts
 * twelveColumnSpans(13, 4, 'shorter-first') // => [4, 4, 4, 4, 4, 4, 4, 4, 4, 3, 3, 3, 3]
 * ```
 */
export function twelveColumnSpans(
  count: number,
  most: number,
  order: RowOrder = 'longer-first',
): number[] {
  // Each row's tiles share the twelve columns equally
  return balancedRowSizes(count, most, order).flatMap((size) =>
    Array.from({ length: size }, () => GRID_COLUMNS / size),
  )
}

/**
 * Finds a uniform column count at most `most` for a set of equal items (such as alphabet pills or menu section links)
 * that keeps rows as even as the minimum row count allows and never leaves one item alone on the last row: 27 letters
 * where 13 fit stand 9, 9 and 9 instead of 13, 13 and 1; 7 menu sections where 4 fit stand 4 and 3.
 *
 * `features/indexes/a-to-z.ts` and `components/header-links.ts` call it while pages build.
 *
 * @param count - How many items the grid holds.
 * @param most - The most columns the width has room for.
 * @returns The column count, at least 1.
 *
 * @example
 * ```ts
 * balancedColumnCount(27, 13) // => 9
 * balancedColumnCount(27, 18) // => 14
 * balancedColumnCount(7, 4) // => 4
 * ```
 */
export function balancedColumnCount(count: number, most: number): number {
  // Zero or one item stands in one column
  if (count <= 1 || most <= 1) {
    return 1
  }
  // Everything fits on one row when the width holds all items
  if (count <= most) {
    return count
  }
  const rowCount = Math.ceil(count / most)
  const evenColumns = Math.ceil(count / rowCount)
  // Step down only if the balanced uniform count would still leave one item alone on its last row
  for (let columns = evenColumns; columns > 1; columns -= 1) {
    // A last row of two or more items (or a full row) leaves nothing alone
    if (count % columns !== 1) {
      return columns
    }
  }
  return 1
}
