// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  clipToSrgb,
  gamutMapToSrgb,
  rgbCss,
  srgb8ToOklch,
  toRgb8,
} from '../../lib/oklch-gamut.ts'
import {
  PRIMARIES,
  spectralLocusPathData,
  spectralLocusPoints,
  trianglePoints,
} from '../../lib/spectral-locus.ts'

/** The specimen's file: markup and a style block, as the page puts it on the screen. */
const SPECIMEN = readFileSync('specimens/color-gamut/triangles.html', 'utf8')

/** The colour the chips ask for: more chroma than any display can show at this lightness and hue. */
const ASKED = { l: 0.7, c: 0.3, h: 150 }

/**
 * Parses the specimen's markup into a document of its own.
 *
 * @returns The parsed document, and the style sheet's text.
 */
function loadSpecimen(): { doc: Document; style: string } {
  const doc = new DOMParser().parseFromString(SPECIMEN, 'text/html')
  return { doc, style: doc.querySelector('style')?.textContent ?? '' }
}

/**
 * Reads the text of the element that holds one printed number or value.
 *
 * @param doc - The specimen's document.
 * @param attribute - The data attribute that marks the element.
 * @returns The element's text, empty when the page has no such element.
 */
function printed(doc: Document, attribute: string): string {
  return doc.querySelector(`[${attribute}]`)?.textContent ?? ''
}

test('draws the outline of visible colours as the smooth path of the 61 points of the CIE table, not a polyline', () => {
  // Arrange
  const { doc } = loadSpecimen()

  // Act
  const drawn = doc.querySelector('path.locus')?.getAttribute('d')
  const computed = spectralLocusPathData()

  // Assert
  expect(drawn).toBe(computed)
  expect(drawn?.match(/C/gu)).toHaveLength(60)
  expect(doc.querySelector('polygon.locus')).toBeNull()
})

test('draws the line of purples from the red end of the outline to the violet end', () => {
  // Arrange
  const { doc } = loadSpecimen()
  const points = spectralLocusPoints()
  const violet = points[0] ?? [0, 0]
  const red = points[points.length - 1] ?? [0, 0]

  // Act
  const line = doc.querySelector('line.purples')
  const drawn = ['x1', 'y1', 'x2', 'y2'].map((name) =>
    Number(line?.getAttribute(name)),
  )

  // Assert
  expect(drawn[0]).toBeCloseTo(red[0], 2)
  expect(drawn[1]).toBeCloseTo(red[1], 2)
  expect(drawn[2]).toBeCloseTo(violet[0], 2)
  expect(drawn[3]).toBeCloseTo(violet[1], 2)
})

test('draws the sRGB, Display P3 and Rec. 2020 triangles on the same scale as the outline, from the primaries of the standards', () => {
  // Arrange
  const { doc } = loadSpecimen()

  // Act
  const drawn = ['t-srgb', 't-p3', 't-rec'].map((name) =>
    doc.querySelector(`polygon.${name}`)?.getAttribute('points'),
  )
  const computed = [PRIMARIES.srgb, PRIMARIES.displayP3, PRIMARIES.rec2020].map(
    trianglePoints,
  )

  // Assert
  expect(drawn).toEqual(computed)
  expect(drawn).toEqual([
    '128,114 60,60 30,168',
    '136,116 53,42 30,168',
    '141.6,121.6 34,20.6 26.2,170.8',
  ])
})

test('gives the mapped chip the colour that the CSS Color 4 method computes for oklch(0.7 0.3 150), and the page prints it, its chroma and its hue', () => {
  // Arrange
  const { doc, style } = loadSpecimen()

  // Act
  const mappedRgb = toRgb8(gamutMapToSrgb(ASKED))
  const mappedOklch = srgb8ToOklch(mappedRgb)
  const computedCss = rgbCss(mappedRgb)
  const computedChroma = mappedOklch.c.toFixed(2)
  const computedHue = mappedOklch.h.toFixed(1)
  const chipRule = /\.sp \.chip\.mapped \{\s*background: ([^;]+);/u.exec(style)

  // Assert
  expect(chipRule?.[1]).toBe(computedCss)
  expect(printed(doc, 'data-mapped-rgb')).toBe(computedCss)
  expect(printed(doc, 'data-mapped-chroma')).toBe(computedChroma)
  expect(printed(doc, 'data-mapped-hue')).toBe(computedHue)
  expect(computedCss).toBe('rgb(0 194 72)')
  expect(computedChroma).toBe('0.21')
  expect(computedHue).toBe('147.1')
})

test('prints for the chip that the engines paint the colour that clipping each channel gives oklch(0.7 0.3 150), its chroma, its hue and how far that hue lies from the one asked', () => {
  // Arrange
  const { doc } = loadSpecimen()

  // Act
  const clippedRgb = toRgb8(clipToSrgb(ASKED))
  const clippedOklch = srgb8ToOklch(clippedRgb)
  const mappedOklch = srgb8ToOklch(toRgb8(gamutMapToSrgb(ASKED)))
  const computedCss = rgbCss(clippedRgb)
  const computedChroma = clippedOklch.c.toFixed(2)
  const computedHue = clippedOklch.h.toFixed(1)
  const clippedShift = (ASKED.h - clippedOklch.h).toFixed(1)
  const mappedShift = (ASKED.h - mappedOklch.h).toFixed(1)

  // Assert
  expect(printed(doc, 'data-asked-paints')).toBe(computedCss)
  expect(printed(doc, 'data-asked-chroma')).toBe(computedChroma)
  expect(printed(doc, 'data-asked-hue')).toBe(computedHue)
  expect(printed(doc, 'data-asked-hue-shift')).toBe(clippedShift)
  expect(printed(doc, 'data-mapped-hue-shift')).toBe(mappedShift)
  expect(computedCss).toBe('rgb(0 203 0)')
  expect(clippedShift).toBe('7.5')
  expect(mappedShift).toBe('2.9')
})

test('shows in the listing the same two rules the plain and wide chips are painted by', () => {
  // Arrange
  const { doc, style } = loadSpecimen()

  // Act
  const listing = (doc.querySelector('pre.code')?.textContent ?? '')
    .replace(/\s+/gu, ' ')
    .replace(/\( /gu, '(')
    .replace(/ \)/gu, ')')
  const plainChip = /\.sp \.chip\.plain \{\s*background: ([^;]+);/u.exec(style)
  const wideChip =
    /@media \(color-gamut: p3\) \{\s*\.sp \.chip\.broad \{\s*background: ([^;]+);/u.exec(
      style,
    )

  // Assert
  expect(listing).toContain('@media (color-gamut: p3)')
  expect(listing).toContain(`color: ${plainChip?.[1]};`)
  expect(listing).toContain(`color: ${wideChip?.[1]};`)
  expect(wideChip?.[1]).toBe('color(display-p3 0.95 0.16 0.2)')
})

test('keeps the name "CSS Color 4" whole on one line: its three words are joined by no-break spaces every time', () => {
  // Arrange
  const { doc } = loadSpecimen()
  const text = doc.body.textContent

  // Act
  const joined = text.match(/CSS\u00a0Color\u00a04/gu) ?? []
  const breakable = text.match(/CSS[ \t\n]+Color|Color[ \t\n]+4/gu) ?? []

  // Assert
  expect(joined).toHaveLength(3)
  expect(breakable).toEqual([])
})
