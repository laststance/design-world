/**
 * Colour maths for the specimens that teach chroma and colour gamut: OKLCH to sRGB and back, the largest chroma that
 * sRGB can show at a lightness and a hue, and the CSS Color 4 gamut mapping (chroma reduction in OKLCH with local
 * clipping) that a screen ought to apply to a colour it cannot show.
 *
 * Why it exists: a page that says "chroma holds at 0.07" or "the browser keeps hue and lightness" states a number, and
 * a number on this site is what the pixels do. This module computes the numbers (so that no figure is typed by hand and
 * trusted), and the specs read the painted colours back through {@link srgb8ToOklch} to compare them.
 *
 * The matrices are the ones of the CSS Color 4 sample code (XYZ relative to D65, recalculated for 64-bit precision), the
 * same that the browsers convert with, so a colour converted here and by the engine agree to the last place.
 *
 * Who calls it: the unit tests beside it, and `tests/site/chroma-gamut-specimens.spec.ts`, which reads the painted
 * swatches. The specimens themselves are static files whose literal numbers a unit test proves equal to this module's
 * output.
 */

/** A colour in OKLCH: lightness from 0 to 1, chroma from 0 (grey) and hue in degrees from 0 to 360. */
export interface Oklch {
  readonly l: number
  readonly c: number
  readonly h: number
}

/** Three channels of a colour in a red, green and blue space: 0 to 1 unless a function says 0 to 255. */
type Channels = readonly [number, number, number]

/** A 3 by 3 matrix, by rows. */
type Matrix = readonly [Channels, Channels, Channels]

/** The linear-light sRGB to XYZ (D65) matrix of the CSS Color 4 sample code. */
const LINEAR_SRGB_TO_XYZ: Matrix = [
  [506752 / 1228815, 87881 / 245763, 12673 / 70218],
  [87098 / 409605, 175762 / 245763, 12673 / 175545],
  [7918 / 409605, 87881 / 737289, 1001167 / 1053270],
]

/** The XYZ (D65) to linear-light sRGB matrix of the CSS Color 4 sample code. */
const XYZ_TO_LINEAR_SRGB: Matrix = [
  [12831 / 3959, -329 / 214, -1974 / 3959],
  [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
  [705 / 12673, -2585 / 12673, 705 / 667],
]

/** The XYZ (D65) to LMS matrix of the CSS Color 4 sample code (Oklab, 64-bit precision). */
const XYZ_TO_LMS: Matrix = [
  [0.819022437996703, 0.3619062600528904, -0.1288737815209879],
  [0.0329836539323885, 0.9292868615863434, 0.0361446663506424],
  [0.0481771893596242, 0.2642395317527308, 0.6335478284694309],
]

/** The non-linear LMS to Oklab matrix of the CSS Color 4 sample code. */
const LMS_TO_OKLAB: Matrix = [
  [0.210454268309314, 0.7936177747023054, -0.0040720430116193],
  [1.9779985324311684, -2.42859224204858, 0.450593709617411],
  [0.0259040424655478, 0.7827717124575296, -0.8086757549230774],
]

/** The LMS to XYZ (D65) matrix of the CSS Color 4 sample code. */
const LMS_TO_XYZ: Matrix = [
  [1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
  [-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
  [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
]

/** The Oklab to non-linear LMS matrix of the CSS Color 4 sample code. */
const OKLAB_TO_LMS: Matrix = [
  [1, 0.3963377773761749, 0.2158037573099136],
  [1, -0.1055613458156586, -0.0638541728258133],
  [1, -0.0894841775298119, -1.2914855480194092],
]

/** One just noticeable difference in OKLCH, the threshold of the CSS Color 4 gamut mapping. */
const JUST_NOTICEABLE_DIFFERENCE = 0.02

/** The width of the chroma interval at which the CSS Color 4 binary search stops. */
const SEARCH_EPSILON = 0.0001

/** How far a linear channel may lie outside 0 to 1 and still count as inside the gamut (rounding of the conversion). */
const IN_GAMUT_TOLERANCE = 1e-6

/**
 * Multiplies a 3 by 3 matrix by a column of three numbers.
 *
 * @param matrix - The matrix, by rows.
 * @param column - The three numbers.
 * @returns The product, three numbers.
 */
function applyMatrix(matrix: Matrix, column: Channels): Channels {
  const [first, second, third] = column
  const [firstRow, secondRow, thirdRow] = matrix
  return [
    firstRow[0] * first + firstRow[1] * second + firstRow[2] * third,
    secondRow[0] * first + secondRow[1] * second + secondRow[2] * third,
    thirdRow[0] * first + thirdRow[1] * second + thirdRow[2] * third,
  ]
}

/**
 * Applies one function to each of three channels.
 *
 * @param channels - The three channels.
 * @param transform - What to do to each channel.
 * @returns The three results, in the same order.
 */
function mapChannels(
  channels: Channels,
  transform: (channel: number) => number,
): Channels {
  return [
    transform(channels[0]),
    transform(channels[1]),
    transform(channels[2]),
  ]
}

/**
 * Decodes one gamma-encoded sRGB channel to linear light, keeping the sign of a channel outside 0 to 1 (the extended
 * transfer function that CSS Color 4 uses, so that an out-of-gamut value survives a conversion).
 *
 * @param encoded - The channel, 0 to 1 inside the gamut.
 * @returns The linear-light channel.
 */
function decodeChannel(encoded: number): number {
  const sign = encoded < 0 ? -1 : 1
  const magnitude = Math.abs(encoded)
  // The short straight part near black
  if (magnitude <= 0.04045) {
    return encoded / 12.92
  }
  return sign * ((magnitude + 0.055) / 1.055) ** 2.4
}

/**
 * Encodes one linear-light channel as a gamma-encoded sRGB channel, keeping the sign of a channel outside 0 to 1.
 *
 * @param linear - The linear-light channel.
 * @returns The encoded channel.
 */
function encodeChannel(linear: number): number {
  const sign = linear < 0 ? -1 : 1
  const magnitude = Math.abs(linear)
  // The short straight part near black
  if (magnitude > 0.0031308) {
    return sign * (1.055 * magnitude ** (1 / 2.4) - 0.055)
  }
  return 12.92 * linear
}

/**
 * Converts an OKLCH colour to Oklab: the same lightness, with the chroma and hue turned into the two axes a and b.
 *
 * @param color - The colour in OKLCH.
 * @returns Lightness, a and b.
 *
 * @example
 * ```ts
 * oklchToOklab({ l: 0.7, c: 0.1, h: 0 }) // [0.7, 0.1, 0]
 * ```
 */
function oklchToOklab(color: Oklch): Channels {
  const radians = (color.h * Math.PI) / 180
  return [color.l, color.c * Math.cos(radians), color.c * Math.sin(radians)]
}

/**
 * Converts an Oklab colour to OKLCH. A hue of a colour with no chroma is 0.
 *
 * @param oklab - Lightness, a and b.
 * @returns The colour in OKLCH, with the hue from 0 up to 360.
 *
 * @example
 * ```ts
 * oklabToOklch([0.7, 0, 0.1]) // { l: 0.7, c: 0.1, h: 90 }
 * ```
 */
function oklabToOklch(oklab: Channels): Oklch {
  const [lightness, axisA, axisB] = oklab
  const degrees = (Math.atan2(axisB, axisA) * 180) / Math.PI
  return {
    l: lightness,
    c: Math.hypot(axisA, axisB),
    h: degrees < 0 ? degrees + 360 : degrees,
  }
}

/**
 * Converts an OKLCH colour to linear-light sRGB without clamping, so that a channel below 0 or above 1 says by how
 * much the colour lies outside the sRGB gamut.
 *
 * @param color - The colour in OKLCH.
 * @returns The linear-light red, green and blue.
 *
 * @example
 * ```ts
 * oklchToLinearSrgb({ l: 1, c: 0, h: 0 }) // about [1, 1, 1]
 * ```
 */
function oklchToLinearSrgb(color: Oklch): Channels {
  const lms = applyMatrix(OKLAB_TO_LMS, oklchToOklab(color))
  const xyz = applyMatrix(
    LMS_TO_XYZ,
    mapChannels(lms, (channel) => channel ** 3),
  )
  return applyMatrix(XYZ_TO_LINEAR_SRGB, xyz)
}

/**
 * Converts an OKLCH colour to gamma-encoded sRGB without clamping.
 *
 * @param color - The colour in OKLCH.
 * @returns The red, green and blue, 0 to 1 inside the gamut and outside it for a colour the gamut cannot show.
 *
 * @example
 * ```ts
 * oklchToSrgb({ l: 0.7, c: 0.3, h: 150 }) // green above 1: the colour cannot be shown
 * ```
 */
export function oklchToSrgb(color: Oklch): Channels {
  return mapChannels(oklchToLinearSrgb(color), encodeChannel)
}

/**
 * Converts a gamma-encoded sRGB colour to OKLCH, which is how a painted pixel is read back to a chroma and a hue.
 *
 * @param encoded - The red, green and blue, 0 to 1.
 * @returns The colour in OKLCH.
 *
 * @example
 * ```ts
 * srgbToOklch([1, 0, 0]) // about { l: 0.628, c: 0.2577, h: 29.23 }
 * ```
 */
export function srgbToOklch(encoded: Channels): Oklch {
  const xyz = applyMatrix(
    LINEAR_SRGB_TO_XYZ,
    mapChannels(encoded, decodeChannel),
  )
  const lms = applyMatrix(XYZ_TO_LMS, xyz)
  const oklab = applyMatrix(
    LMS_TO_OKLAB,
    mapChannels(lms, (channel) => Math.cbrt(channel)),
  )
  return oklabToOklch(oklab)
}

/**
 * Converts the 8-bit pixel of a screenshot to OKLCH.
 *
 * @param rgb - The red, green and blue, 0 to 255.
 * @returns The colour in OKLCH.
 *
 * @example
 * ```ts
 * srgb8ToOklch([0, 203, 0]) // about { l: 0.7318, c: 0.2480, h: 142.5 }
 * ```
 */
export function srgb8ToOklch(rgb: Channels): Oklch {
  return srgbToOklch(mapChannels(rgb, (channel) => channel / 255))
}

/**
 * Rounds gamma-encoded sRGB channels to the 8-bit values a screen takes, and keeps them inside 0 to 255.
 *
 * @param encoded - The red, green and blue, 0 to 1.
 * @returns The red, green and blue, whole numbers from 0 to 255.
 *
 * @example
 * ```ts
 * toRgb8([0, 0.8, 0]) // [0, 204, 0]
 * ```
 */
export function toRgb8(encoded: Channels): Channels {
  return mapChannels(encoded, (channel) =>
    Math.min(255, Math.max(0, Math.round(channel * 255))),
  )
}

/**
 * Writes 8-bit channels as the CSS a style sheet takes.
 *
 * @param rgb - The red, green and blue, whole numbers from 0 to 255.
 * @returns For example `rgb(0 203 0)`.
 *
 * @example
 * ```ts
 * rgbCss([0, 203, 0]) // 'rgb(0 203 0)'
 * ```
 */
export function rgbCss(rgb: Channels): string {
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`
}

/**
 * Says whether sRGB can show a colour: every linear channel lies between 0 and 1.
 *
 * @param color - The colour in OKLCH.
 * @returns Whether the colour is inside the sRGB gamut.
 *
 * @example
 * ```ts
 * isInSrgb({ l: 0.7, c: 0.15, h: 150 }) // true
 * isInSrgb({ l: 0.7, c: 0.3, h: 150 }) // false
 * ```
 */
export function isInSrgb(color: Oklch): boolean {
  return oklchToLinearSrgb(color).every(
    (channel) =>
      channel >= -IN_GAMUT_TOLERANCE && channel <= 1 + IN_GAMUT_TOLERANCE,
  )
}

/**
 * Finds the largest chroma that sRGB can show at a lightness and a hue, by bisection along the line of constant
 * lightness and hue from grey outwards.
 *
 * @param lightness - The OKLCH lightness, 0 to 1.
 * @param hue - The hue in degrees.
 * @returns The largest chroma still inside sRGB, to a millionth.
 *
 * @example
 * ```ts
 * maxChromaInSrgb(0.9, 250) // about 0.0775
 * ```
 */
export function maxChromaInSrgb(lightness: number, hue: number): number {
  let inside = 0
  let outside = 0.5
  // Halve the interval between a chroma that fits and one that does not, until it is a millionth wide
  while (outside - inside > 1e-6) {
    const middle = (inside + outside) / 2
    // A chroma that fits moves the lower end up, one that does not moves the upper end down
    if (isInSrgb({ l: lightness, c: middle, h: hue })) {
      inside = middle
    } else {
      outside = middle
    }
  }
  return inside
}

/**
 * Chooses the chroma that one row of swatches can all have: the largest chroma, in steps of a hundredth, that sRGB can
 * show at every lightness of the row. This is how the chroma ladder's "Fixed chroma" row got its number.
 *
 * @param lightnesses - The lightnesses of the row's swatches.
 * @param hue - The hue of the row in degrees.
 * @returns The limit at each lightness, the least of them, and the chroma chosen (the least limit rounded down to a
 * hundredth).
 *
 * @example
 * ```ts
 * chromaThatHolds([0.3, 0.45, 0.6, 0.75, 0.9], 250).chroma // 0.07
 * ```
 */
export function chromaThatHolds(
  lightnesses: readonly number[],
  hue: number,
): {
  readonly limits: readonly number[]
  readonly least: number
  readonly chroma: number
} {
  const limits = lightnesses.map((lightness) => maxChromaInSrgb(lightness, hue))
  const least = Math.min(...limits)
  // The tolerance keeps a limit that is a whole hundredth to a millionth from rounding down a step
  return {
    limits,
    least,
    chroma: Math.floor((least + 1e-6) * 100) / 100,
  }
}

/**
 * Clips a colour into sRGB the way the engines do today: it converts to gamma-encoded sRGB and clamps each channel to
 * 0 to 1. The hue and lightness move, because the channels keep none of their proportions.
 *
 * @param color - The colour in OKLCH.
 * @returns The red, green and blue, 0 to 1.
 *
 * @example
 * ```ts
 * clipToSrgb({ l: 0.7, c: 0.3, h: 150 }) // [0, 0.796, 0]
 * ```
 */
export function clipToSrgb(color: Oklch): Channels {
  return mapChannels(oklchToSrgb(color), (channel) =>
    Math.min(1, Math.max(0, channel)),
  )
}

/**
 * Measures the difference between two colours as CSS Color 4 does for gamut mapping: the Euclidean distance in Oklab.
 *
 * @param first - One colour in OKLCH.
 * @param second - The other colour in OKLCH.
 * @returns The distance, where 0.02 is one just noticeable difference.
 *
 * @example
 * ```ts
 * deltaEOK({ l: 0.7, c: 0, h: 0 }, { l: 0.72, c: 0, h: 0 }) // 0.02
 * ```
 */
export function deltaEOK(first: Oklch, second: Oklch): number {
  const [firstLightness, firstA, firstB] = oklchToOklab(first)
  const [secondLightness, secondA, secondB] = oklchToOklab(second)
  return Math.hypot(
    firstLightness - secondLightness,
    firstA - secondA,
    firstB - secondB,
  )
}

/**
 * Brings an OKLCH colour into the sRGB gamut by the CSS Color 4 algorithm "Binary Search Gamut Mapping with Local
 * MINDE": the lightness and hue stay and the chroma is reduced by bisection until the colour fits, or until clipping
 * it moves it by less than one just noticeable difference (0.02 in Oklab), when the clipped colour is the answer.
 * A lightness of 1 or more gives white, and 0 or less black.
 *
 * This is what a screen ought to paint for a colour it cannot show. The engines measured in December 2026 clip each
 * channel instead ({@link clipToSrgb}), which is why the specimens show both.
 *
 * @param origin - The colour to bring in.
 * @returns The red, green and blue of the mapped colour, 0 to 1 and inside the gamut.
 *
 * @example
 * ```ts
 * toRgb8(gamutMapToSrgb({ l: 0.7, c: 0.3, h: 150 })) // [51, 191, 80]
 * ```
 */
export function gamutMapToSrgb(origin: Oklch): Channels {
  // A lightness at or above 1 is white, whatever the chroma
  if (origin.l >= 1) {
    return [1, 1, 1]
  }
  // A lightness at or below 0 is black, whatever the chroma
  if (origin.l <= 0) {
    return [0, 0, 0]
  }
  // A colour the gamut can show is left as it is
  if (isInSrgb(origin)) {
    return clipToSrgb(origin)
  }
  let current: Oklch = origin
  let clipped = clipToSrgb(current)
  // Clipping that moves the colour by less than one just noticeable difference is the answer at once
  if (deltaEOK(srgbToOklch(clipped), current) < JUST_NOTICEABLE_DIFFERENCE) {
    return clipped
  }
  let minimum = 0
  let maximum = origin.c
  let minimumInGamut = true
  // Bisect the chroma between grey and the asked chroma
  while (maximum - minimum > SEARCH_EPSILON) {
    const chroma = (minimum + maximum) / 2
    current = { l: origin.l, c: chroma, h: origin.h }
    // A chroma that fits, below any chroma that needed clipping, moves the lower end up
    if (minimumInGamut && isInSrgb(current)) {
      minimum = chroma
      continue
    }
    clipped = clipToSrgb(current)
    const difference = deltaEOK(srgbToOklch(clipped), current)
    // A clipped colour within one just noticeable difference is a candidate
    if (difference < JUST_NOTICEABLE_DIFFERENCE) {
      // Close enough to the threshold that more search changes nothing
      if (JUST_NOTICEABLE_DIFFERENCE - difference < SEARCH_EPSILON) {
        return clipped
      }
      minimumInGamut = false
      minimum = chroma
    } else {
      maximum = chroma
    }
  }
  return clipped
}
