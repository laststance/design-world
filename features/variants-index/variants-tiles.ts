/** The attribute that marks a tile of the Variants index; the filter island hides and shows the tiles it marks. */
const TILE_ATTRIBUTE = 'data-variant-tile'

/**
 * Hides the tiles the filters do not keep and shows the rest. The tiles are the page's own HTML (no script makes
 * them, so a page without script lists every variant and a long list costs no hydration), and they stand in the order
 * of the facets the island was given, so the nth tile is the nth flag's.
 *
 * The filter island calls it after each render in which the kept tiles changed.
 *
 * @param root - The page's document, or any node that holds the tiles.
 * @param kept - One flag for each tile, in the tiles' order: `true` keeps the tile on screen.
 *
 * @example
 * ```ts
 * showKeptTiles(document, [true, false, true]) // the second tile gets the `hidden` attribute
 * ```
 */
export function showKeptTiles(
  root: ParentNode,
  kept: readonly boolean[],
): void {
  const tiles = root.querySelectorAll<HTMLElement>(`[${TILE_ATTRIBUTE}]`)
  // A tile without a flag is not kept: the list the page holds and the flags are one list, and this keeps them so
  tiles.forEach((tile, index) => {
    tile.hidden = kept[index] !== true
  })
}
