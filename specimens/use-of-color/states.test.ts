// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** The specimen's file: markup and a style block, as the page puts it on the screen. */
const SPECIMEN = readFileSync('specimens/use-of-color/states.html', 'utf8')

/**
 * Parses the specimen's markup into a document of its own.
 *
 * @returns The parsed document, and the style sheet's text, which the tests read the dots' colours from.
 */
function loadSpecimen(): { doc: Document; style: string } {
  const doc = new DOMParser().parseFromString(SPECIMEN, 'text/html')
  return { doc, style: doc.querySelector('style')?.textContent ?? '' }
}

/**
 * Reads what the style sheet gives a class as its background.
 *
 * @param style - The style sheet's text.
 * @param className - The class (`g`, `r`, `a`, `b`).
 * @returns The colour written after `background:`, such as `#3cbf75`.
 */
function backgroundOf(style: string, className: string): string {
  const rule = new RegExp(
    `\\.sp \\.${className} \\{\\s*background: ([^;]+);`,
    'u',
  )
  return rule.exec(style)?.[1] ?? ''
}

/**
 * Reads the 8-bit channels of a colour written as six hex digits.
 *
 * @param hex - The colour, such as `#3cbf75`.
 * @returns The red, green and blue, 0 to 255.
 */
function channelsOf(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/**
 * Gives the grey that `filter: grayscale(1)` paints for a colour: the luma weights of the filter's matrix, on the
 * sRGB channels as every engine applies the filter (the specimen's dots read 165, 151 and 193 that way, #982).
 *
 * @param hex - The colour.
 * @returns The grey's level, 0 to 255.
 */
function greyOf(hex: string): number {
  const [red, green, blue] = channelsOf(hex)
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/**
 * Gives a colour's hue, in degrees.
 *
 * @param hex - The colour.
 * @returns The hue of its HSL form, 0 to 360.
 */
function hueOf(hex: string): number {
  const [red, green, blue] = channelsOf(hex)
  const most = Math.max(red, green, blue)
  const span = most - Math.min(red, green, blue)
  // The channel that is strongest says which sixth of the wheel the hue stands in
  const sixths =
    most === red
      ? (green - blue) / span
      : most === green
        ? (blue - red) / span + 2
        : (red - green) / span + 4
  return (((sixths * 60) % 360) + 360) % 360
}

/**
 * Gives the distance between two hues round the wheel.
 *
 * @param first - One hue, in degrees.
 * @param second - The other, in degrees.
 * @returns The shorter way between them, 0 to 180.
 */
function hueDistance(first: number, second: number): number {
  const apart = Math.abs(first - second) % 360
  return Math.min(apart, 360 - apart)
}

/**
 * Reads the colour of the line that a legend item of the Colour and icon card names.
 *
 * @param doc - The parsed specimen.
 * @param name - The words of the item (`Billed, solid`).
 * @returns The stroke of the item's sample line.
 */
function legendStroke(doc: Document, name: string): string {
  const item = [...doc.querySelectorAll('ul.leg li')].find(
    (entry) => entry.textContent.trim() === name,
  )
  return item?.querySelector('path')?.getAttribute('stroke') ?? ''
}

/**
 * Reads the colour that the style sheet gives a chip of the Colour and icon card.
 *
 * @param style - The style sheet's text.
 * @param kind - The chip's class (`g`, `r`, `a`).
 * @returns The chip's colour.
 */
function chipColourOf(style: string, kind: string): string {
  const rule = new RegExp(`\\.sp \\.chip\\.${kind} \\{\\s*color: ([^;]+);`, 'u')
  return rule.exec(style)?.[1] ?? ''
}

test('the three dots of the Colour only card are one grey under the greyscale filter, so that ticking greyscale leaves nothing to tell them apart, as the card says', () => {
  // Arrange
  const { style } = loadSpecimen()

  // Act
  const greys = ['g', 'r', 'a'].map((dot) => greyOf(backgroundOf(style, dot)))

  // Assert
  expect(Math.max(...greys) - Math.min(...greys)).toBeLessThanOrEqual(2)
})

test('the two lines of the Colour only chart and their swatches are one grey with the dots, so that every part the card names differs by hue alone', () => {
  // Arrange
  const { doc, style } = loadSpecimen()
  const chart = doc.querySelector('svg.chart')

  // Act
  const strokes = [...(chart?.querySelectorAll('path') ?? [])].map(
    (line) => line.getAttribute('stroke') ?? '',
  )
  const swatches = [...doc.querySelectorAll('.leg .sw')].map((swatch) =>
    backgroundOf(style, swatch.classList[1] ?? ''),
  )
  const greys = [...strokes, ...swatches, backgroundOf(style, 'g')].map(greyOf)

  // Assert
  expect(strokes).toEqual(swatches)
  expect(Math.max(...greys) - Math.min(...greys)).toBeLessThanOrEqual(2)
})

test("on the Colour and icon card one colour has one meaning: the line named Paid takes the Paid chip's green, and the line named Billed a hue that no chip has", () => {
  // Arrange
  const { doc, style } = loadSpecimen()
  const chips = ['g', 'r', 'a'].map((kind) => hueOf(chipColourOf(style, kind)))

  // Act
  const paid = hueOf(legendStroke(doc, 'Paid, dashed'))
  const billed = hueOf(legendStroke(doc, 'Billed, solid'))

  // Assert
  expect(hueDistance(paid, chips[0] ?? 0)).toBeLessThan(20)
  expect(
    Math.min(...chips.map((chip) => hueDistance(billed, chip))),
  ).toBeGreaterThan(60)
})
