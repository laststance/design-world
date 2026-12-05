import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  gradientEnds,
  stripeLevels,
  stripeStops,
} from '../../lib/banding-levels.ts'
import { toHex } from '../../lib/colour-vision.ts'


/** The text of the specimen: the page and the style block that draws its panel. */
const SPECIMEN = readFileSync(
  new URL('./dark-panel.html', import.meta.url),
  'utf8',
)

/** The two ends of the smooth panel, read from the page's own declaration. */
const [TOP, BOTTOM] = gradientEnds(
  /background:\s*(linear-gradient\(to bottom, #[0-9a-f]{6}, #[0-9a-f]{6}\))/u.exec(
    SPECIMEN,
  )?.[1] ?? '',
)

// protects=the twelve stripes of the page against the gradient they simulate; fails_when=a stripe is edited by hand or an end of the ramp changes and the stripes do not; no_claim=how a browser paints the stripes (the spec reads that from pixels)
test('draws the twelve stripes with the colours the gradient has at the middle of each twelfth', () => {
  // Arrange
  const stops = stripeStops(stripeLevels(TOP, BOTTOM, 12))

  // Act
  const missing = stops.filter((stop) => !SPECIMEN.includes(stop))

  // Assert
  expect(stops).toHaveLength(12)
  expect(missing).toEqual([])
})

// protects=the mean level of the stripes against the smooth panel; fails_when=the stripes are cut so that the panel as a whole is lighter or darker than the smooth one; no_claim=the mean of the painted noise
test('keeps the mean of the twelve stripes within 0.5 of 255 of the smooth ramp in each channel', () => {
  // Arrange
  const stripes = stripeLevels(TOP, BOTTOM, 12)

  // Act
  const stripeMean = [0, 1, 2].map(
    (channel) =>
      stripes.reduce((sum, stripe) => sum + (stripe[channel] ?? 0), 0) / 12,
  )
  const rampMean = [0, 1, 2].map(
    (channel) => ((TOP[channel] ?? 0) + (BOTTOM[channel] ?? 0)) / 2,
  )

  // Assert
  expect(stripeMean).toEqual([31, 38.5, 90])
  expect(rampMean).toEqual([31, 38.5, 90])
})

// protects=the visibility of the steps; fails_when=the ramp is made so shallow that two stripes differ by under 3 of 255 in a channel; no_claim=that 3 of 255 is visible on every screen
test('steps from one stripe to the next by at least 4 of 255 in red and green and 10 in blue', () => {
  // Arrange
  const stripes = stripeLevels(TOP, BOTTOM, 12)

  // Act
  const leastStep = [0, 1, 2].map((channel) =>
    Math.min(
      ...stripes
        .slice(1)
        .map((stripe, at) =>
          Math.abs((stripe[channel] ?? 0) - (stripes[at]?.[channel] ?? 0)),
        ),
    ),
  )

  // Assert
  expect(leastStep).toEqual([4, 5, 10])
})

// protects=the arithmetic printed beside the panel; fails_when=an end of the ramp or the panel's height changes and the printed numbers do not; no_claim=that the browser draws the panel at 176 px (the spec reads that from the page)
test('prints the arithmetic of the ramp as it is: 120 levels over a panel 176 px tall, about 1.5 px each, and stripes of 14.7 px that step by 4.5, 4.9 and 10.0', () => {
  // Arrange
  const panelHeight = 176
  const blueLevels = (TOP[2] ?? 0) - (BOTTOM[2] ?? 0)

  // Act
  const pixelsForEachLevel = panelHeight / blueLevels
  const stripeHeight = panelHeight / 12
  const stepPerStripe = [0, 1, 2].map(
    (channel) => Math.abs((TOP[channel] ?? 0) - (BOTTOM[channel] ?? 0)) / 12,
  )

  // Assert
  expect(toHex(TOP)).toBe('#3a4496')
  expect(toHex(BOTTOM)).toBe('#04091e')
  expect(blueLevels).toBe(120)
  expect(pixelsForEachLevel.toFixed(1)).toBe('1.5')
  expect(stripeHeight.toFixed(1)).toBe('14.7')
  expect(stepPerStripe.map((step) => step.toFixed(1))).toEqual([
    '4.5',
    '4.9',
    '10.0',
  ])
  expect(SPECIMEN).toContain('blue channel: 150 down to 30')
  expect(SPECIMEN).toContain('= 120 levels')
  expect(SPECIMEN).toContain('panel 176 px tall')
  expect(SPECIMEN).toContain('176 px / 12 = 14.7 px for each stripe')
  expect(SPECIMEN).toContain('4.5 in red, 4.9 in green, 10.0 in blue')
  expect(SPECIMEN).toMatch(/\.sp \.hero \{[^}]*height: 176px;/u)
})
