/**
 * Colour vision for the palette specimens: how a colour looks to a reader who has no working L cones (protanopia) or
 * no working M cones (deuteranopia), and how far apart two colours are in OKLab, so that a palette is chosen and
 * checked by numbers and not by eye.
 *
 * The simulation is the one of Machado, Oliveira and Fernandes (2009), "A Physiologically-based Model for Simulation of
 * Color Vision Deficiency", at full severity (1.0): a 3 by 3 matrix applied to the colour in linear sRGB. The distance
 * is the Euclidean distance between two colours in OKLab (Ottosson, 2020), written times 100 (called ΔE_OK here), so
 * that CSS Color 4's just noticeable difference of 0.02 reads as 2.
 */

/** A colour as the three channels of sRGB, each from 0 to 255, not rounded: red, green and blue. */
export type Srgb = readonly [red: number, green: number, blue: number]

/** The ways of seeing a palette is checked in: normal vision, and the two that lose the red-green axis. */
export const VISIONS = ['normal', 'deuteranopia', 'protanopia'] as const

/** One of {@link VISIONS}. */
export type Vision = (typeof VISIONS)[number]

/** A colour in OKLab: lightness `L` (0 black, 1 white) and the two colour axes `a` (green to red) and `b` (blue to yellow). */
export interface Oklab {
  readonly L: number
  readonly a: number
  readonly b: number
}

/** The matrix of each vision, row by row, applied to linear sRGB (Machado et al., 2009, severity 1.0). */
const VISION_MATRICES: Readonly<
  Record<
    Vision,
    readonly [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  >
> = {
  normal: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  deuteranopia: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182,
    0.04294, 0.968881,
  ],
  protanopia: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882,
    -0.048116, 1.051998,
  ],
}

/**
 * Turns a hex colour into its channels.
 *
 * The palette's tests read the hex values a specimen's style block writes; the search of {@link searchPalette} and the
 * specimen's own test call it.
 *
 * @param hex - A colour written `#rrggbb`.
 * @returns Red, green and blue from 0 to 255.
 * @throws When the text is not six hex digits after a `#`.
 *
 * @example
 * ```ts
 * parseHex('#f7857d') // => [247, 133, 125]
 * ```
 */
export function parseHex(hex: string): Srgb {
  const match =
    /^#(?<red>[0-9a-f]{2})(?<green>[0-9a-f]{2})(?<blue>[0-9a-f]{2})$/iu.exec(
      hex,
    )
  // Anything but six hex digits is no colour this module reads
  if (match?.groups === undefined) {
    throw new Error(`"${hex}" is not a colour written #rrggbb.`)
  }
  const { red = '', green = '', blue = '' } = match.groups
  return [
    Number.parseInt(red, 16),
    Number.parseInt(green, 16),
    Number.parseInt(blue, 16),
  ]
}

/**
 * Writes a colour as hex, rounding each channel to a whole number from 0 to 255.
 *
 * @param colour - The channels of the colour.
 * @returns The colour written `#rrggbb`, in lower case.
 *
 * @example
 * ```ts
 * toHex([247, 133.4, 125]) // => '#f7857d'
 * ```
 */
export function toHex(colour: Srgb): string {
  return `#${colour
    .map((channel) =>
      Math.min(255, Math.max(0, Math.round(channel)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/** Precomputed linear light for every whole sRGB channel (0 to 255), giving the exact same float as {@link toLinear}. */
const LINEAR_CHANNEL = Float64Array.from(
  { length: 256 },
  (_unused, channel) => {
    const value = channel / 255
    // The short straight part of the sRGB curve near black
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  },
)

/**
 * Takes the gamma out of one sRGB channel.
 *
 * @param channel - A channel from 0 to 255.
 * @returns The channel's share of the light, from 0 to 1.
 */
function toLinear(channel: number): number {
  const cached = Number.isInteger(channel) ? LINEAR_CHANNEL[channel] : undefined
  // Whole channels (every rounded hex colour) read the exact precomputed value
  if (cached !== undefined) {
    return cached
  }
  const value = channel / 255
  // The short straight part of the sRGB curve near black
  if (value <= 0.04045) {
    return value / 12.92
  }
  return ((value + 0.055) / 1.055) ** 2.4
}

/**
 * Puts the gamma back on one linear channel.
 *
 * @param light - A channel's share of the light, from 0 to 1 (a value outside is cut to the range).
 * @returns The sRGB channel from 0 to 255, not rounded.
 */
function toGamma(light: number): number {
  const value = Math.min(1, Math.max(0, light))
  // The short straight part of the sRGB curve near black
  if (value <= 0.0031308) {
    return value * 12.92 * 255
  }
  return (1.055 * value ** (1 / 2.4) - 0.055) * 255
}

/**
 * Shows a colour as a reader with one way of seeing would.
 *
 * The matrix is applied in linear sRGB, as the model asks, and a result outside the screen's range is cut to it.
 * Greys stay grey (each matrix row adds up to 1).
 *
 * @param colour - The colour, in sRGB.
 * @param vision - How the reader sees; `normal` returns the colour as it is.
 * @returns The colour the reader sees, in sRGB, not rounded.
 *
 * @example
 * ```ts
 * simulateVision([247, 133, 125], 'deuteranopia') // a dull yellow-brown, no longer red
 * ```
 */
export function simulateVision(colour: Srgb, vision: Vision): Srgb {
  const r = toLinear(colour[0])
  const g = toLinear(colour[1])
  const b = toLinear(colour[2])
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = VISION_MATRICES[vision]
  return [
    toGamma(m0 * r + m1 * g + m2 * b),
    toGamma(m3 * r + m4 * g + m5 * b),
    toGamma(m6 * r + m7 * g + m8 * b),
  ]
}

/**
 * Writes a vision's matrix as the `values` of an SVG `feColorMatrix`, so that the page can show a palette as such a
 * reader sees it. The filter runs in linear sRGB (`color-interpolation-filters="linearRGB"`, the default), where the
 * model asks for the matrix to be applied.
 *
 * The specimen's inline filters carry these numbers, and its test compares the markup with this output.
 *
 * @param vision - The way of seeing.
 * @returns The twenty numbers of a 5 by 4 colour matrix, separated by spaces: the 3 by 3 matrix, no offsets, and the
 * alpha row left alone.
 *
 * @example
 * ```ts
 * feColorMatrixValues('normal') // => '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0'
 * ```
 */
export function feColorMatrixValues(vision: Vision): string {
  const [
    m0 = 0,
    m1 = 0,
    m2 = 0,
    m3 = 0,
    m4 = 0,
    m5 = 0,
    m6 = 0,
    m7 = 0,
    m8 = 0,
  ] = VISION_MATRICES[vision]
  return [
    ...[m0, m1, m2, 0, 0],
    ...[m3, m4, m5, 0, 0],
    ...[m6, m7, m8, 0, 0],
    ...[0, 0, 0, 1, 0],
  ].join(' ')
}

/**
 * Converts a colour from sRGB to OKLab, the space whose straight distances follow what the eye sees.
 *
 * @param colour - The colour, in sRGB.
 * @returns The colour's lightness and two colour axes.
 *
 * @example
 * ```ts
 * toOklab([255, 255, 255]) // => { L: 1, a: 0, b: 0 } (to within rounding)
 * ```
 */
export function toOklab(colour: Srgb): Oklab {
  const red = toLinear(colour[0])
  const green = toLinear(colour[1])
  const blue = toLinear(colour[2])
  const l = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  )
  const m = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  )
  const s = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  )
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}

/**
 * Converts a colour from OKLCH (lightness, chroma and hue, the polar form of OKLab) to sRGB, when the screen can draw it.
 *
 * The palette search moves colours by lightness, chroma and hue, since its constraints are written in them, and calls
 * this to get the colour the page would paint.
 *
 * @param lightness - OKLab lightness, from 0 to 1.
 * @param chroma - OKLab chroma, 0 for a grey.
 * @param hue - The hue angle, in degrees.
 * @returns
 * - The colour in sRGB, each channel from 0 to 255 and not rounded
 * - `null` when the colour lies outside the sRGB screen, so that no hex value draws it
 *
 * @example
 * ```ts
 * oklchToSrgb(1, 0, 0) // => [255, 255, 255] (to within rounding)
 * oklchToSrgb(0.7, 0.4, 150) // => null, far outside the screen
 * ```
 */
export function oklchToSrgb(
  lightness: number,
  chroma: number,
  hue: number,
): Srgb | null {
  const radians = (hue * Math.PI) / 180
  const a = chroma * Math.cos(radians)
  const b = chroma * Math.sin(radians)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  // A channel past the ends of the screen's range has no hex value that draws it
  if (
    red < -0.0005 ||
    red > 1.0005 ||
    green < -0.0005 ||
    green > 1.0005 ||
    blue < -0.0005 ||
    blue > 1.0005
  ) {
    return null
  }
  return [toGamma(red), toGamma(green), toGamma(blue)]
}

/**
 * Measures how far apart two colours are, as ΔE_OK: the straight distance in OKLab, times 100.
 *
 * CSS Color 4 takes 0.02 (2 here) for the smallest difference a reader notices, so two colours under 2 apart read as
 * one. The palette specimen prints this number, and its test reads it from the painted bars.
 *
 * @param first - One colour, in sRGB.
 * @param second - The other colour, in sRGB.
 * @returns The distance, 0 for the same colour.
 *
 * @example
 * ```ts
 * oklabDistance([0, 0, 0], [255, 255, 255]) // => about 100
 * ```
 */
export function oklabDistance(first: Srgb, second: Srgb): number {
  return distanceInOklab(toOklab(first), toOklab(second))
}

/**
 * Measures the distance between two colours that are already in OKLab, so that a palette is converted once and not
 * once for every pair it stands in.
 *
 * {@link oklabDistance}, {@link leastPairwiseDistance} and the incremental climb of {@link searchPalette} call it.
 *
 * @param one - One colour, in OKLab.
 * @param other - The other colour, in OKLab.
 * @returns The distance times 100 (ΔE_OK).
 *
 * @example
 * ```ts
 * distanceInOklab({ L: 0, a: 0, b: 0 }, { L: 1, a: 0, b: 0 }) // => 100
 * ```
 */
export function distanceInOklab(one: Oklab, other: Oklab): number {
  return 100 * Math.hypot(one.L - other.L, one.a - other.a, one.b - other.b)
}

/** The two colours of a palette that stand closest, and how far apart they are. */
interface ClosestPair {
  /** The distance between the two (ΔE_OK). */
  readonly distance: number
  /** The index of the first colour in the palette. */
  readonly first: number
  /** The index of the second colour in the palette; always after the first. */
  readonly second: number
}

/**
 * Finds the two colours of a palette that look most alike to a reader with one way of seeing: the least pairwise
 * distance, which is what decides whether every group of a chart can be told from every other.
 *
 * @param palette - The colours, in sRGB; at least two.
 * @param vision - How the reader sees.
 * @returns The closest pair under that vision, with its distance.
 * @throws When the palette holds fewer than two colours.
 *
 * @example
 * ```ts
 * leastPairwiseDistance([[255, 0, 0], [0, 255, 0], [0, 0, 255]], 'normal').distance // => about 48
 * ```
 */
export function leastPairwiseDistance(
  palette: readonly Srgb[],
  vision: Vision,
): ClosestPair {
  // One colour has no neighbour to be mistaken for
  if (palette.length < 2) {
    throw new Error('A palette needs two colours to have a closest pair.')
  }
  const seen = palette.map((colour) => toOklab(simulateVision(colour, vision)))
  let closest: ClosestPair = { distance: Infinity, first: 0, second: 1 }
  // Every pair, once
  for (let first = 0; first < seen.length; first++) {
    // Every colour after the first, so that no pair is counted twice
    for (let second = first + 1; second < seen.length; second++) {
      const one = seen[first]
      const other = seen[second]
      // An index inside the palette always has a colour; the guard keeps the types honest
      if (one === undefined || other === undefined) {
        continue
      }
      const distance = distanceInOklab(one, other)
      // A nearer pair replaces the closest so far
      if (distance < closest.distance) {
        closest = { distance, first, second }
      }
    }
  }
  return closest
}

/**
 * Finds the lightest and the darkest colour of a palette, by OKLab lightness.
 *
 * @param palette - The colours, in sRGB; at least one.
 * @returns The lowest and the highest lightness, each from 0 to 1.
 * @throws When the palette is empty.
 *
 * @example
 * ```ts
 * lightnessRange([[0, 0, 0], [255, 255, 255]]) // => { lowest: 0, highest: 1 } (to within rounding)
 * ```
 */
export function lightnessRange(palette: readonly Srgb[]): {
  readonly lowest: number
  readonly highest: number
} {
  // A range needs at least one colour
  if (palette.length === 0) {
    throw new Error('An empty palette has no lightness range.')
  }
  const lightness = palette.map((colour) => toOklab(colour).L)
  return { lowest: Math.min(...lightness), highest: Math.max(...lightness) }
}

/**
 * Measures how well two colours stand apart as WCAG writes it: the ratio of their relative luminances.
 *
 * @param first - One colour, in sRGB.
 * @param second - The other colour, in sRGB.
 * @returns The contrast ratio, from 1 (the same) to 21 (black on white).
 *
 * @example
 * ```ts
 * contrastRatio([0, 0, 0], [255, 255, 255]) // => 21
 * ```
 */
export function contrastRatio(first: Srgb, second: Srgb): number {
  /**
   * Weighs the three channels of a colour as the eye does.
   *
   * @param colour - The colour, in sRGB.
   * @returns Its relative luminance, from 0 to 1.
   */
  const luminance = (colour: Srgb): number =>
    0.2126 * toLinear(colour[0]) +
    0.7152 * toLinear(colour[1]) +
    0.0722 * toLinear(colour[2])
  const one = luminance(first)
  const other = luminance(second)
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05)
}

/**
 * Finds the least angle between two neighbouring hues of a palette, going round the colour wheel (OKLCH hue, in
 * degrees), so that "distinct hues" is a number and not a look.
 *
 * @param palette - The colours, in sRGB; at least two.
 * @returns The smallest gap, in degrees, between two colours that stand next to each other round the wheel; with
 * hues spread evenly over six colours it is 60.
 * @throws When the palette holds fewer than two colours.
 *
 * @example
 * ```ts
 * leastHueGap([[255, 0, 0], [0, 255, 0], [0, 0, 255]]) // => about 100, the red and the blue being closest round the wheel
 * ```
 */
export function leastHueGap(palette: readonly Srgb[]): number {
  // One colour has no neighbour round the wheel
  if (palette.length < 2) {
    throw new Error('A palette needs two colours to have a hue gap.')
  }
  const hues = palette
    .map((colour) => {
      const { a, b } = toOklab(colour)
      return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
    })
    .sort((first, second) => first - second)
  const first = hues[0] ?? 0
  const last = hues.at(-1) ?? 0
  // The gap that closes the circle, from the last hue back to the first
  let least = first + 360 - last
  // Each gap between two hues that follow each other
  for (let at = 1; at < hues.length; at++) {
    least = Math.min(least, (hues[at] ?? 0) - (hues[at - 1] ?? 0))
  }
  return least
}
