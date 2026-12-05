import { expect, test } from 'vitest'

import {
  catmullRomSegments,
  cubicPoint,
  maxTurnDegrees,
  pathData,
  PRIMARIES,
  SPECTRAL_LOCUS,
  spectralLocusPathData,
  spectralLocusPoints,
  toDiagramPoint,
  trianglePoints,
} from './spectral-locus.ts'
import type { DiagramPoint } from './spectral-locus.ts'

/**
 * Samples a smooth open path densely, as the browser does when a test walks along it.
 *
 * @param pointsPerSegment - How many points to take on each Bezier segment.
 * @returns The sampled points, in order along the locus.
 */
function sampledLocus(pointsPerSegment: number): DiagramPoint[] {
  return catmullRomSegments(spectralLocusPoints()).flatMap((segment) =>
    Array.from({ length: pointsPerSegment }, (_, step) =>
      cubicPoint(segment, step / pointsPerSegment),
    ),
  )
}

test('holds the CIE 1931 spectral locus at 5 nm steps from 380 to 700 nm, 65 rows, with the known ends and the green apex', () => {
  // Arrange
  const rows = SPECTRAL_LOCUS

  // Act
  const first = rows[0]
  const apex = rows.find(([nanometres]) => nanometres === 520)
  const last = rows[rows.length - 1]

  // Assert
  expect(rows).toHaveLength(65)
  expect(first).toEqual([380, 0.17411, 0.00496])
  expect(apex).toEqual([520, 0.0743, 0.8338])
  expect(last).toEqual([700, 0.73469, 0.26531])
})

test('places a chromaticity on the diagram at 200 units to 1, with y drawn upwards from a line 180 units down', () => {
  // Arrange
  const srgbRed = PRIMARIES.srgb.red

  // Act
  const point = toDiagramPoint(srgbRed[0], srgbRed[1])

  // Assert
  expect(point[0]).toBeCloseTo(128, 10)
  expect(point[1]).toBeCloseTo(114, 10)
})

test('writes the sRGB, Display P3 and Rec. 2020 triangles on one scale, the points the diagram has drawn', () => {
  // Arrange
  const gamuts = [PRIMARIES.srgb, PRIMARIES.displayP3, PRIMARIES.rec2020]

  // Act
  const points = gamuts.map(trianglePoints)

  // Assert
  expect(points).toEqual([
    '128,114 60,60 30,168',
    '136,116 53,42 30,168',
    '141.6,121.6 34,20.6 26.2,170.8',
  ])
})

test('draws the locus as 64 Bezier segments through all 65 points of the table', () => {
  // Arrange
  const points = spectralLocusPoints()

  // Act
  const segments = catmullRomSegments(points)
  const path = spectralLocusPathData()

  // Assert
  expect(segments).toHaveLength(64)
  expect(segments[0]?.start).toEqual(points[0])
  expect(segments[63]?.end).toEqual(points[64])
  expect(path.startsWith('M34.822 179.008C')).toBe(true)
  expect(path.match(/C/gu)).toHaveLength(64)
  expect(path.includes('Z')).toBe(false)
})

test('joins the segments so that the curve leaves every joint in the direction it arrived, which makes no joint a corner', () => {
  // Arrange
  const segments = catmullRomSegments(spectralLocusPoints())
  let worstSine = 0
  let leastCosine = 1

  // Act
  // Compare the direction arriving at each joint with the direction leaving it
  for (let index = 1; index < segments.length; index++) {
    const before = segments[index - 1]
    const after = segments[index]
    // A joint needs a segment on each side
    if (before !== undefined && after !== undefined) {
      const arrivingX = before.end[0] - before.control2[0]
      const arrivingY = before.end[1] - before.control2[1]
      const leavingX = after.control1[0] - after.start[0]
      const leavingY = after.control1[1] - after.start[1]
      const lengths =
        Math.hypot(arrivingX, arrivingY) * Math.hypot(leavingX, leavingY)
      worstSine = Math.max(
        worstSine,
        Math.abs(arrivingX * leavingY - arrivingY * leavingX) / lengths,
      )
      leastCosine = Math.min(
        leastCosine,
        (arrivingX * leavingX + arrivingY * leavingY) / lengths,
      )
    }
  }

  // Assert
  expect(segments).toHaveLength(64)
  expect(worstSine).toBeLessThan(1e-6)
  expect(leastCosine).toBeGreaterThan(0.999999)
})

test('turns by under 5 degrees between two of 1,024 steps along the locus, where the earlier 23-point polyline turned by 73 degrees', () => {
  // Arrange
  const smooth = sampledLocus(16)
  const earlierPolyline: DiagramPoint[] = [
    [34.8, 179],
    [34.5, 179],
    [33.8, 178.6],
    [32.9, 177.8],
    [31.3, 176.5],
    [28.8, 174.1],
    [24.8, 168.4],
    [18.3, 153.5],
    [9.1, 121],
    [1.6, 72.3],
    [2.8, 30],
    [14.9, 13.2],
    [30.9, 18.8],
    [45.9, 29.1],
    [60.3, 41.5],
    [74.6, 55.1],
    [88.8, 69.1],
    [102.5, 82.7],
    [115, 95.2],
    [125.4, 105.5],
    [133.2, 113.2],
    [138.3, 118.3],
    [146.9, 126.9],
  ]

  // Act
  const smoothTurn = maxTurnDegrees(smooth)
  const earlierTurn = maxTurnDegrees(earlierPolyline)

  // Assert
  expect(smooth).toHaveLength(1024)
  expect(smoothTurn).toBeLessThan(5)
  expect(earlierTurn).toBeGreaterThan(70)
})

test('keeps the smooth locus within 0.1 of a diagram unit of the CIE table at wavelengths between its rows', () => {
  // Arrange
  // The CIE 1931 chromaticities at wavelengths that are no row of the 5 nm table
  const betweenRows: readonly (readonly [number, number, number])[] = [
    [488, 0.0547, 0.2541],
    [502, 0.0049, 0.5871],
    [512, 0.0222, 0.7796],
    [523, 0.0979, 0.8316],
    [552, 0.3159, 0.6791],
    [612, 0.6719, 0.3279],
  ]
  const dense = sampledLocus(200)

  // Act
  const distances = betweenRows.map(([, x, y]) => {
    const [targetX, targetY] = toDiagramPoint(x, y)
    return Math.min(
      ...dense.map((point) =>
        Math.hypot(point[0] - targetX, point[1] - targetY),
      ),
    )
  })

  // Assert
  expect(Math.max(...distances)).toBeLessThan(0.1)
})

test('measures a right angle as 90 degrees, a straight line as 0 and a turn back as 180', () => {
  // Arrange
  const rightAngle: DiagramPoint[] = [
    [0, 0],
    [10, 0],
    [10, 10],
  ]
  const straight: DiagramPoint[] = [
    [0, 0],
    [10, 0],
    [20, 0],
  ]
  const turnBack: DiagramPoint[] = [
    [0, 0],
    [10, 0],
    [0, 0],
  ]

  // Act
  const turns = [rightAngle, straight, turnBack].map(maxTurnDegrees)

  // Assert
  expect(turns[0]).toBeCloseTo(90, 8)
  expect(turns[1]).toBeCloseTo(0, 8)
  expect(turns[2]).toBeCloseTo(180, 8)
})

test('writes path data with a move and one cubic curve for each segment, and nothing for no segment', () => {
  // Arrange
  const segments = catmullRomSegments([
    [0, 0],
    [10, 0],
    [20, 10],
  ])

  // Act
  const path = pathData(segments)
  const empty = pathData([])

  // Assert
  expect(path).toBe(
    'M0 0C3.333 0 6.909 -1.28 10 0C13.676 1.523 16.667 6.667 20 10',
  )
  expect(empty).toBe('')
})
