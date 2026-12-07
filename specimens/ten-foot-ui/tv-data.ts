/**
 * The made-up home screen of a TV app that both variants of the 10-foot UI entry draw: a top bar, a featured title with two
 * actions, and two rows of posters. Every name, picture and place is made for this site.
 *
 * The positions are in units of a 192 by 108 screen, which is a 1920 by 1080 TV with one unit for ten pixels, so that the
 * remote variant can draw the screen at any width and the model can find the neighbour of a tile without measuring.
 */

/** The width of the screen in units. */
export const SCREEN_WIDTH = 192

/** The height of the screen in units. */
export const SCREEN_HEIGHT = 108

/**
 * The smallest a unit is drawn, in px: the smallest word of the screen is 2.6 units, so a unit of 5 px keeps every word at
 * 13 px or more (`DESIGN.md`, "Specimens: feedback, motion and states", the floor of text), and a window narrower than 192
 * of these (960 px) scrolls sideways instead of shrinking the screen. The stage frames a specimen in a 1024 px window, which
 * leaves the screen 918 px beside the rail, so a unit of more than 5 px (a 1020 px screen) made the first view pan 102 px to
 * the ring and cut the left of the screen ("Home", the title) off the still and the stage.
 */
export const MIN_UNIT_PX = 5

/** The share of each side that a TV may cut off, and that important things stay out of. */
const SAFE_MARGIN_SHARE = 0.05

/** The left and right safe margin in units. */
export const SAFE_X = SCREEN_WIDTH * SAFE_MARGIN_SHARE

/** The top and bottom safe margin in units. */
export const SAFE_Y = SCREEN_HEIGHT * SAFE_MARGIN_SHARE

/** The ids of the four rows of the screen, from the top. */
export const ROW_IDS = ['nav', 'hero', 'continue', 'fresh'] as const

/** The id of one row. */
export type RowId = (typeof ROW_IDS)[number]

/** The name of each row as the page says it. */
export const ROW_LABELS: Readonly<Record<RowId, string>> = {
  nav: 'Top bar',
  hero: 'Featured',
  continue: 'Continue watching',
  fresh: 'New this week',
}

/** The three looks a tile has: a word in the top bar, an action button, or a poster. */
type TileKind = 'nav' | 'action' | 'poster'

/** One thing the remote can focus. */
export interface TvTile {
  /** The tile's id, unique on the screen. */
  readonly id: string
  /** The row the tile is in. */
  readonly row: RowId
  /** The tile's words. */
  readonly title: string
  /** The look of the tile. */
  readonly kind: TileKind
  /** The left edge in units, before the row scrolls. */
  readonly x: number
  /** The top edge in units. */
  readonly y: number
  /** The width in units. */
  readonly width: number
  /** The height in units. */
  readonly height: number
  /** Whether the tile cannot be opened: the remote still reaches it, and says why it does nothing. */
  readonly isDisabled: boolean
  /** The hue of the tile's made-up picture, in degrees. */
  readonly hue: number
}

/**
 * Makes a row of tiles that stand side by side from the left safe margin, one gap apart.
 *
 * @param row - The row.
 * @param kind - The look of every tile in it.
 * @param y - The top edge in units.
 * @param size - The width and height of each tile in units.
 * @param gap - The space between two tiles in units.
 * @param titles - One title for each tile, in order.
 * @returns The tiles.
 */
function rowOf(
  row: RowId,
  kind: TileKind,
  y: number,
  size: { readonly width: number; readonly height: number },
  gap: number,
  titles: readonly string[],
): TvTile[] {
  return titles.map((title, index) => ({
    id: `${row}-${String(index)}`,
    row,
    title,
    kind,
    x: SAFE_X + index * (size.width + gap),
    y,
    width: size.width,
    height: size.height,
    // The last poster of the new row is not out yet
    isDisabled: title === 'Coming soon',
    hue: (index * 47 + y * 3) % 360,
  }))
}

/** Every tile of the screen: the top bar, the featured actions, and the two rows of posters. */
export const TILES: readonly TvTile[] = [
  ...rowOf('nav', 'nav', 6, { width: 24, height: 8 }, 3, [
    'Home',
    'Search',
    'Library',
    'Settings',
  ]),
  ...rowOf('hero', 'action', 30, { width: 34, height: 10 }, 3, [
    'Play',
    'My list',
  ]),
  ...rowOf('continue', 'poster', 50, { width: 32, height: 19 }, 3, [
    'Tide Tables',
    'Night Ferry',
    'Salt Flats',
    'Lamp Street',
    'Paper Boats',
    'Quiet Harbour',
    'Old Lighthouse',
  ]),
  ...rowOf('fresh', 'poster', 79, { width: 24, height: 17 }, 3, [
    'Dock Cats',
    'Gull Morning',
    'Rope Makers',
    'Fog Horn',
    'Net Menders',
    'Tin Roofs',
    'Low Tide',
    'Coming soon',
  ]),
]

/**
 * Makes the picture of a poster: two made-up colours of the tile's hue running corner to corner. Nothing in it is
 * another person's picture.
 *
 * @param hue - The tile's hue, in degrees.
 * @returns The CSS background.
 *
 * @example
 * ```ts
 * posterBackground(200) // => 'linear-gradient(135deg, hsl(200 50% 38%), hsl(250 55% 16%))'
 * ```
 */
export function posterBackground(hue: number): string {
  return `linear-gradient(135deg, hsl(${String(hue)} 50% 38%), hsl(${String(hue + 50)} 55% 16%))`
}

/** The tile that has the focus when the screen starts: the featured title's Play button. */
export const START_TILE_ID = 'hero-0'

/** The tile that Back takes the focus to: the first word of the top bar. */
export const HOME_TILE_ID = 'nav-0'

/**
 * Finds a tile by its id.
 *
 * @param id - The tile's id.
 * @returns The tile.
 * @throws When no tile has the id, which a typed caller cannot cause.
 *
 * @example
 * ```ts
 * tileOf('hero-0').title // => 'Play'
 * ```
 */
export function tileOf(id: string): TvTile {
  const tile = TILES.find((candidate) => candidate.id === id)
  // An id that no tile has is a mistake of the caller
  if (tile === undefined) {
    throw new Error(`No tile has the id ${id}.`)
  }
  return tile
}

/**
 * Lists the tiles of one row, in the order they stand.
 *
 * @param row - The row.
 * @returns The row's tiles.
 *
 * @example
 * ```ts
 * tilesOfRow('nav').length // => 4
 * ```
 */
export function tilesOfRow(row: RowId): TvTile[] {
  return TILES.filter((tile) => tile.row === row)
}

/**
 * Says where a tile stands in its row, for a sentence: its place and the row's length.
 *
 * @param tile - The tile.
 * @returns The row's name and the place, such as `Continue watching, 2 of 7`.
 *
 * @example
 * ```ts
 * placeOf(tileOf('continue-1')) // => 'Continue watching, 2 of 7'
 * ```
 */
export function placeOf(tile: TvTile): string {
  const siblings = tilesOfRow(tile.row)
  const index = siblings.findIndex((sibling) => sibling.id === tile.id)
  return `${ROW_LABELS[tile.row]}, ${String(index + 1)} of ${String(siblings.length)}`
}
