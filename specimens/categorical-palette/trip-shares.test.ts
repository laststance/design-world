import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  feColorMatrixValues,
  leastHueGap,
  leastPairwiseDistance,
  lightnessRange,
  parseHex,
} from '../../lib/colour-vision.ts'

/** The text of the specimen: the page and the style block that colours its bars. */
const SPECIMEN = readFileSync(
  new URL('./trip-shares.html', import.meta.url),
  'utf8',
)

/**
 * Reads the six colours the style block gives the bars of the hues palette, in the order of the bars.
 *
 * @returns The six channels triples.
 */
function barColours(): ReturnType<typeof parseHex>[] {
  return [1, 2, 3, 4, 5, 6].map((position) => {
    const rule = new RegExp(
      `\\.sp \\.k${position} \\{\\s*background: (#[0-9a-f]{6});`,
    )
    const match = rule.exec(SPECIMEN)
    // A bar with no colour in the style block is a fault of the file
    if (match?.[1] === undefined) {
      throw new Error(`The style block gives .k${position} no colour.`)
    }
    return parseHex(match[1])
  })
}

/**
 * Reads the number the table of the page prints for one way of seeing.
 *
 * @param vision - The `data-vision` the cell carries.
 * @returns The number as printed.
 */
function printedDistance(vision: string): number {
  const cell = new RegExp(`data-vision="${vision}">([0-9.]+)</td>`).exec(
    SPECIMEN,
  )
  // A way of seeing with no printed number is a fault of the file
  if (cell?.[1] === undefined) {
    throw new Error(`The table prints no number for ${vision}.`)
  }
  return Number(cell[1])
}

// protects=the numbers the table prints against the colours the bars take; fails_when=a colour is changed and the table is not, or the reverse; no_claim=that the browser paints these colours (the spec reads that from pixels)
test('prints the least distance of the six bars under each way of seeing as the simulation computes it from their colours', () => {
  // Arrange
  const colours = barColours()

  // Act
  const computed = {
    normal: leastPairwiseDistance(colours, 'normal').distance,
    deuteranopia: leastPairwiseDistance(colours, 'deuteranopia').distance,
    protanopia: leastPairwiseDistance(colours, 'protanopia').distance,
  }

  // Assert
  expect(printedDistance('normal')).toBe(Number(computed.normal.toFixed(1)))
  expect(printedDistance('deuteranopia')).toBe(
    Number(computed.deuteranopia.toFixed(1)),
  )
  expect(printedDistance('protanopia')).toBe(
    Number(computed.protanopia.toFixed(1)),
  )
})

// protects=that the closest pair named on the page is the pair the simulation finds; fails_when=a colour moves and the names in the table go stale; no_claim=which bar a reader mistakes in practice
test('names the closest pair of each way of seeing as the simulation finds it: Walk and Ferry, Bus and Walk, Walk and Ferry', () => {
  // Arrange
  const colours = barColours()
  const names = ['Bike', 'Bus', 'Tram', 'Walk', 'Car', 'Ferry']

  // Act
  const pairs = (['normal', 'deuteranopia', 'protanopia'] as const).map(
    (vision) => {
      const { first, second } = leastPairwiseDistance(colours, vision)
      return `${names[first]} and ${names[second]}`
    },
  )

  // Assert
  expect(pairs).toEqual(['Walk and Ferry', 'Bus and Walk', 'Walk and Ferry'])
  expect(SPECIMEN).toContain('<td>Walk and Ferry</td>')
  expect(SPECIMEN).toContain('<td>Bus and Walk</td>')
})

// protects=the lightness range and the hue gap the note states; fails_when=the bars drift out of the level the note claims; no_claim=the lightness a screen's own settings change
test('keeps the six bars between lightness 0.72 and 0.78 and at least 48 degrees of hue apart, as the note says', () => {
  // Arrange
  const colours = barColours()

  // Act
  const { lowest, highest } = lightnessRange(colours)
  const hueGap = leastHueGap(colours)

  // Assert
  expect(lowest.toFixed(2)).toBe('0.72')
  expect(highest.toFixed(2)).toBe('0.78')
  expect(SPECIMEN).toMatch(/data-fig="lightness"\s*>0\.72 to 0\.78</u)
  expect(hueGap).toBeGreaterThanOrEqual(48)
  expect(SPECIMEN).toContain('at least 48 degrees apart')
})

// protects=the matrices of the two filters against the model's; fails_when=a matrix of the page differs from the one the table's numbers were computed with; no_claim=that a browser applies it in linear light (the spec reads that from pixels)
test('carries in its filters the same matrices the simulation computes the table with', () => {
  // Arrange
  const deuteranopia = feColorMatrixValues('deuteranopia')
  const protanopia = feColorMatrixValues('protanopia')

  // Act
  const pageDeuteranopia =
    /id="cvd-deuteranopia"[^>]*>\s*<feColorMatrix\s+type="matrix"\s+values="([^"]+)"/u.exec(
      SPECIMEN,
    )?.[1]
  const pageProtanopia =
    /id="cvd-protanopia"[^>]*>\s*<feColorMatrix\s+type="matrix"\s+values="([^"]+)"/u.exec(
      SPECIMEN,
    )?.[1]

  // Assert
  expect(pageDeuteranopia).toBe(deuteranopia)
  expect(pageProtanopia).toBe(protanopia)
})
