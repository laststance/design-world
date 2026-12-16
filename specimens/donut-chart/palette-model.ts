import { countWords } from '../../lib/count-words.ts'

/** One segment of the donut: a team of the made-up product and how many tickets it has. */
interface Segment {
  /** The segment's id, unique in the list. */
  readonly id: string
  /** The team's name, which the legend shows beside the segment's colour. */
  readonly label: string
  /** How many tickets the team has. */
  readonly value: number
}

/** The segments of the donut, from the largest to the smallest, so that a ramp runs from strong to pale with the data. */
export const SEGMENTS: readonly Segment[] = [
  { id: 'billing', label: 'Billing', value: 118 },
  { id: 'search', label: 'Search', value: 92 },
  { id: 'mobile', label: 'Mobile', value: 64 },
  { id: 'imports', label: 'Imports', value: 41 },
  { id: 'sharing', label: 'Sharing', value: 29 },
  { id: 'reports', label: 'Reports', value: 18 },
  { id: 'other', label: 'Other', value: 10 },
]

/** The sum of the segments: the number in the donut's middle. */
export const TOTAL = SEGMENTS.reduce((sum, segment) => sum + segment.value, 0)

/** The ids of the palettes of the menu. */
export type PaletteId =
  | 'auto'
  | 'colourful'
  | 'greys'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'purple'
  | 'teal'
  | 'orange'
  | 'pink'
  | 'red'

/** The palettes a segment can really take: every palette but Auto, which chooses one of them. */
type DrawnPaletteId = Exclude<PaletteId, 'auto'>

/** One row of the menu. */
interface Palette {
  /** The palette's id. */
  readonly id: PaletteId
  /** The words of the row. */
  readonly label: string
}

/** The rows of the menu, in order: the two that choose, then the one-hue ramps. */
export const PALETTES: readonly Palette[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'colourful', label: 'Colourful' },
  { id: 'greys', label: 'Greys' },
  { id: 'blue', label: 'Blue' },
  { id: 'yellow', label: 'Yellow' },
  { id: 'green', label: 'Green' },
  { id: 'purple', label: 'Purple' },
  { id: 'teal', label: 'Teal' },
  { id: 'orange', label: 'Orange' },
  { id: 'pink', label: 'Pink' },
  { id: 'red', label: 'Red' },
]

/** The hue of each one-hue ramp, in degrees; the greys have none, and take no saturation. */
const HUE: Readonly<Record<Exclude<DrawnPaletteId, 'colourful'>, number>> = {
  greys: 0,
  blue: 212,
  yellow: 44,
  green: 150,
  purple: 268,
  teal: 186,
  orange: 26,
  pink: 330,
  red: 4,
}

/** The order in which the colourful palette takes the hues: each segment a hue of its own. */
const COLOURFUL_ORDER = [
  'blue',
  'yellow',
  'green',
  'purple',
  'teal',
  'orange',
  'pink',
  'red',
] as const

/** The most segments for which Auto still uses several hues: from this many up, many hues stop being told apart. */
const AUTO_HUES_UP_TO = 5

/** How many swatches a row of the menu draws. */
const SWATCH_COUNT = 5

/**
 * Writes one colour as the CSS an `hsl()` takes.
 *
 * @param hue - The hue in degrees.
 * @param saturation - The saturation in percent.
 * @param lightness - The lightness in percent.
 * @returns The colour.
 *
 * @example
 * ```ts
 * hslOf(212, 58, 58) // => 'hsl(212 58% 58%)'
 * ```
 */
function hslOf(hue: number, saturation: number, lightness: number): string {
  return `hsl(${String(hue)} ${String(saturation)}% ${String(lightness)}%)`
}

/**
 * Chooses the palette Auto stands for: the colourful one while there are few segments, and a ramp of one hue once there
 * are many, since a reader can follow a ramp from strong to pale where several hues blur into each other.
 *
 * The chart calls it for the segments it draws and the menu for the words of its Auto row.
 *
 * @param id - The palette chosen in the menu.
 * @param segmentCount - How many segments the chart has.
 * @returns The palette that colours the segments.
 *
 * @example
 * ```ts
 * resolvedPalette('auto', 7) // => 'blue'
 * resolvedPalette('red', 7) // => 'red'
 * ```
 */
export function resolvedPalette(
  id: PaletteId,
  segmentCount: number,
): DrawnPaletteId {
  // Only Auto has a choice to make; every other row names its palette
  if (id !== 'auto') {
    return id
  }
  return segmentCount > AUTO_HUES_UP_TO ? 'blue' : 'colourful'
}

/**
 * Makes the colours of a ramp of one hue, from strong to pale, as many as asked.
 *
 * @param hue - The hue, in degrees.
 * @param saturation - The saturation, in percent.
 * @param count - How many colours.
 * @returns The colours, the strongest first.
 *
 * @example
 * ```ts
 * rampOf(212, 55, 2) // => ['hsl(212 55% 48%)', 'hsl(212 55% 86%)']
 * ```
 */
function rampOf(hue: number, saturation: number, count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    hslOf(
      hue,
      saturation,
      // A ramp of one colour is its strongest
      count === 1 ? 48 : Math.round(48 + (38 * index) / (count - 1)),
    ),
  )
}

/**
 * Gives the colour of each segment for a palette: several hues at one lightness for the colourful palette, a ramp from
 * strong to pale for a one-hue palette.
 *
 * @param id - The palette chosen in the menu.
 * @param count - How many segments.
 * @returns One colour for each segment, in the segments' order.
 *
 * @example
 * ```ts
 * coloursFor('colourful', 2) // => ['hsl(212 58% 58%)', 'hsl(44 58% 58%)']
 * ```
 */
export function coloursFor(id: PaletteId, count: number): string[] {
  const palette = resolvedPalette(id, count)
  // The colourful palette gives each segment a hue of its own, and repeats them past the eighth
  if (palette === 'colourful') {
    return Array.from({ length: count }, (_, index) =>
      hslOf(
        HUE[COLOURFUL_ORDER[index % COLOURFUL_ORDER.length] ?? 'blue'],
        58,
        58,
      ),
    )
  }
  return rampOf(HUE[palette], palette === 'greys' ? 0 : 55, count)
}

/**
 * Gives the swatches a row of the menu draws: five colours of the palette the row stands for on this chart. A row that
 * names a palette draws it; the Auto row draws the palette Auto chooses for the chart's segments, the one its words
 * name ({@link autoNoteOf}), so that the row never says one palette and shows another.
 *
 * The menu's rows, the palette button and the key's samples call it.
 *
 * @param id - The row's palette.
 * @param segmentCount - How many segments the chart has, which decides what Auto stands for.
 * @returns Five colours: the first five hues of the colourful palette, or a five-step ramp.
 *
 * @example
 * ```ts
 * swatchesOf('blue', 7) // => ['hsl(212 55% 48%)', 'hsl(212 55% 58%)', 'hsl(212 55% 67%)', 'hsl(212 55% 77%)', 'hsl(212 55% 86%)']
 * swatchesOf('auto', 7) // => the same five blues: Auto draws Blue for seven segments
 * ```
 */
export function swatchesOf(id: PaletteId, segmentCount: number): string[] {
  return coloursFor(resolvedPalette(id, segmentCount), SWATCH_COUNT)
}

/**
 * Writes the line under the Auto row, which names the palette Auto draws on this chart: Auto has no colours of its
 * own, so the row says which palette its swatches are.
 *
 * The menu's Auto row and the key's sample of it call it.
 *
 * @param segmentCount - How many segments the chart has.
 * @returns The line, such as "draws Blue here".
 *
 * @example
 * ```ts
 * autoNoteOf(7) // => 'draws Blue here'
 * autoNoteOf(4) // => 'draws Colourful here'
 * ```
 */
export function autoNoteOf(segmentCount: number): string {
  const drawn = resolvedPalette('auto', segmentCount)
  const label = PALETTES.find((palette) => palette.id === drawn)?.label ?? ''
  return `draws ${label} here`
}

/** One arc of the donut, in the units of a circle whose whole length is 100. */
interface Arc {
  /** The segment's id. */
  readonly id: string
  /** The drawn length of the arc, less the gap that parts it from the next. */
  readonly length: number
  /** How far from the top the arc starts. */
  readonly offset: number
}

/** The gap between two arcs, in the units of a circle whose whole length is 100. */
const ARC_GAP = 0.8

/**
 * Works out where each segment's arc starts and how long it is, on a circle of length 100, each arc shortened by a gap so
 * that a thin line of the ground parts it from the next.
 *
 * @param segments - The segments, in the order they run clockwise from the top.
 * @returns One arc for each segment.
 *
 * @example
 * ```ts
 * arcsOf([{ id: 'a', label: 'A', value: 1 }, { id: 'b', label: 'B', value: 1 }])[1] // => { id: 'b', length: 49.2, offset: 50 }
 * ```
 */
export function arcsOf(segments: readonly Segment[]): readonly Arc[] {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  let start = 0
  // Each segment starts where the one before it ended
  return segments.map((segment) => {
    const span = (segment.value / total) * 100
    const arc = { id: segment.id, length: span - ARC_GAP, offset: start }
    start += span
    return arc
  })
}

/**
 * Writes a segment's share of the whole as a whole percent.
 *
 * @param value - The segment's value.
 * @returns The share, such as `32%`.
 *
 * @example
 * ```ts
 * shareOf(118) // => '32%'
 * ```
 */
export function shareOf(value: number): string {
  return `${String(Math.round((value / TOTAL) * 100))}%`
}

/**
 * Says in one sentence which palette is in force, for the line a screen reader hears when the choice changes. Colour
 * alone never carries the data, so the sentence also says what the colours do.
 *
 * @param id - The palette chosen in the menu.
 * @param segmentCount - How many segments the chart has.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * paletteSentence('red', 7) // => 'Palette: Red. One hue, strong to pale as the teams get smaller.'
 * ```
 */
export function paletteSentence(id: PaletteId, segmentCount: number): string {
  const drawn = resolvedPalette(id, segmentCount)
  const label = PALETTES.find((palette) => palette.id === id)?.label ?? ''
  const drawnLabel =
    PALETTES.find((palette) => palette.id === drawn)?.label ?? ''
  // Auto says what it chose, since its own name names no palette
  if (id === 'auto') {
    return `Palette: Auto, which draws ${drawnLabel} for ${countWords(segmentCount, 'team', 'teams')}.`
  }
  // The colourful palette tells the hues apart, a ramp tells the sizes apart
  return drawn === 'colourful'
    ? `Palette: ${label}. Each team has a hue of its own.`
    : `Palette: ${label}. One hue, strong to pale as the teams get smaller.`
}
