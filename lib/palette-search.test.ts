import { expect, test } from 'vitest'

import {
  leastHueGap,
  lightnessRange,
  parseHex,
  toHex,
} from './colour-vision.ts'
import { scorePalette, searchPalette } from './palette-search.ts'
import type { PaletteConstraints } from './palette-search.ts'

/**
 * What the trip-shares bars have to be: drawn on the track's #232323 with the contrast of a mark that is no text,
 * a colour and not a grey, hues at least 48 degrees apart, and level in lightness (0.72 to 0.78).
 */
const TRIP_SHARES: PaletteConstraints = {
  count: 6,
  background: [35, 35, 35],
  minimumContrast: 3,
  minimumChroma: 0.08,
  maximumChroma: 0.15,
  minimumHueGap: 48,
  lowestLightness: 0.72,
  highestLightness: 0.78,
}

// protects=that the palette the specimen paints is the one the search finds; fails_when=the search no longer reaches what the page claims; no_claim=that the search finds the global best (it is a climb)
test('finds six level, well-spaced colours that stay at least 7 apart under normal vision, deuteranopia and protanopia', () => {
  // Arrange
  const options = { ...TRIP_SHARES, seed: 16, restarts: 4, steps: 4000 }

  // Act
  const found = searchPalette(options)

  // Assert
  expect(found.palette).toHaveLength(6)
  expect(found.distances.normal).toBeGreaterThan(7)
  expect(found.distances.deuteranopia).toBeGreaterThan(7)
  expect(found.distances.protanopia).toBeGreaterThan(7)
  const { lowest, highest } = lightnessRange(found.palette)
  expect(lowest).toBeGreaterThanOrEqual(0.72 - 0.002)
  expect(highest).toBeLessThanOrEqual(0.78 + 0.002)
  expect(leastHueGap(found.palette)).toBeGreaterThanOrEqual(48)
})

// protects=that a search can be run again with the same result; fails_when=a draw depends on the machine or the clock; no_claim=that two seeds give different palettes
test('gives the same palette for the same seed, so that a reader can run the search again', () => {
  // Arrange
  const options = { ...TRIP_SHARES, seed: 3, restarts: 2, steps: 1500 }

  // Act
  const first = searchPalette(options).palette.map(toHex)
  const second = searchPalette(options).palette.map(toHex)

  // Assert
  expect(second).toEqual(first)
})

// protects=the colours the page paints against the search's own score; fails_when=a colour of the page is swapped by eye for a worse one; no_claim=that these six are the only good six
test('scores the six colours of the trip-shares bars as well as a fresh search does, within 0.2', () => {
  // Arrange
  const painted = [
    '#e88764',
    '#55c6f4',
    '#deb127',
    '#9199ff',
    '#7ccba3',
    '#c492bb',
  ].map(parseHex)
  const fresh = searchPalette({
    ...TRIP_SHARES,
    seed: 16,
    restarts: 12,
    steps: 10000,
  })

  // Act
  const scored = scorePalette(painted, TRIP_SHARES)

  // Assert
  expect(scored).not.toBeNull()
  expect(scored?.score).toBeGreaterThan(fresh.score - 0.2)
})

// protects=that a palette with one colour too dark for its background is refused; fails_when=the contrast constraint is ignored; no_claim=APCA
test('refuses a palette that holds a colour with under 3 to 1 against the track', () => {
  // Arrange
  const withDarkColour = [
    '#e88764',
    '#55c6f4',
    '#deb127',
    '#9199ff',
    '#7ccba3',
    '#2b3a67',
  ].map(parseHex)

  // Act
  const scored = scorePalette(withDarkColour, TRIP_SHARES)

  // Assert
  expect(scored).toBeNull()
})

// protects=that two hues too close round the wheel are refused; fails_when=the hue gap constraint is dropped; no_claim=hue names
test('refuses a palette whose two hues stand 12 degrees apart', () => {
  // Arrange
  const crowded = [
    '#e88764',
    '#e8876a',
    '#55c6f4',
    '#9199ff',
    '#7ccba3',
    '#c492bb',
  ].map(parseHex)

  // Act
  const scored = scorePalette(crowded, TRIP_SHARES)

  // Assert
  expect(scored).toBeNull()
})

// protects=the stop on constraints that leave no palette; fails_when=the search loops or returns a palette that breaks them; no_claim=the message wording
test('stops with an error when the constraints leave no palette, such as a chroma no screen draws at that lightness', () => {
  // Arrange
  const impossible = {
    ...TRIP_SHARES,
    minimumChroma: 0.35,
    maximumChroma: 0.4,
    seed: 1,
    restarts: 1,
    steps: 10,
  }

  // Act
  const search = (): unknown => searchPalette(impossible)

  // Assert
  expect(search).toThrow('The constraints leave no palette to start from.')
})
