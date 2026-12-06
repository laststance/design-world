/**
 * The shape of every colour a person can see on a chromaticity diagram, and the three triangles of the common screen
 * gamuts on the same scale, as numbers and as SVG path data.
 *
 * Why it exists: the colour gamut specimen draws the outline of visible colours (the spectral locus) and the sRGB,
 * Display P3 and Rec. 2020 triangles. A hand-written outline of twenty-three points had corners where the page called
 * the shape rounded, so the outline is now computed here: the CIE 1931 table at 5 nm steps from 400 to 700 nm, joined
 * by a centripetal Catmull-Rom spline written as cubic Bezier segments, which has no corner at any joint. The static
 * specimen holds the output as literal path data, and a unit test proves that the literal is this module's output.
 *
 * Who calls it: the unit tests beside it, `specimens/color-gamut/triangles.test.ts` and
 * `tests/site/chroma-gamut-specimens.spec.ts` (which measures the drawn path in the browser).
 */

/** A point of the diagram, in the viewBox's units: x to the right, y down. */
export type DiagramPoint = readonly [number, number]

/** One row of the CIE table: the wavelength in nanometres and the chromaticity x and y of that spectral colour. */
type SpectralRow = readonly [number, number, number]

/** A cubic Bezier segment: where it starts, its two control points and where it ends. */
interface BezierSegment {
  readonly start: DiagramPoint
  readonly control1: DiagramPoint
  readonly control2: DiagramPoint
  readonly end: DiagramPoint
}

/**
 * The spectral locus: the chromaticities of single wavelengths from 400 to 700 nm at 5 nm steps, from the CIE 1931
 * 2-degree standard observer (x = X / (X + Y + Z), y = Y / (X + Y + Z), to five places). Below 400 nm the table's
 * points stand a hundredth of a diagram unit apart, so that its rounding noise is the shape of the curve there: the
 * outline starts at 400 nm, where the visible range is usually said to begin.
 */
export const SPECTRAL_LOCUS: readonly SpectralRow[] = [
  [400, 0.17334, 0.0048],
  [405, 0.17302, 0.00478],
  [410, 0.17258, 0.0048],
  [415, 0.17209, 0.00483],
  [420, 0.17141, 0.0051],
  [425, 0.1703, 0.00579],
  [430, 0.16888, 0.0069],
  [435, 0.1669, 0.00856],
  [440, 0.16441, 0.01086],
  [445, 0.1611, 0.01379],
  [450, 0.15664, 0.0177],
  [455, 0.15099, 0.02274],
  [460, 0.14396, 0.0297],
  [465, 0.1355, 0.03988],
  [470, 0.12412, 0.0578],
  [475, 0.10959, 0.08684],
  [480, 0.09129, 0.1327],
  [485, 0.06871, 0.20072],
  [490, 0.04539, 0.29498],
  [495, 0.02346, 0.4127],
  [500, 0.00817, 0.53842],
  [505, 0.00386, 0.65482],
  [510, 0.01387, 0.75019],
  [515, 0.03885, 0.81202],
  [520, 0.0743, 0.8338],
  [525, 0.11416, 0.82621],
  [530, 0.15472, 0.80586],
  [535, 0.19288, 0.78163],
  [540, 0.22962, 0.75433],
  [545, 0.26578, 0.72432],
  [550, 0.3016, 0.69231],
  [555, 0.33736, 0.65885],
  [560, 0.3731, 0.62445],
  [565, 0.40874, 0.58961],
  [570, 0.44406, 0.55471],
  [575, 0.47877, 0.5202],
  [580, 0.51249, 0.48659],
  [585, 0.54479, 0.45443],
  [590, 0.57515, 0.42423],
  [595, 0.60293, 0.3965],
  [600, 0.62704, 0.37249],
  [605, 0.64823, 0.35139],
  [610, 0.66576, 0.33401],
  [615, 0.68008, 0.31975],
  [620, 0.6915, 0.30834],
  [625, 0.70061, 0.2993],
  [630, 0.70792, 0.29203],
  [635, 0.71403, 0.28593],
  [640, 0.71903, 0.28093],
  [645, 0.72303, 0.27695],
  [650, 0.72599, 0.27401],
  [655, 0.72827, 0.27173],
  [660, 0.72997, 0.27003],
  [665, 0.73109, 0.26891],
  [670, 0.73199, 0.26801],
  [675, 0.73272, 0.26728],
  [680, 0.73342, 0.26658],
  [685, 0.73405, 0.26595],
  [690, 0.73439, 0.26561],
  [695, 0.73459, 0.26541],
  [700, 0.73469, 0.26531],
]

/** The chromaticities of the red, green and blue primaries of a gamut. */
interface Primaries {
  readonly red: readonly [number, number]
  readonly green: readonly [number, number]
  readonly blue: readonly [number, number]
}

/** The primaries of the three common gamuts: sRGB (Rec. 709), Display P3 and Rec. 2020, as their standards give them. */
export const PRIMARIES = {
  srgb: { red: [0.64, 0.33], green: [0.3, 0.6], blue: [0.15, 0.06] },
  displayP3: { red: [0.68, 0.32], green: [0.265, 0.69], blue: [0.15, 0.06] },
  rec2020: { red: [0.708, 0.292], green: [0.17, 0.797], blue: [0.131, 0.046] },
} as const satisfies Record<string, Primaries>

/** How many diagram units one unit of x or y takes: the one scale of the outline and the three triangles. */
const DIAGRAM_UNITS_PER_CHROMATICITY = 200

/** The diagram's height in its units: y is drawn upwards from this line. */
const DIAGRAM_HEIGHT = 180

/**
 * Places a chromaticity on the diagram: x to the right and y upwards, at {@link DIAGRAM_UNITS_PER_CHROMATICITY} units
 * to 1, with the origin at the bottom left of a diagram {@link DIAGRAM_HEIGHT} units high.
 *
 * @param x - The chromaticity x.
 * @param y - The chromaticity y.
 * @returns The point in the diagram's units, not rounded.
 *
 * @example
 * ```ts
 * toDiagramPoint(0.64, 0.33) // [128, 114]
 * ```
 */
export function toDiagramPoint(x: number, y: number): DiagramPoint {
  return [
    x * DIAGRAM_UNITS_PER_CHROMATICITY,
    DIAGRAM_HEIGHT - y * DIAGRAM_UNITS_PER_CHROMATICITY,
  ]
}

/**
 * Writes a number for an SVG attribute: rounded to a number of places, with no trailing zeros.
 *
 * @param value - The number.
 * @param places - How many decimal places to keep.
 * @returns For example `34`, `20.6`.
 */
function writeNumber(value: number, places: number): string {
  return String(Number(value.toFixed(places)))
}

/**
 * Writes the points of one triangle for an SVG `points` attribute.
 *
 * @param primaries - The red, green and blue primaries of the gamut.
 * @returns The three corners in the order red, green, blue, to a tenth of a unit.
 *
 * @example
 * ```ts
 * trianglePoints(PRIMARIES.srgb) // '128,114 60,60 30,168'
 * ```
 */
export function trianglePoints(primaries: Primaries): string {
  return [primaries.red, primaries.green, primaries.blue]
    .map(([x, y]) => toDiagramPoint(x, y))
    .map(
      ([pointX, pointY]) =>
        `${writeNumber(pointX, 1)},${writeNumber(pointY, 1)}`,
    )
    .join(' ')
}

/**
 * Lists the points of the spectral locus on the diagram.
 *
 * @returns One point for each row of {@link SPECTRAL_LOCUS}, from 400 nm to 700 nm.
 *
 * @example
 * ```ts
 * spectralLocusPoints().length // 61
 * ```
 */
export function spectralLocusPoints(): readonly DiagramPoint[] {
  return SPECTRAL_LOCUS.map(([, x, y]) => toDiagramPoint(x, y))
}

/**
 * Mirrors a point through another: the point as far beyond the second as the first is before it.
 *
 * @param point - The point to mirror.
 * @param centre - The point to mirror it through.
 * @returns The mirrored point.
 */
function mirrored(point: DiagramPoint, centre: DiagramPoint): DiagramPoint {
  return [2 * centre[0] - point[0], 2 * centre[1] - point[1]]
}

/**
 * Finds the distance between two points of the diagram.
 *
 * @param first - One point.
 * @param second - The other point.
 * @returns The distance, never 0: two points that coincide stand a billionth apart, so that no division by it fails.
 */
function separation(first: DiagramPoint, second: DiagramPoint): number {
  return Math.max(Math.hypot(first[0] - second[0], first[1] - second[1]), 1e-9)
}

/**
 * Joins points by a centripetal Catmull-Rom spline and writes it as cubic Bezier segments. The curve passes through
 * every point, and it leaves a joint in the direction it arrived (the control points on both sides of a joint lie on
 * one line through it), so no joint is a corner. The spacing of the spectral locus's points is very uneven (0.1 of a
 * unit at the violet end, 8 at the green), and a uniform spline overshoots there; the centripetal one, whose knots
 * follow the square root of the distance between points, does not. The first and last neighbours are the mirror images
 * of the second and the one before the last, so the ends are not pulled.
 *
 * @param points - The points to pass through, at least two.
 * @returns One segment between each two neighbouring points.
 *
 * @example
 * ```ts
 * catmullRomSegments([[0, 0], [10, 0], [20, 10]]).length // 2
 * ```
 */
export function catmullRomSegments(
  points: readonly DiagramPoint[],
): readonly BezierSegment[] {
  const last = points.length - 1
  return points.slice(0, last).map((start, index) => {
    const end = points[index + 1] ?? start
    const before = points[index - 1] ?? mirrored(end, start)
    const after = points[index + 2] ?? mirrored(start, end)
    // The square roots of the three distances: the knots' spacing of the centripetal spline
    const rootBefore = Math.sqrt(separation(before, start))
    const rootMiddle = Math.sqrt(separation(start, end))
    const rootAfter = Math.sqrt(separation(end, after))
    /**
     * Places the two control points of the segment along one axis, by the centripetal Catmull-Rom to Bezier formula.
     *
     * @param axis - 0 for x, 1 for y.
     * @returns The coordinate of the first control point and of the second.
     */
    const controlsOn = (axis: 0 | 1): [number, number] => [
      (rootBefore ** 2 * end[axis] -
        rootMiddle ** 2 * before[axis] +
        (2 * rootBefore ** 2 + 3 * rootBefore * rootMiddle + rootMiddle ** 2) *
          start[axis]) /
        (3 * rootBefore * (rootBefore + rootMiddle)),
      (rootAfter ** 2 * start[axis] -
        rootMiddle ** 2 * after[axis] +
        (2 * rootAfter ** 2 + 3 * rootAfter * rootMiddle + rootMiddle ** 2) *
          end[axis]) /
        (3 * rootAfter * (rootAfter + rootMiddle)),
    ]
    const [firstX, secondX] = controlsOn(0)
    const [firstY, secondY] = controlsOn(1)
    return {
      start,
      control1: [firstX, firstY],
      control2: [secondX, secondY],
      end,
    }
  })
}

/**
 * Writes Bezier segments as SVG path data: one move and one cubic curve for each segment, to a thousandth of a unit.
 *
 * @param segments - The segments, each starting where the one before ended.
 * @returns The `d` attribute of an open path.
 *
 * @example
 * ```ts
 * pathData(catmullRomSegments([[0, 0], [10, 0], [20, 10]])) // 'M0 0C1.67 0 ...'
 * ```
 */
export function pathData(segments: readonly BezierSegment[]): string {
  const [first] = segments
  // A path with no segment draws nothing
  if (first === undefined) {
    return ''
  }
  const write = (point: DiagramPoint): string =>
    `${writeNumber(point[0], 3)} ${writeNumber(point[1], 3)}`
  const curves = segments.map(
    (segment) =>
      `C${write(segment.control1)} ${write(segment.control2)} ${write(segment.end)}`,
  )
  return `M${write(first.start)}${curves.join('')}`
}

/**
 * Writes the outline of every visible colour: the spectral locus as one smooth open path through all 61 points of the
 * table. The straight edge between its two ends, the line of purples, is not part of it.
 *
 * @returns The `d` attribute of the locus path.
 *
 * @example
 * ```ts
 * spectralLocusPathData().startsWith('M34.82 179') // true
 * ```
 */
export function spectralLocusPathData(): string {
  return pathData(catmullRomSegments(spectralLocusPoints()))
}

/**
 * Evaluates a cubic Bezier segment at a parameter.
 *
 * @param segment - The segment.
 * @param parameter - From 0 (its start) to 1 (its end).
 * @returns The point of the curve.
 *
 * @example
 * ```ts
 * cubicPoint({ start: [0, 0], control1: [0, 0], control2: [10, 0], end: [10, 0] }, 0.5) // [5, 0]
 * ```
 */
export function cubicPoint(
  segment: BezierSegment,
  parameter: number,
): DiagramPoint {
  const rest = 1 - parameter
  const startWeight = rest ** 3
  const control1Weight = 3 * rest ** 2 * parameter
  const control2Weight = 3 * rest * parameter ** 2
  const endWeight = parameter ** 3
  const along = (axis: 0 | 1): number =>
    startWeight * segment.start[axis] +
    control1Weight * segment.control1[axis] +
    control2Weight * segment.control2[axis] +
    endWeight * segment.end[axis]
  return [along(0), along(1)]
}

/**
 * Measures the sharpest turn of a polyline: the largest angle between one step and the next. A smooth curve sampled
 * finely turns by a few degrees at most from one step to the next, a corner turns by tens of degrees.
 *
 * @param points - The points of the polyline, in order.
 * @returns The largest turn in degrees, 0 to 180; 0 for fewer than three points.
 *
 * @example
 * ```ts
 * maxTurnDegrees([[0, 0], [10, 0], [10, 10]]) // 90
 * ```
 */
export function maxTurnDegrees(points: readonly DiagramPoint[]): number {
  let sharpest = 0
  let previousPoint: DiagramPoint | undefined
  let previousStep: DiagramPoint | undefined
  // Walk the points, comparing each step with the one before it
  for (const point of points) {
    // The first point has no step that ends at it
    if (previousPoint !== undefined) {
      const step: DiagramPoint = [
        point[0] - previousPoint[0],
        point[1] - previousPoint[1],
      ]
      // The second step is the first that has a step before it to turn from
      if (previousStep !== undefined) {
        const lengths = Math.hypot(...previousStep) * Math.hypot(...step)
        // A step of no length has no direction, so it turns by nothing
        if (lengths > 0) {
          const cosine =
            (previousStep[0] * step[0] + previousStep[1] * step[1]) / lengths
          sharpest = Math.max(
            sharpest,
            (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI,
          )
        }
      }
      previousStep = step
    }
    previousPoint = point
  }
  return sharpest
}
