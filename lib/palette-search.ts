import {
  contrastRatio,
  leastHueGap,
  leastPairwiseDistance,
  oklchToSrgb,
  toOklab,
  VISIONS,
} from './colour-vision.ts'
import type { Srgb, Vision } from './colour-vision.ts'

/** What a palette has to be and where the search may look. */
export interface PaletteConstraints {
  /** How many colours the palette holds. */
  readonly count: number
  /** The colour each one is drawn on; each colour keeps `minimumContrast` against it. */
  readonly background: Srgb
  /** The least WCAG contrast of a colour against the background (3 for a mark that is no text). */
  readonly minimumContrast: number
  /** The least OKLab chroma of a colour, so that every one is a colour and not a grey. */
  readonly minimumChroma: number
  /** The least angle, in degrees of OKLCH hue, between two colours that stand next to each other round the wheel. */
  readonly minimumHueGap: number
  /** The highest OKLab chroma of a colour, so that no group looks more colourful than the rest. */
  readonly maximumChroma: number
  /** The lowest OKLab lightness a colour may have. */
  readonly lowestLightness: number
  /** The highest OKLab lightness a colour may have. */
  readonly highestLightness: number
}

/** How long and from where the search looks; the same options always give the same palette. */
interface PaletteSearchOptions extends PaletteConstraints {
  /** The seed of the pseudo-random numbers; changing it changes where the search starts. */
  readonly seed: number
  /** How many times the search starts again from a new random palette. */
  readonly restarts: number
  /** How many changes of one colour it tries from each start. */
  readonly steps: number
}

/** A palette the search found, with what it scores under each vision. */
interface FoundPalette {
  /** The colours, each channel a whole number, in the order the search holds them. */
  readonly palette: readonly Srgb[]
  /** The least pairwise distance (ΔE_OK) under each way of seeing. */
  readonly distances: Readonly<Record<Vision, number>>
  /** The smallest of the three distances: the number the search raises. */
  readonly score: number
}

/**
 * Makes a stream of pseudo-random numbers from a seed (mulberry32), so that a search can be run again and give the
 * same palette on every machine.
 *
 * @param seed - Any whole number.
 * @returns A function that gives the next number from 0 up to, not including, 1.
 *
 * @example
 * ```ts
 * const next = randomFrom(7)
 * next() // => 0.2 or so, the same on every machine
 * ```
 */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Tells whether one colour keeps the constraints on its own: the contrast with its background, its chroma and its
 * lightness.
 *
 * @param colour - The colour, in sRGB.
 * @param constraints - What the palette has to be.
 * @returns True when the colour may stand in the palette.
 */
function isAllowed(colour: Srgb, constraints: PaletteConstraints): boolean {
  const { L, a, b } = toOklab(colour)
  return (
    L >= constraints.lowestLightness &&
    L <= constraints.highestLightness &&
    Math.hypot(a, b) >= constraints.minimumChroma &&
    Math.hypot(a, b) <= constraints.maximumChroma &&
    contrastRatio(colour, constraints.background) >= constraints.minimumContrast
  )
}

/**
 * Scores a palette by how well its two most alike colours can still be told apart by the reader who sees them worst.
 *
 * The search calls it for every change it tries; the specimen's test calls it on the colours the page paints.
 *
 * @param palette - The colours, in sRGB.
 * @param constraints - What each colour has to be.
 * @returns
 * - The least pairwise distance (ΔE_OK) under normal vision, deuteranopia and protanopia, and the smallest of the three
 * - `null` when a colour breaks a constraint, so that no such palette can win
 *
 * @example
 * ```ts
 * scorePalette(palette, constraints)?.score // => 9.8
 * ```
 */
export function scorePalette(
  palette: readonly Srgb[],
  constraints: PaletteConstraints,
): FoundPalette | null {
  // A colour that breaks a constraint, or two hues too close round the wheel, disqualify the palette
  if (
    !palette.every((colour) => isAllowed(colour, constraints)) ||
    leastHueGap(palette) < constraints.minimumHueGap
  ) {
    return null
  }
  const distances = {
    normal: leastPairwiseDistance(palette, 'normal').distance,
    deuteranopia: leastPairwiseDistance(palette, 'deuteranopia').distance,
    protanopia: leastPairwiseDistance(palette, 'protanopia').distance,
  }
  return {
    palette,
    distances,
    score: Math.min(...VISIONS.map((vision) => distances[vision])),
  }
}

/** A colour as the search holds it: the three numbers it moves, before they are drawn as a hex value. */
interface Lch {
  /** OKLab lightness. */
  readonly lightness: number
  /** OKLab chroma. */
  readonly chroma: number
  /** OKLCH hue, in degrees. */
  readonly hue: number
}

/**
 * Looks for the palette whose closest pair is farthest apart under all three ways of seeing.
 *
 * Colours move by lightness, chroma and hue, the numbers the constraints are written in. It starts again from random
 * palettes whose hues are spread round the wheel, and from each a climb changes one colour at a time and keeps a
 * change that keeps the constraints and does not lower the score. A palette is always judged as the hex values the
 * page paints, rounded to whole channels.
 *
 * It is the lever behind the palette specimen's choice of colours; the same options give the same palette on every
 * machine, and the specimen's test searches again to show that no colour was picked by eye.
 *
 * @param options - The constraints, the seed and how long to look.
 * @returns The best palette found, with its distances.
 * @throws When no start within the constraints is found, which means the constraints leave no palette.
 *
 * @example
 * ```ts
 * searchPalette({ count: 6, seed: 1, restarts: 4, steps: 800, background: [35, 35, 35], minimumContrast: 3,
 *   minimumChroma: 0.08, maximumChroma: 0.15, minimumHueGap: 40, lowestLightness: 0.72, highestLightness: 0.78 }).score
 * ```
 */
export function searchPalette(options: PaletteSearchOptions): FoundPalette {
  const next = randomFrom(options.seed)
  /**
   * Draws a number from a range.
   *
   * @param low - The lowest value.
   * @param high - The highest value.
   * @returns A number from `low` up to `high`.
   */
  const between = (low: number, high: number): number =>
    low + next() * (high - low)
  /**
   * Keeps a number inside a range.
   *
   * @param value - The number.
   * @param low - The lowest value.
   * @param high - The highest value.
   * @returns The number, or the end of the range it passed.
   */
  const clamp = (value: number, low: number, high: number): number =>
    Math.min(high, Math.max(low, value))
  /**
   * Draws a colour from its three numbers, as the page would paint it.
   *
   * @param colour - Lightness, chroma and hue.
   * @returns The colour rounded to whole channels, or `null` when the screen cannot draw it.
   */
  const drawn = (colour: Lch): Srgb | null => {
    const exact = oklchToSrgb(colour.lightness, colour.chroma, colour.hue)
    // A colour outside the screen has no hex value
    if (exact === null) {
      return null
    }
    return [Math.round(exact[0]), Math.round(exact[1]), Math.round(exact[2])]
  }
  /**
   * Judges a palette of colours as the page would paint them.
   *
   * @param colours - The colours the search holds.
   * @returns The palette's score, or `null` when it breaks a constraint or a colour cannot be drawn.
   */
  const judged = (colours: readonly Lch[]): FoundPalette | null => {
    const palette: Srgb[] = []
    // Each colour as a hex value, if the screen can draw it
    for (const colour of colours) {
      const pixel = drawn(colour)
      // One colour the screen cannot draw spoils the palette
      if (pixel === null) {
        return null
      }
      palette.push(pixel)
    }
    return scorePalette(palette, options)
  }
  /**
   * Draws a start: hues spread evenly round the wheel and moved a little, lightness and chroma anywhere in range.
   *
   * @returns Lightness, chroma and hue of each colour.
   * @throws When two thousand tries find none that keeps the constraints.
   */
  const randomStart = (): readonly Lch[] => {
    // A few tries are enough while the constraints leave room; the bound stops impossible ones
    for (let attempt = 0; attempt < 2000; attempt++) {
      const turn = between(0, 360)
      const start = Array.from(
        { length: options.count },
        (_unused, at): Lch => ({
          lightness: between(options.lowestLightness, options.highestLightness),
          chroma: between(options.minimumChroma, options.maximumChroma),
          hue:
            (turn + (at * 360) / options.count + between(-12, 12) + 360) % 360,
        }),
      )
      // The first start that keeps the constraints is taken
      if (judged(start) !== null) {
        return start
      }
    }
    throw new Error('The constraints leave no palette to start from.')
  }
  let best: FoundPalette | null = null
  // Each restart is a new random palette
  for (let restart = 0; restart < options.restarts; restart++) {
    let current = randomStart()
    let currentScore = judged(current)?.score ?? -Infinity
    // Each step moves one colour a little, or sometimes a lot
    for (let step = 0; step < options.steps; step++) {
      const index = Math.floor(next() * options.count)
      const wide = next() < 0.3
      const moved = current.map((colour, at): Lch => {
        // The colours that stay are kept as they are
        if (at !== index) {
          return colour
        }
        return {
          lightness: clamp(
            colour.lightness + between(-1, 1) * (wide ? 0.02 : 0.004),
            options.lowestLightness,
            options.highestLightness,
          ),
          chroma: clamp(
            colour.chroma + between(-1, 1) * (wide ? 0.04 : 0.01),
            options.minimumChroma,
            options.maximumChroma,
          ),
          hue: (colour.hue + between(-1, 1) * (wide ? 30 : 4) + 360) % 360,
        }
      })
      const scored = judged(moved)
      // A change that keeps the constraints and does not lower the score is kept
      if (scored !== null && scored.score >= currentScore) {
        current = moved
        currentScore = scored.score
      }
    }
    const final = judged(current)
    // The best restart so far is the answer
    if (final !== null && (best === null || final.score > best.score)) {
      best = final
    }
  }
  // Without a scored palette the constraints left nothing to find
  if (best === null) {
    throw new Error('The search found no palette that keeps the constraints.')
  }
  return best
}
