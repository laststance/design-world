import {
  contrastRatio,
  distanceInOklab,
  leastHueGap,
  leastPairwiseDistance,
  oklchToSrgb,
  simulateVision,
  toOklab,
  VISIONS,
} from './colour-vision.ts'
import type { Oklab, Srgb, Vision } from './colour-vision.ts'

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

/** A colour during the climb, with everything derived from its rounded hex channels kept beside it. */
interface EvaluatedColour {
  readonly lch: Lch
  readonly pixel: Srgb
  readonly hue: number
  readonly seen: Readonly<Record<Vision, Oklab>>
}

/** The live state of one restart: each colour with its derived values, and the pairwise distances under each vision. */
interface ClimbState {
  readonly colours: EvaluatedColour[]
  readonly pairs: Readonly<Record<Vision, Float64Array>>
  readonly scratchRows: Readonly<Record<Vision, Float64Array>>
  distances: Record<Vision, number>
  score: number
}

/**
 * Draws a colour from its three numbers as the page would paint it, rounded to whole sRGB channels.
 *
 * @param colour - Lightness, chroma and hue.
 * @returns The rounded sRGB channels, or `null` when the screen cannot draw it.
 */
function drawPixel(colour: Lch): Srgb | null {
  const exact = oklchToSrgb(colour.lightness, colour.chroma, colour.hue)
  // A colour outside the screen has no hex value
  if (exact === null) {
    return null
  }
  return [Math.round(exact[0]), Math.round(exact[1]), Math.round(exact[2])]
}

/**
 * Checks one drawn colour against the palette constraints and computes its OKLCH hue angle.
 *
 * @param pixel - Rounded sRGB channels.
 * @param constraints - What each colour has to keep.
 * @returns The hue angle in degrees (`0 <= hue < 360`), or `null` when the colour breaks a constraint.
 */
function allowedHueOf(
  pixel: Srgb,
  constraints: PaletteConstraints,
): number | null {
  const { L, a, b } = toOklab(pixel)
  const chroma = Math.hypot(a, b)
  // Lightness, chroma and contrast against the background each bound a single colour
  if (
    L < constraints.lowestLightness ||
    L > constraints.highestLightness ||
    chroma < constraints.minimumChroma ||
    chroma > constraints.maximumChroma ||
    contrastRatio(pixel, constraints.background) < constraints.minimumContrast
  ) {
    return null
  }
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
}

/**
 * Tells whether a candidate hue stays at least `minimumHueGap` degrees away from every other colour in the palette.
 *
 * @param colours - The current colours of the palette.
 * @param skipIndex - The slot being replaced.
 * @param hue - Candidate hue, in degrees.
 * @param minimumHueGap - The least angle allowed between two hues round the wheel.
 * @returns True when every other colour stands far enough away.
 */
function keepsHueGap(
  colours: readonly EvaluatedColour[],
  skipIndex: number,
  hue: number,
  minimumHueGap: number,
): boolean {
  // Every unchanged colour is checked against the moved colour's hue
  for (let at = 0; at < colours.length; at++) {
    // The slot being replaced is not compared with itself
    if (at === skipIndex) {
      continue
    }
    const other = colours[at]
    // An index inside the palette always has a colour
    if (other === undefined) {
      continue
    }
    const difference = Math.abs(hue - other.hue)
    const gap = difference <= 180 ? difference : 360 - difference
    // Two hues too close round the wheel disqualify the move
    if (gap < minimumHueGap) {
      return false
    }
  }
  return true
}

/**
 * Builds the three pairwise distance matrices and initial score for a valid starting palette.
 *
 * @param colours - The starting colours, already checked against the constraints and hue gap.
 * @returns The initial state of the climb.
 */
function initialClimbState(colours: EvaluatedColour[]): ClimbState {
  const count = colours.length
  const pairs: Record<Vision, Float64Array> = {
    normal: new Float64Array(count * count),
    deuteranopia: new Float64Array(count * count),
    protanopia: new Float64Array(count * count),
  }
  const distances: Record<Vision, number> = {
    normal: Infinity,
    deuteranopia: Infinity,
    protanopia: Infinity,
  }
  // Fill every unordered pair once for each vision
  for (const vision of VISIONS) {
    const matrix = pairs[vision]
    let least = Infinity
    // First colour of the pair
    for (let first = 0; first < count; first++) {
      const one = colours[first]?.seen[vision]
      // Second colour of the pair, always after the first
      for (let second = first + 1; second < count; second++) {
        const other = colours[second]?.seen[vision]
        // Every slot inside the palette holds a colour
        if (one === undefined || other === undefined) {
          continue
        }
        const distance = distanceInOklab(one, other)
        matrix[first * count + second] = distance
        matrix[second * count + first] = distance
        // Track the closest pair under this vision
        if (distance < least) {
          least = distance
        }
      }
    }
    distances[vision] = least
  }
  return {
    colours,
    pairs,
    scratchRows: {
      normal: new Float64Array(count),
      deuteranopia: new Float64Array(count),
      protanopia: new Float64Array(count),
    },
    distances,
    score: Math.min(
      distances.normal,
      distances.deuteranopia,
      distances.protanopia,
    ),
  }
}

/**
 * Measures the distances from a moved colour to every other slot under one vision into the scratch row, returning the
 * closest distance or `null` as soon as a pair drops below the current score.
 *
 * @param state - The current climb state.
 * @param index - The slot being moved.
 * @param candidate - The moved colour in OKLab under `vision`.
 * @param vision - Which vision is being scored.
 * @returns The closest pair involving the moved slot, or `null` when beaten by `state.score`.
 */
function measureMovedRow(
  state: ClimbState,
  index: number,
  candidate: Oklab,
  vision: Vision,
): number | null {
  const count = state.colours.length
  const row = state.scratchRows[vision]
  let least = Infinity
  // Measure only the pairs that involve the moved slot first, so a bad move exits at once
  for (let at = 0; at < count; at++) {
    // A colour has no distance to itself
    if (at === index) {
      continue
    }
    const other = state.colours[at]?.seen[vision]
    // Every slot inside the palette holds a colour
    if (other === undefined) {
      continue
    }
    const distance = distanceInOklab(candidate, other)
    // Any pair closer than the current score disqualifies the move without looking further
    if (distance < state.score) {
      return null
    }
    row[at] = distance
    least = Math.min(least, distance)
  }
  return least
}

/**
 * Finds the smallest pairwise distance among the unchanged slots (those other than the moved slot) under one vision.
 *
 * @param matrix - The flat pairwise distance matrix for `vision`.
 * @param count - Number of colours in the palette.
 * @param index - The slot being moved (skipped).
 * @param initial - Starting upper bound (from the moved slot's row).
 * @returns The smallest distance across `initial` and every unchanged pair.
 */
function minUnchangedPair(
  matrix: Float64Array,
  count: number,
  index: number,
  initial: number,
): number {
  let least = initial
  // Include the unchanged pairs that do not involve the moved slot
  for (let first = 0; first < count; first++) {
    // Pairs involving the moved slot were measured in measureMovedRow
    if (first === index) {
      continue
    }
    const rowOffset = first * count
    // Every unchanged partner after the first
    for (let second = first + 1; second < count; second++) {
      // Pairs involving the moved slot were measured in measureMovedRow
      if (second === index) {
        continue
      }
      const distance = matrix[rowOffset + second] ?? Infinity
      least = Math.min(least, distance)
    }
  }
  return least
}

/**
 * Evaluates a candidate colour under one vision against the other colours and returns the new minimum pairwise
 * distance, or `null` as soon as the score drops below the current best of the restart.
 *
 * @param state - The current climb state.
 * @param index - The slot being moved.
 * @param candidate - The moved colour in OKLab under `vision`.
 * @param vision - Which vision is being scored.
 * @returns The overall least pairwise distance under `vision`, or `null` if beaten.
 */
function scoreVisionMove(
  state: ClimbState,
  index: number,
  candidate: Oklab,
  vision: Vision,
): number | null {
  const rowLeast = measureMovedRow(state, index, candidate, vision)
  // A pair in the moved row already dropped below the current score
  if (rowLeast === null) {
    return null
  }
  const least = minUnchangedPair(
    state.pairs[vision],
    state.colours.length,
    index,
    rowLeast,
  )
  // A move whose overall minimum under this vision drops below the current score cannot win
  if (least < state.score) {
    return null
  }
  return least
}

/**
 * Commits an accepted single-colour move into the climb state, updating only the slot's derived values and its row and
 * column in each vision's distance matrix from the state's scratch rows.
 *
 * @param state - The live climb state to update.
 * @param index - The moved slot.
 * @param colour - The moved colour's derived record.
 * @param distances - The new least pairwise distances per vision.
 */
function commitMove(
  state: ClimbState,
  index: number,
  colour: EvaluatedColour,
  distances: Record<Vision, number>,
): void {
  const count = state.colours.length
  state.colours[index] = colour
  // Update the moved slot's row and column in each vision's distance matrix
  for (const vision of VISIONS) {
    const matrix = state.pairs[vision]
    const row = state.scratchRows[vision]
    // Write symmetrically for every partner slot
    for (let at = 0; at < count; at++) {
      // The diagonal stays zero
      if (at === index) {
        continue
      }
      const distance = row[at] ?? 0
      matrix[index * count + at] = distance
      matrix[at * count + index] = distance
    }
  }
  state.distances = distances
  state.score = Math.min(
    distances.normal,
    distances.deuteranopia,
    distances.protanopia,
  )
}

/**
 * Says whether two rounded sRGB colours have the exact same three channels.
 *
 * @param first - First colour.
 * @param second - Second colour.
 * @returns Whether red, green and blue are all equal.
 */
function samePixel(first: Srgb, second: Srgb): boolean {
  return (
    first[0] === second[0] && first[1] === second[1] && first[2] === second[2]
  )
}

/**
 * Scores a candidate rounded pixel across all three visions, stopping as soon as any vision drops below the current
 * restart score.
 *
 * @param state - The live climb state.
 * @param index - The slot being moved.
 * @param pixel - The candidate rounded sRGB colour.
 * @returns The candidate's OKLab values and new minimum pairwise distances, or `null` if beaten.
 */
function scoreAllVisions(
  state: ClimbState,
  index: number,
  pixel: Srgb,
): {
  readonly seen: Record<Vision, Oklab>
  readonly distances: Record<Vision, number>
} | null {
  // Score the red-green deficiencies first, as they are nearly always the tightest bound
  const seenDeuter = toOklab(simulateVision(pixel, 'deuteranopia'))
  const deuteranopia = scoreVisionMove(state, index, seenDeuter, 'deuteranopia')
  // Stop early if deuteranopia drops below the current score
  if (deuteranopia === null) {
    return null
  }
  const seenProtan = toOklab(simulateVision(pixel, 'protanopia'))
  const protanopia = scoreVisionMove(state, index, seenProtan, 'protanopia')
  // Stop early if protanopia drops below the current score
  if (protanopia === null) {
    return null
  }
  const seenNormal = toOklab(simulateVision(pixel, 'normal'))
  const normal = scoreVisionMove(state, index, seenNormal, 'normal')
  // Stop if normal vision drops below the current score
  if (normal === null) {
    return null
  }
  return {
    seen: {
      normal: seenNormal,
      deuteranopia: seenDeuter,
      protanopia: seenProtan,
    },
    distances: { normal, deuteranopia, protanopia },
  }
}

/**
 * Tries moving one colour of the climb, computing derived values for that colour alone and keeping the move when it
 * holds the constraints and does not lower the score.
 *
 * @param state - The live climb state.
 * @param index - The slot being moved.
 * @param movedLch - The candidate OKLCH values for that slot.
 * @param constraints - The palette constraints.
 */
function tryMove(
  state: ClimbState,
  index: number,
  movedLch: Lch,
  constraints: PaletteConstraints,
): void {
  const previous = state.colours[index]
  const pixel = drawPixel(movedLch)
  // A colour outside the screen or an invalid slot cannot be kept
  if (previous === undefined || pixel === null) {
    return
  }
  // When rounding gives the exact same hex channels, the score is unchanged and the move is always kept
  if (samePixel(pixel, previous.pixel)) {
    state.colours[index] = { ...previous, lch: movedLch }
    return
  }
  const hue = allowedHueOf(pixel, constraints)
  // A colour that breaks lightness, chroma, contrast or hue gap fails before any vision simulation runs
  if (
    hue === null ||
    !keepsHueGap(state.colours, index, hue, constraints.minimumHueGap)
  ) {
    return
  }
  const scored = scoreAllVisions(state, index, pixel)
  // Stop if any vision dropped below the current score
  if (scored === null) {
    return
  }
  commitMove(
    state,
    index,
    { lch: movedLch, pixel, hue, seen: scored.seen },
    scored.distances,
  )
}

/**
 * Evaluates a whole candidate starting palette and builds its climb state when every colour keeps the constraints.
 *
 * @param colours - The starting colours in OKLCH.
 * @param constraints - The palette constraints.
 * @returns The initial climb state, or `null` when any colour cannot be drawn or breaks a constraint.
 */
function startStateOf(
  colours: readonly Lch[],
  constraints: PaletteConstraints,
): ClimbState | null {
  const evaluated: EvaluatedColour[] = []
  // Check each colour on its own before building pairwise distances
  for (const lch of colours) {
    const pixel = drawPixel(lch)
    // One out-of-gamut colour spoils the start
    if (pixel === null) {
      return null
    }
    const hue = allowedHueOf(pixel, constraints)
    // One disallowed colour spoils the start
    if (hue === null) {
      return null
    }
    evaluated.push({
      lch,
      pixel,
      hue,
      seen: {
        normal: toOklab(simulateVision(pixel, 'normal')),
        deuteranopia: toOklab(simulateVision(pixel, 'deuteranopia')),
        protanopia: toOklab(simulateVision(pixel, 'protanopia')),
      },
    })
  }
  // Check the hue gap across the whole starting palette
  if (
    leastHueGap(evaluated.map((colour) => colour.pixel)) <
    constraints.minimumHueGap
  ) {
    return null
  }
  return initialClimbState(evaluated)
}

/**
 * Keeps a number inside a range.
 *
 * @param value - The number.
 * @param low - The lowest value.
 * @param high - The highest value.
 * @returns The number, or the end of the range it passed.
 */
function clampRange(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

/**
 * Nudges one colour in OKLCH by a narrow or wide random step, clamped to the search bounds.
 *
 * @param colour - The current colour.
 * @param wide - Whether to take a wide step.
 * @param between - Random draw helper in `[low, high)`.
 * @param options - The search bounds.
 * @returns The candidate OKLCH colour.
 */
function nudgeColour(
  colour: Lch,
  wide: boolean,
  between: (low: number, high: number) => number,
  options: PaletteSearchOptions,
): Lch {
  return {
    lightness: clampRange(
      colour.lightness + between(-1, 1) * (wide ? 0.02 : 0.004),
      options.lowestLightness,
      options.highestLightness,
    ),
    chroma: clampRange(
      colour.chroma + between(-1, 1) * (wide ? 0.04 : 0.01),
      options.minimumChroma,
      options.maximumChroma,
    ),
    hue: (colour.hue + between(-1, 1) * (wide ? 30 : 4) + 360) % 360,
  }
}

/**
 * Looks for the palette whose closest pair is farthest apart under all three ways of seeing.
 *
 * Colours move by lightness, chroma and hue, the numbers the constraints are written in. It starts again from random
 * palettes whose hues are spread round the wheel, and from each a climb changes one colour at a time and keeps a
 * change that keeps the constraints and does not lower the score. A palette is always judged as the hex values the
 * page paints, rounded to whole channels. Each colour keeps its derived hex, OKLab and simulated values so that a step
 * moving one colour computes only that colour's values.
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
   * Draws a start: hues spread evenly round the wheel and moved a little, lightness and chroma anywhere in range.
   *
   * @returns The evaluated initial state of the climb.
   * @throws When two thousand tries find none that keeps the constraints.
   */
  const randomStart = (): ClimbState => {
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
      const state = startStateOf(start, options)
      // The first start that keeps the constraints is taken
      if (state !== null) {
        return state
      }
    }
    throw new Error('The constraints leave no palette to start from.')
  }
  let best: FoundPalette | null = null
  // Each restart is a new random palette
  for (let restart = 0; restart < options.restarts; restart++) {
    const state = randomStart()
    // Each step moves one colour a little, or sometimes a lot
    for (let step = 0; step < options.steps; step++) {
      const index = Math.floor(next() * options.count)
      const wide = next() < 0.3
      const colour = state.colours[index]?.lch
      // Every index drawn from count names a colour in the palette
      if (colour === undefined) {
        continue
      }
      tryMove(
        state,
        index,
        nudgeColour(colour, wide, between, options),
        options,
      )
    }
    const final: FoundPalette = {
      palette: state.colours.map((colour) => colour.pixel),
      distances: { ...state.distances },
      score: state.score,
    }
    // The best restart so far is the answer
    if (best === null || final.score > best.score) {
      best = final
    }
  }
  // Without a scored palette the constraints left nothing to find
  if (best === null) {
    throw new Error('The search found no palette that keeps the constraints.')
  }
  return best
}
