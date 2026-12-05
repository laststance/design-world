/** Where an easing's name and its numbers come from: the CSS keywords (MDN) or the named curves of easings.net. */
type EasingSource = 'MDN' | 'easings.net'

/** One easing curve: its name as its source writes it, and the two control points of its cubic Bezier. */
export interface EasingCurve {
  /** The name a source holds: `ease-in-out` (MDN's `<easing-function>`) or `easeOutQuart` (easings.net). */
  readonly name: string
  /** The page the name and the numbers come from. */
  readonly source: EasingSource
  /** The first control point's x, between 0 and 1. */
  readonly x1: number
  /** The first control point's y; it may leave 0 to 1, as the Back curves do. */
  readonly y1: number
  /** The second control point's x, between 0 and 1. */
  readonly x2: number
  /** The second control point's y; it may leave 0 to 1. */
  readonly y2: number
  /** What the curve does to the movement, in a few words. */
  readonly feel: string
}

/** The first curve of the exhibition and the one a name that matches none falls back to: constant speed. */
const LINEAR_CURVE: EasingCurve = {
  name: 'linear',
  source: 'MDN',
  x1: 0,
  y1: 0,
  x2: 1,
  y2: 1,
  feel: 'Constant speed from start to end.',
}

/**
 * The twelve curves of the exhibition, in the order the page shows them: the five keywords of CSS, then seven named
 * curves of easings.net. The numbers are the ones the two sources give for `cubic-bezier()`: MDN's `<easing-function>`
 * page for the keywords (`linear` is the line `cubic-bezier(0, 0, 1, 1)`), and each curve's `data-func` on
 * easings.net for the rest. Each name is a word one of the two pages holds.
 */
export const EASING_CURVES: readonly EasingCurve[] = [
  LINEAR_CURVE,
  {
    name: 'ease',
    source: 'MDN',
    x1: 0.25,
    y1: 0.1,
    x2: 0.25,
    y2: 1,
    feel: 'Quick start, long gentle landing: the default of CSS.',
  },
  {
    name: 'ease-in',
    source: 'MDN',
    x1: 0.42,
    y1: 0,
    x2: 1,
    y2: 1,
    feel: 'Starts slowly and speeds up until it stops short.',
  },
  {
    name: 'ease-out',
    source: 'MDN',
    x1: 0,
    y1: 0,
    x2: 0.58,
    y2: 1,
    feel: 'Starts fast and slows down as it arrives.',
  },
  {
    name: 'ease-in-out',
    source: 'MDN',
    x1: 0.42,
    y1: 0,
    x2: 0.58,
    y2: 1,
    feel: 'Slow at both ends, fastest in the middle.',
  },
  {
    name: 'easeInSine',
    source: 'easings.net',
    x1: 0.12,
    y1: 0,
    x2: 0.39,
    y2: 0,
    feel: 'A very gentle start that picks up late.',
  },
  {
    name: 'easeOutQuad',
    source: 'easings.net',
    x1: 0.5,
    y1: 1,
    x2: 0.89,
    y2: 1,
    feel: 'A soft landing, close to ease-out.',
  },
  {
    name: 'easeOutQuart',
    source: 'easings.net',
    x1: 0.25,
    y1: 1,
    x2: 0.5,
    y2: 1,
    feel: 'Most of the distance at once, then a long settle.',
  },
  {
    name: 'easeInOutCubic',
    source: 'easings.net',
    x1: 0.65,
    y1: 0,
    x2: 0.35,
    y2: 1,
    feel: 'A held start, a quick middle, a held end.',
  },
  {
    name: 'easeOutExpo',
    source: 'easings.net',
    x1: 0.16,
    y1: 1,
    x2: 0.3,
    y2: 1,
    feel: 'Nearly all of it in the first moments, then it creeps in.',
  },
  {
    name: 'easeInBack',
    source: 'easings.net',
    x1: 0.36,
    y1: 0,
    x2: 0.66,
    y2: -0.56,
    feel: 'Pulls back before it goes, like winding up.',
  },
  {
    name: 'easeOutBack',
    source: 'easings.net',
    x1: 0.34,
    y1: 1.56,
    x2: 0.64,
    y2: 1,
    feel: 'Overshoots the end and comes back to it.',
  },
]

/** How close the time of a point on the curve has to come to the time asked for, in the search for it. */
const TIME_PRECISION = 1e-9

/**
 * Evaluates one coordinate of a cubic Bezier whose end points are 0 and 1 and whose control points are `first` and
 * `second`, at the parameter `s` of the curve.
 *
 * @param first - The first control point's coordinate.
 * @param second - The second control point's coordinate.
 * @param s - The curve's parameter, from 0 to 1.
 * @returns The coordinate at `s`.
 */
function bezierCoordinate(first: number, second: number, s: number): number {
  const rest = 1 - s
  return 3 * rest * rest * s * first + 3 * rest * s * s * second + s * s * s
}

/**
 * Gives how far along a movement is after a share of its time, on an easing curve: the curve's value, which is
 * `y` where the curve's `x` is the time. The time of a point is found by bisection, since the curve's `x` never
 * decreases (its control points' `x` lie between 0 and 1).
 *
 * The pieces call it for the dot's place on its track and on the drawn curve, at each frame of a playback and at each
 * of the equally spaced moments of the trail.
 *
 * @param curve - The easing curve.
 * @param time - The share of the duration that has passed, from 0 to 1; a value outside is held to the nearest end.
 * @returns The share of the distance covered: 0 at the start, 1 at the end, and beyond 0 to 1 where the curve leaves it
 * (the Back curves).
 *
 * @example
 * ```ts
 * progressAt(curveNamed('linear'), 0.3) // => 0.3
 * progressAt(curveNamed('ease-in-out'), 0.5) // => 0.5
 * ```
 */
export function progressAt(
  curve: Pick<EasingCurve, 'x1' | 'y1' | 'x2' | 'y2'>,
  time: number,
): number {
  // The ends are the ends of every curve
  if (time <= 0) {
    return 0
  }
  // The end of the time is the end of every curve
  if (time >= 1) {
    return 1
  }
  let low = 0
  let high = 1
  let s = time
  // Bisection on the parameter: x(s) rises with s, so the half that holds the time is kept
  for (let step = 0; step < 60; step += 1) {
    s = (low + high) / 2
    const x = bezierCoordinate(curve.x1, curve.x2, s)
    // Close enough to the time asked for: the search is over
    if (Math.abs(x - time) < TIME_PRECISION) {
      break
    }
    // The point is before the time asked for: the search goes on in the later half
    if (x < time) {
      low = s
    } else {
      high = s
    }
  }
  return bezierCoordinate(curve.y1, curve.y2, s)
}

/**
 * Lists the shares of the distance a movement has covered at equally spaced moments of its time: the trail of dots
 * under a track. Dots close together mark where the movement is slow, dots far apart where it is fast.
 *
 * @param curve - The easing curve.
 * @param moments - How many moments, the first at the start and the last at the end; at least 2.
 * @returns One share of the distance for each moment.
 *
 * @example
 * ```ts
 * trailOf(curveNamed('linear'), 3) // => [0, 0.5, 1]
 * ```
 */
export function trailOf(
  curve: Pick<EasingCurve, 'x1' | 'y1' | 'x2' | 'y2'>,
  moments: number,
): number[] {
  return Array.from({ length: moments }, (_, index) =>
    progressAt(curve, index / (moments - 1)),
  )
}

/**
 * Writes the CSS of a curve, as a stylesheet would name it.
 *
 * @param curve - The easing curve.
 * @returns The keyword for a curve whose name is one of CSS's, else the `cubic-bezier()` of its numbers.
 *
 * @example
 * ```ts
 * cssOf(curveNamed('ease-out')) // => 'ease-out'
 * cssOf(curveNamed('easeOutExpo')) // => 'cubic-bezier(0.16, 1, 0.3, 1)'
 * ```
 */
export function cssOf(curve: EasingCurve): string {
  return curve.source === 'MDN'
    ? curve.name
    : `cubic-bezier(${curve.x1}, ${curve.y1}, ${curve.x2}, ${curve.y2})`
}

/**
 * Finds a curve of the exhibition by its name.
 *
 * @param name - A curve's name.
 * @returns The curve, or the first curve (`linear`) for a name that is none of the twelve.
 *
 * @example
 * ```ts
 * curveNamed('ease-in').x1 // => 0.42
 * ```
 */
export function curveNamed(name: string): EasingCurve {
  return EASING_CURVES.find((curve) => curve.name === name) ?? LINEAR_CURVE
}
