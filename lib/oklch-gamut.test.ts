import { expect, test } from 'vitest'

import {
  chromaThatHolds,
  clipToSrgb,
  deltaEOK,
  gamutMapToSrgb,
  isInSrgb,
  maxChromaInSrgb,
  oklchToSrgb,
  rgbCss,
  srgb8ToOklch,
  srgbToOklch,
  toRgb8,
} from './oklch-gamut.ts'

// The oracle of the mapping tests is color.js 0.5.2 (`toGamut({ space: 'srgb', method: 'css' })`), which implements the
// same CSS Color 4 algorithm; its output for each colour below was read once and written out here.

test('reads the sRGB primaries as the OKLCH numbers that CSS Color 4 and the Oklab article publish', () => {
  // Arrange
  const red: [number, number, number] = [1, 0, 0]
  const green: [number, number, number] = [0, 1, 0]
  const blue: [number, number, number] = [0, 0, 1]

  // Act
  const redOklch = srgbToOklch(red)
  const greenOklch = srgbToOklch(green)
  const blueOklch = srgbToOklch(blue)

  // Assert
  expect(redOklch.l).toBeCloseTo(0.62796, 4)
  expect(redOklch.c).toBeCloseTo(0.25768, 4)
  expect(redOklch.h).toBeCloseTo(29.234, 2)
  expect(greenOklch.l).toBeCloseTo(0.86644, 4)
  expect(greenOklch.c).toBeCloseTo(0.29483, 4)
  expect(greenOklch.h).toBeCloseTo(142.495, 2)
  expect(blueOklch.l).toBeCloseTo(0.45201, 4)
  expect(blueOklch.c).toBeCloseTo(0.31321, 4)
  expect(blueOklch.h).toBeCloseTo(264.052, 2)
})

test('keeps the sign of a channel outside sRGB when converting, as the CSS Color 4 example of Display P3 yellow shows', () => {
  // Arrange
  const displayP3Yellow = { l: 0.96476, c: 0.24503, h: 110.23 }

  // Act
  const [red, green, blue] = oklchToSrgb(displayP3Yellow)

  // Assert
  expect(red).toBeCloseTo(1, 3)
  expect(green).toBeCloseTo(1, 3)
  expect(blue).toBeCloseTo(-0.3463, 3)
})

test('reads a painted pixel of rgb(0 203 0), the colour the engines paint for oklch(0.7 0.3 150), as chroma 0.248 and hue 142.5', () => {
  // Arrange
  const painted: [number, number, number] = [0, 203, 0]

  // Act
  const color = srgb8ToOklch(painted)

  // Assert
  expect(color.l).toBeCloseTo(0.7296, 3)
  expect(color.c).toBeCloseTo(0.2483, 3)
  expect(color.h).toBeCloseTo(142.495, 2)
})

test('says oklch(0.7 0.15 150) fits in sRGB and oklch(0.7 0.3 150) does not', () => {
  // Arrange
  const inside = { l: 0.7, c: 0.15, h: 150 }
  const asked = { l: 0.7, c: 0.3, h: 150 }

  // Act
  const insideFits = isInSrgb(inside)
  const askedFits = isInSrgb(asked)

  // Assert
  expect(insideFits).toBe(true)
  expect(askedFits).toBe(false)
})

test('finds the largest chroma sRGB can show at hue 250 for lightness 0.3 to 0.9, the limits color.js gives', () => {
  // Arrange
  const lightnesses = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]

  // Act
  const limits = lightnesses.map((lightness) => maxChromaInSrgb(lightness, 250))

  // Assert
  expect(limits[0]).toBeCloseTo(0.0849, 4)
  expect(limits[1]).toBeCloseTo(0.1132, 4)
  expect(limits[2]).toBeCloseTo(0.1415, 4)
  expect(limits[3]).toBeCloseTo(0.1698, 4)
  expect(limits[4]).toBeCloseTo(0.1635, 4)
  expect(limits[5]).toBeCloseTo(0.1049, 4)
  expect(limits[6]).toBeCloseTo(0.0505, 4)
})

test('finds the largest chroma sRGB can show at lightness 0.7 for the four hues of the chroma ladder', () => {
  // Arrange
  const hues = [250, 150, 340, 55]

  // Act
  const limits = hues.map((hue) => maxChromaInSrgb(0.7, hue))

  // Assert
  expect(limits[0]).toBeCloseTo(0.1635, 4)
  expect(limits[1]).toBeCloseTo(0.1928, 4)
  expect(limits[2]).toBeCloseTo(0.2627, 4)
  expect(limits[3]).toBeCloseTo(0.1733, 4)
})

test('chooses 0.10 as the chroma that holds at lightness 0.4 to 0.8 and 0.05 at lightness 0.3 to 0.9, at hue 250', () => {
  // Arrange
  const narrowRow = [0.4, 0.5, 0.6, 0.7, 0.8]
  const wideRow = [0.3, 0.45, 0.6, 0.75, 0.9]

  // Act
  const narrow = chromaThatHolds(narrowRow, 250)
  const wide = chromaThatHolds(wideRow, 250)

  // Assert
  expect(narrow.chroma).toBe(0.1)
  expect(narrow.least).toBeCloseTo(0.1049, 4)
  expect(wide.chroma).toBe(0.05)
  expect(wide.least).toBeCloseTo(0.0505, 4)
})

test('clips oklch(0.7 0.3 150) to rgb(0 203 0), the colour Chromium, Firefox and WebKit paint', () => {
  // Arrange
  const asked = { l: 0.7, c: 0.3, h: 150 }

  // Act
  const clipped = toRgb8(clipToSrgb(asked))

  // Assert
  expect(clipped).toEqual([0, 203, 0])
})

test('maps oklch(0.7 0.3 150) to rgb(0 194 72) by the CSS Color 4 algorithm, a lower chroma at nearly the same lightness and hue', () => {
  // Arrange
  const asked = { l: 0.7, c: 0.3, h: 150 }

  // Act
  const mapped = gamutMapToSrgb(asked)
  const mappedOklch = srgb8ToOklch(toRgb8(mapped))

  // Assert
  expect(rgbCss(toRgb8(mapped))).toBe('rgb(0 194 72)')
  expect(mapped[1]).toBeCloseTo(0.7606, 4)
  expect(mapped[2]).toBeCloseTo(0.281, 4)
  expect(mappedOklch.l).toBeCloseTo(0.7093, 3)
  expect(mappedOklch.c).toBeCloseTo(0.2101, 3)
  expect(mappedOklch.h).toBeCloseTo(147.12, 1)
})

test('maps thirteen colours to the sRGB values that color.js gives for the same algorithm', () => {
  // Arrange
  const cases: readonly {
    readonly asked: { l: number; c: number; h: number }
    readonly expected: readonly [number, number, number]
  }[] = [
    { asked: { l: 0.7, c: 0.3, h: 150 }, expected: [0, 194, 72] },
    { asked: { l: 0.7, c: 0.37, h: 250 }, expected: [34, 162, 255] },
    { asked: { l: 0.7, c: 0.37, h: 150 }, expected: [0, 194, 72] },
    { asked: { l: 0.7, c: 0.37, h: 340 }, expected: [255, 24, 214] },
    { asked: { l: 0.7, c: 0.37, h: 55 }, expected: [246, 116, 0] },
    { asked: { l: 0.7, c: 0.2, h: 150 }, expected: [0, 191, 84] },
    { asked: { l: 0.9, c: 0.2, h: 250 }, expected: [186, 227, 255] },
    { asked: { l: 0.3, c: 0.2, h: 250 }, expected: [0, 44, 103] },
    { asked: { l: 0.5, c: 0.35, h: 30 }, expected: [195, 0, 0] },
    { asked: { l: 0.85, c: 0.3, h: 100 }, expected: [236, 206, 0] },
    { asked: { l: 0.6, c: 0.3, h: 300 }, expected: [160, 50, 255] },
    { asked: { l: 0.95, c: 0.15, h: 200 }, expected: [140, 255, 255] },
    { asked: { l: 0.15, c: 0.2, h: 120 }, expected: [9, 14, 0] },
  ]

  // Act
  const mapped = cases.map(({ asked }) => toRgb8(gamutMapToSrgb(asked)))

  // Assert
  expect(mapped).toEqual(cases.map(({ expected }) => expected))
})

test('leaves a colour that sRGB can show as it is: oklch(0.7 0.15 150) is rgb(76 184 106) mapped or not', () => {
  // Arrange
  const inside = { l: 0.7, c: 0.15, h: 150 }

  // Act
  const mapped = toRgb8(gamutMapToSrgb(inside))
  const converted = toRgb8(oklchToSrgb(inside))

  // Assert
  expect(mapped).toEqual([76, 184, 106])
  expect(converted).toEqual([76, 184, 106])
})

test('maps a lightness of 1 or more to white and of 0 or less to black whatever the chroma', () => {
  // Arrange
  const tooLight = { l: 1.2, c: 0.3, h: 150 }
  const tooDark = { l: -0.1, c: 0.3, h: 150 }

  // Act
  const light = toRgb8(gamutMapToSrgb(tooLight))
  const dark = toRgb8(gamutMapToSrgb(tooDark))

  // Assert
  expect(light).toEqual([255, 255, 255])
  expect(dark).toEqual([0, 0, 0])
})

test('measures one just noticeable difference as 0.02 of lightness in Oklab', () => {
  // Arrange
  const grey = { l: 0.7, c: 0, h: 0 }
  const lighterGrey = { l: 0.72, c: 0, h: 0 }

  // Act
  const difference = deltaEOK(grey, lighterGrey)

  // Assert
  expect(difference).toBeCloseTo(0.02, 10)
})

test('keeps every mapped colour inside sRGB and within one just noticeable difference of the asked lightness and hue, for 36 hues at 6 lightnesses', () => {
  // Arrange
  const lightnesses = [0.25, 0.4, 0.55, 0.7, 0.85, 0.95]
  const hues = Array.from({ length: 36 }, (_, step) => step * 10)
  let leastChannel = 1
  let greatestChannel = 0
  let greatestDistanceFromTheRay = 0

  // Act
  // Map the asked chroma 0.4 (beyond sRGB at every one of these) and keep the worst of each measure
  for (const lightness of lightnesses) {
    // Each hue of the circle at this lightness
    for (const hue of hues) {
      const mapped = gamutMapToSrgb({ l: lightness, c: 0.4, h: hue })
      const mappedOklch = srgbToOklch(mapped)
      leastChannel = Math.min(leastChannel, ...mapped)
      greatestChannel = Math.max(greatestChannel, ...mapped)
      // The distance from the mapped colour to the nearest colour of the asked lightness and hue (any chroma)
      let nearest = Infinity
      // Every chroma from grey to 0.4 in thousandths
      for (let chroma = 0; chroma <= 0.4; chroma += 0.001) {
        nearest = Math.min(
          nearest,
          deltaEOK(mappedOklch, { l: lightness, c: chroma, h: hue }),
        )
      }
      greatestDistanceFromTheRay = Math.max(greatestDistanceFromTheRay, nearest)
    }
  }

  // Assert
  expect(leastChannel).toBeGreaterThanOrEqual(0)
  expect(greatestChannel).toBeLessThanOrEqual(1)
  expect(greatestDistanceFromTheRay).toBeLessThan(0.02)
})
