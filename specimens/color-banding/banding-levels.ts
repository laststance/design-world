import { parseHex, toHex } from '../../lib/colour-vision.ts'
import type { Srgb } from '../../lib/colour-vision.ts'

/**
 * Cuts a gradient of the dark panel into flat stripes, the picture of a screen that has only a few levels across the
 * ramp.
 *
 * Each stripe takes the gradient's colour at the middle of its share of the panel, rounded to whole channels, so that
 * the stripes' mean is the gradient's mean (the ramp's midpoint) to within the rounding. The page's style block holds
 * these values as written; the specimen's test compares them with this output, and the step between two stripes (each
 * channel at least 3 of 255 when the ramp spans at least 36 levels in each channel) is what makes the stripes visible.
 *
 * @param start - The colour at the top of the panel.
 * @param end - The colour at the bottom of the panel.
 * @param count - How many stripes.
 * @returns The colour of each stripe, from the top.
 *
 * @example
 * ```ts
 * stripeLevels([48, 56, 124], [10, 14, 38], 12).map(toHex) // => ['#2e3678', '#2b3371', ...]
 * ```
 */
export function stripeLevels(
  start: Srgb,
  end: Srgb,
  count: number,
): readonly Srgb[] {
  return Array.from({ length: count }, (_unused, at): Srgb => {
    const share = (at + 0.5) / count
    const [red = 0, green = 0, blue = 0] = start.map((channel, index) =>
      Math.round(channel + ((end[index] ?? 0) - channel) * share),
    )
    return [red, green, blue]
  })
}

/**
 * Writes the stripes as the stops of a CSS `linear-gradient`: each stripe a flat colour between two percentages.
 *
 * @param stripes - The colour of each stripe, from the top.
 * @returns The stops, one line each, such as `#2e3678 0% 8.333%`.
 *
 * @example
 * ```ts
 * stripeStops([[1, 2, 3], [4, 5, 6]]) // => ['#010203 0% 50%', '#040506 50% 100%']
 * ```
 */
export function stripeStops(stripes: readonly Srgb[]): string[] {
  return stripes.map((stripe, at) => {
    const from = Number(((at / stripes.length) * 100).toFixed(3))
    const to = Number((((at + 1) / stripes.length) * 100).toFixed(3))
    return `${toHex(stripe)} ${from}% ${to}%`
  })
}

/**
 * Reads the two ends of the panel's gradient from a CSS declaration such as `linear-gradient(to bottom, #30387c, #0a0e26)`.
 *
 * @param declaration - The text of the gradient.
 * @returns The colour at the top and the colour at the bottom.
 * @throws When the text holds no two hex colours.
 *
 * @example
 * ```ts
 * gradientEnds('linear-gradient(to bottom, #30387c, #0a0e26)') // => [[48, 56, 124], [10, 14, 38]]
 * ```
 */
export function gradientEnds(declaration: string): readonly [Srgb, Srgb] {
  const [top, bottom] = declaration.match(/#[0-9a-f]{6}/giu) ?? []
  // A gradient with fewer than two colours has no ends to cut
  if (top === undefined || bottom === undefined) {
    throw new Error(`"${declaration}" holds no two hex colours.`)
  }
  return [parseHex(top), parseHex(bottom)]
}
