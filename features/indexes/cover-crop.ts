import type { PngPixels } from '../../lib/png-pixels.ts'
import type { VariantData } from '../../lib/schemas.ts'

/** The box of a still that an Atlas tile shows: where it starts and how wide it is, in the still's own pixels. */
type CoverCrop = NonNullable<VariantData['areaCrop']>

/** The same box with its height, which follows from the tile's 16:9 shape. */
interface CropBox {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** The four edges of a box. */
type CropEdge = 'top' | 'bottom' | 'left' | 'right'

/** The tile's picture is 16 wide to 9 high (`features/indexes/atlas.css`), so a crop is as high as this share of its width. */
const HEIGHT_PER_WIDTH = 9 / 16

/**
 * How much the lines on either side of an edge may differ from each other, in one channel (of 255), for the edge to run
 * along one flat colour. A recorded still has flat grounds, so a difference of this size is ink: a letter, a border, a
 * shape.
 */
const FLAT_TOLERANCE = 4

/**
 * How many lines of the still outside an edge must be as flat as the edge. The tile draws the crop at a scale under 1
 * (at 390px) which mixes the lines next to its edge into it, so a word one line outside would show at the edge's rim.
 */
const FLAT_LINES_OUTSIDE = 2

/**
 * How many lines of the still inside an edge must be as flat as the edge: the room a crop leaves between its rim and the
 * first word or shape, so that a part stands in the tile with air round it and never touches its edge.
 */
const FLAT_LINES_INSIDE = 6

/** The decimals that a style value keeps: a crop's zoom and offsets stay exact to a hundred-thousandth of a tile. */
const STYLE_DECIMALS = 5

/**
 * Gives a crop its height.
 *
 * {@link crossedEdgesOf} and the test of the covers call it; the tile's own style is {@link cropStyleOf}.
 *
 * @param crop - The crop of a cover.
 * @returns The box, with the height of a 16:9 picture as wide as the crop.
 *
 * @example
 * ```ts
 * cropBoxOf({ x: 40, y: 20, width: 592 }) // => { x: 40, y: 20, width: 592, height: 333 }
 * ```
 */
export function cropBoxOf(crop: CoverCrop): CropBox {
  return { ...crop, height: Math.round(crop.width * HEIGHT_PER_WIDTH) }
}

/**
 * Says whether every pixel of a band of a still is, within {@link FLAT_TOLERANCE}, the colour of the band's first pixel.
 *
 * @param still - The still's pixels.
 * @param columns - The columns of the band, first to last, inside the still.
 * @param rows - The rows of the band, first to last, inside the still.
 * @returns `true` when the band is one flat colour.
 */
function isBandFlat(
  still: PngPixels,
  columns: readonly [number, number],
  rows: readonly [number, number],
): boolean {
  const first = (rows[0] * still.width + columns[0]) * still.channels
  // Each pixel of the band
  for (let row = rows[0]; row <= rows[1]; row += 1) {
    // Each pixel of the row
    for (let column = columns[0]; column <= columns[1]; column += 1) {
      const start = (row * still.width + column) * still.channels
      // A channel that differs by more than the tolerance is ink
      for (let channel = 0; channel < 3; channel += 1) {
        const difference = Math.abs(
          (still.data[start + channel] ?? 0) -
            (still.data[first + channel] ?? 0),
        )
        // A difference past the tolerance ends the search: the band is not flat
        if (difference > FLAT_TOLERANCE) {
          return false
        }
      }
    }
  }
  return true
}

/**
 * Finds the edges of a crop that cross something of the still: a letter of a word, a border, a shape. An edge that
 * stands between things runs along one flat colour, with the lines on both sides of it as flat as it is, so that the
 * tile begins and ends between a picture's parts and shows each whole.
 *
 * `features/indexes/area-cover-crops.test.ts` calls it for the crop of every cover; the crops were chosen by looking, and this is the
 * measure of what was seen.
 *
 * @param still - The pixels of the cover's still.
 * @param crop - The crop of the cover.
 * @returns The edges that cross something: none when the crop shows whole things only.
 * @throws When the crop does not lie inside the still.
 *
 * @example
 * ```ts
 * crossedEdgesOf(still, { x: 192, y: 112, width: 576 }) // => ['left'] while a word stands across the crop's left edge
 * ```
 */
export function crossedEdgesOf(still: PngPixels, crop: CoverCrop): CropEdge[] {
  const box = cropBoxOf(crop)
  const right = box.x + box.width - 1
  const bottom = box.y + box.height - 1
  // A crop that reaches past the still has pixels to read that do not exist
  if (right >= still.width || bottom >= still.height) {
    throw new Error('The crop does not lie inside the still.')
  }
  const lastColumn = still.width - 1
  const lastRow = still.height - 1
  /**
   * The lines of the band along an edge, kept inside the still: {@link FLAT_LINES_OUTSIDE} outside it and
   * {@link FLAT_LINES_INSIDE} inside it. `inward` is 1 where the crop lies after the edge (top, left) and -1 where it
   * lies before it (bottom, right).
   */
  const band = (
    edge: number,
    inward: 1 | -1,
    last: number,
  ): [number, number] => {
    const outer = edge - inward * FLAT_LINES_OUTSIDE
    const inner = edge + inward * (FLAT_LINES_INSIDE - 1)
    return [
      Math.max(0, Math.min(outer, inner)),
      Math.min(last, Math.max(outer, inner)),
    ]
  }
  const edges: [CropEdge, boolean][] = [
    ['top', isBandFlat(still, [box.x, right], band(box.y, 1, lastRow))],
    ['bottom', isBandFlat(still, [box.x, right], band(bottom, -1, lastRow))],
    ['left', isBandFlat(still, band(box.x, 1, lastColumn), [box.y, bottom])],
    ['right', isBandFlat(still, band(right, -1, lastColumn), [box.y, bottom])],
  ]
  return edges.filter(([, isFlat]) => !isFlat).map(([edge]) => edge)
}

/**
 * Writes the style of a tile's picture: the three numbers that the stylesheet turns into the picture's size and place
 * inside its 16:9 box (`features/indexes/atlas.css`). A crop makes the still larger than its box by as many times as the
 * crop is narrower than the still, and moves it left and up by the crop's own start, in widths of the crop (a margin
 * given as a share is a share of the box's width, upwards too).
 *
 * {@link atlasTiles} calls it for each tile while the Atlas index builds.
 *
 * @param crop - The cover's crop, or `undefined` for a cover shown whole.
 * @param stillWidth - The still's width in pixels.
 * @returns The `style` attribute's text; empty for a cover shown whole, whose picture fills its box as the stylesheet's
 *   defaults say.
 *
 * @example
 * ```ts
 * cropStyleOf({ x: 256, y: 144, width: 512 }, 1024) // => '--crop-zoom:2;--crop-left:0.5;--crop-top:0.28125'
 * cropStyleOf(undefined, 1024) // => ''
 * ```
 */
export function cropStyleOf(
  crop: CoverCrop | undefined,
  stillWidth: number,
): string {
  // A cover with no crop fills the box with the whole still
  if (crop === undefined) {
    return ''
  }
  const fixed = (value: number): string =>
    String(Number(value.toFixed(STYLE_DECIMALS)))
  return [
    `--crop-zoom:${fixed(stillWidth / crop.width)}`,
    `--crop-left:${fixed(crop.x / crop.width)}`,
    `--crop-top:${fixed(crop.y / crop.width)}`,
  ].join(';')
}
