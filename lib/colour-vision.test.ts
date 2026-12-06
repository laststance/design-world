import { expect, test } from 'vitest'

import {
  contrastRatio,
  feColorMatrixValues,
  leastHueGap,
  leastPairwiseDistance,
  lightnessRange,
  oklabDistance,
  oklchToSrgb,
  parseHex,
  simulateVision,
  toHex,
  toOklab,
} from './colour-vision.ts'

/** The six bars of the trip-shares specimen before the review of #187, which the review measured. */
const EARLIER_BARS = [
  '#f7857d',
  '#e4b750',
  '#62c37a',
  '#26b7d3',
  '#5283e0',
  '#c76ac0',
].map(parseHex)

// protects=the reading of a hex value; fails_when=a channel is read from the wrong digits; no_claim=a colour name or a CSS function is read
test('reads #f7857d as red 247, green 133 and blue 125 and writes it back as the same hex', () => {
  // Arrange
  const hex = '#f7857d'

  // Act
  const channels = parseHex(hex)

  // Assert
  expect(channels).toEqual([247, 133, 125])
  expect(toHex(channels)).toBe('#f7857d')
})

// protects=the refusal of text that is no colour; fails_when=a short hex or a name is read as a colour; no_claim=every CSS colour syntax
test('refuses a colour that is not six hex digits after a #', () => {
  // Arrange
  const notAColour = '#f78'

  // Act
  const read = (): unknown => parseHex(notAColour)

  // Assert
  expect(read).toThrow('"#f78" is not a colour written #rrggbb.')
})

// protects=the OKLab conversion against the lightness the design review measured on the earlier bars; fails_when=the conversion drifts from OKLab's own matrices; no_claim=colours outside sRGB
test('gives the six earlier bars the lightness the review measured: 0.741, 0.801, 0.740, 0.720, 0.620 and 0.660', () => {
  // Arrange
  const bars = EARLIER_BARS

  // Act
  const lightness = bars.map((bar) => Number(toOklab(bar).L.toFixed(3)))

  // Assert
  expect(lightness).toEqual([0.741, 0.801, 0.74, 0.72, 0.62, 0.66])
})

// protects=white as lightness 1 with no colour; fails_when=a matrix is mistyped so that white leans to a hue; no_claim=the grey ramp in between
test('puts white at lightness 1 with no green-red and no blue-yellow in it', () => {
  // Arrange
  const white = [255, 255, 255] as const

  // Act
  const { L, a, b } = toOklab(white)

  // Assert
  expect(L).toBeCloseTo(1, 5)
  expect(a).toBeCloseTo(0, 5)
  expect(b).toBeCloseTo(0, 5)
})

// protects=the full-severity deuteranopia matrix applied in linear light; fails_when=the matrix is applied to gamma-encoded values or its rows are swapped; no_claim=how a real reader sees (a model)
test('shows pure red to a reader with deuteranopia as a dull yellow-brown, about rgb(163, 144, 0)', () => {
  // Arrange
  const red = [255, 0, 0] as const

  // Act
  const seen = simulateVision(red, 'deuteranopia').map(Math.round)

  // Assert
  expect(seen).toEqual([163, 144, 0])
})

// protects=the full-severity protanopia matrix; fails_when=protanopia is given deuteranopia's rows; no_claim=how a real reader sees (a model)
test('shows pure red to a reader with protanopia as a darker olive, about rgb(109, 95, 0)', () => {
  // Arrange
  const red = [255, 0, 0] as const

  // Act
  const seen = simulateVision(red, 'protanopia').map(Math.round)

  // Assert
  expect(seen).toEqual([109, 95, 0])
})

// protects=that a grey stays a grey for a reader who loses a cone; fails_when=a matrix row no longer adds up to 1 so that greys turn tinted; no_claim=the lightness a real reader assigns to a grey
test('leaves a mid grey as a mid grey under deuteranopia, protanopia and normal vision', () => {
  // Arrange
  const grey = [128, 128, 128] as const

  // Act
  const seen = (['normal', 'deuteranopia', 'protanopia'] as const).map(
    (vision) => simulateVision(grey, vision).map(Math.round),
  )

  // Assert
  expect(seen).toEqual([
    [128, 128, 128],
    [128, 128, 128],
    [128, 128, 128],
  ])
})

// protects=the feColorMatrix text the specimen's filters carry; fails_when=a matrix is written in the wrong order or without the alpha row; no_claim=that a browser applies it as the model says (the spec reads that from pixels)
test('writes deuteranopia as the twenty numbers of a colour matrix that leaves alpha alone', () => {
  // Arrange
  const vision = 'deuteranopia'

  // Act
  const values = feColorMatrixValues(vision)

  // Assert
  expect(values).toBe(
    '0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.01182 0.04294 0.968881 0 0 0 0 0 1 0',
  )
  expect(feColorMatrixValues('normal')).toBe(
    '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0',
  )
})

// protects=the distance the review reported for Bike and Tram under deuteranopia (1.3); fails_when=the simulation or the distance scale changes so that the earlier finding cannot be reproduced; no_claim=that 2 is a hard limit of what a reader sees
test('finds Bike and Tram of the earlier palette 1.33 apart under deuteranopia, the pair the review named', () => {
  // Arrange
  const [bike, , tram] = EARLIER_BARS

  // Act
  const distance = oklabDistance(
    simulateVision(bike ?? [0, 0, 0], 'deuteranopia'),
    simulateVision(tram ?? [0, 0, 0], 'deuteranopia'),
  )

  // Assert
  expect(Number(distance.toFixed(2))).toBe(1.33)
})

// protects=the closest pair of a palette under each way of seeing; fails_when=a pair is skipped or the wrong index is named; no_claim=the best palette
test('names the closest pair of the earlier palette: Tram and Walk in normal vision, Bike and Tram in deuteranopia, Bus and Tram in protanopia', () => {
  // Arrange
  const palette = EARLIER_BARS

  // Act
  const normal = leastPairwiseDistance(palette, 'normal')
  const deuteranopia = leastPairwiseDistance(palette, 'deuteranopia')
  const protanopia = leastPairwiseDistance(palette, 'protanopia')

  // Assert
  expect([
    Number(normal.distance.toFixed(2)),
    normal.first,
    normal.second,
  ]).toEqual([14.19, 2, 3])
  expect([
    Number(deuteranopia.distance.toFixed(2)),
    deuteranopia.first,
    deuteranopia.second,
  ]).toEqual([1.33, 0, 2])
  expect([
    Number(protanopia.distance.toFixed(2)),
    protanopia.first,
    protanopia.second,
  ]).toEqual([4.85, 1, 2])
})

// protects=the refusal to measure a pair in a palette of one; fails_when=a lone colour gives a distance of Infinity; no_claim=an empty palette's message
test('refuses to find the closest pair of a palette of one colour', () => {
  // Arrange
  const palette = [parseHex('#f7857d')]

  // Act
  const measure = (): unknown => leastPairwiseDistance(palette, 'normal')

  // Assert
  expect(measure).toThrow('A palette needs two colours to have a closest pair.')
})

// protects=the lightness range a page states; fails_when=the range is taken from a different lightness than OKLab's; no_claim=perceived brightness of a pure hue
test('finds the earlier palette running from lightness 0.620 to 0.801', () => {
  // Arrange
  const palette = EARLIER_BARS

  // Act
  const { lowest, highest } = lightnessRange(palette)

  // Assert
  expect([Number(lowest.toFixed(3)), Number(highest.toFixed(3))]).toEqual([
    0.62, 0.801,
  ])
})

// protects=the WCAG ratio the search keeps against the track; fails_when=the luminance weights or the gamma step are wrong; no_claim=APCA
test('gives black on white 21 to 1 and a colour against itself 1 to 1', () => {
  // Arrange
  const black = [0, 0, 0] as const
  const white = [255, 255, 255] as const

  // Act
  const blackOnWhite = contrastRatio(black, white)
  const alone = contrastRatio(white, white)

  // Assert
  expect(blackOnWhite).toBeCloseTo(21, 5)
  expect(alone).toBe(1)
})

// protects=the way back from OKLCH to a hex value; fails_when=the inverse matrices drift from the forward ones; no_claim=colours outside sRGB
test('draws the OKLCH colour of #55c6f4 as #55c6f4 again', () => {
  // Arrange
  const { L, a, b } = toOklab(parseHex('#55c6f4'))
  const chroma = Math.hypot(a, b)
  const hue = (Math.atan2(b, a) * 180) / Math.PI

  // Act
  const drawn = oklchToSrgb(L, chroma, hue)

  // Assert
  expect(drawn === null ? null : toHex(drawn)).toBe('#55c6f4')
})

// protects=that a colour the screen cannot draw is refused; fails_when=an out-of-gamut colour is clipped silently into a hex value; no_claim=gamut mapping
test('refuses an OKLCH colour with chroma 0.4 at lightness 0.7, which no sRGB screen can draw', () => {
  // Arrange
  const lightness = 0.7

  // Act
  const drawn = oklchToSrgb(lightness, 0.4, 150)

  // Assert
  expect(drawn).toBeNull()
})

// protects=the measure of "distinct hues"; fails_when=the wrap round the end of the circle is not counted; no_claim=hue naming
test('finds a gap of 120 degrees between three hues spread evenly round the wheel and a smaller one when two crowd together', () => {
  // Arrange
  const even = [
    oklchToSrgb(0.7, 0.1, 0),
    oklchToSrgb(0.7, 0.1, 120),
    oklchToSrgb(0.7, 0.1, 240),
  ]
  const crowded = [
    oklchToSrgb(0.7, 0.1, 350),
    oklchToSrgb(0.7, 0.1, 20),
    oklchToSrgb(0.7, 0.1, 200),
  ]

  // Act
  const evenGap = leastHueGap(even.filter((colour) => colour !== null))
  const crowdedGap = leastHueGap(crowded.filter((colour) => colour !== null))

  // Assert
  expect(Math.round(evenGap)).toBe(120)
  expect(Math.round(crowdedGap)).toBe(30)
})
