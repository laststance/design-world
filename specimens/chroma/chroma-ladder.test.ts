// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  chromaThatHolds,
  clipToSrgb,
  maxChromaInSrgb,
  srgb8ToOklch,
  toRgb8,
} from '../../lib/oklch-gamut.ts'

/** The specimen's file: markup and a style block, as the page puts it on the screen. */
const SPECIMEN = readFileSync('specimens/chroma/chroma-ladder.html', 'utf8')

/**
 * Parses the specimen's markup into a document of its own.
 *
 * @returns The parsed document, and the style sheet's text, which the tests read the swatches' colours from.
 */
function loadSpecimen(): { doc: Document; style: string } {
  const doc = new DOMParser().parseFromString(SPECIMEN, 'text/html')
  return { doc, style: doc.querySelector('style')?.textContent ?? '' }
}

/**
 * Reads what a style rule gives one swatch as its background.
 *
 * @param style - The style sheet's text.
 * @param swatchClass - The swatch's class, such as `fixed-a`.
 * @returns The value written after `background:`, such as `oklch(0.4 0.1 250)`.
 */
function backgroundOf(style: string, swatchClass: string): string {
  const rule = new RegExp(
    `\\.sp \\.${swatchClass} \\{\\s*background: ([^;]+);`,
    'u',
  )
  return rule.exec(style)?.[1] ?? ''
}

/**
 * Turns an HSL colour of the style sheet into the 8-bit channels a browser paints.
 *
 * @param hue - The HSL hue in degrees.
 * @param saturation - The HSL saturation, 0 to 100.
 * @param lightness - The HSL lightness, 0 to 100.
 * @returns The red, green and blue, 0 to 255.
 */
function hslToRgb8(
  hue: number,
  saturation: number,
  lightness: number,
): [number, number, number] {
  const fraction = saturation / 100
  const light = lightness / 100
  const spread = fraction * Math.min(light, 1 - light)
  const channel = (offset: number): number => {
    const position = (offset + hue / 30) % 12
    const value =
      light -
      spread * Math.max(-1, Math.min(position - 3, Math.min(9 - position, 1)))
    return Math.round(value * 255)
  }
  return [channel(0), channel(8), channel(4)]
}

test('says in each swatch of the fixed-chroma row the lightness and chroma its style gives it, and the style gives all five chroma 0.10 at hue 250', () => {
  // Arrange
  const { doc, style } = loadSpecimen()
  const swatchClasses = ['fixed-a', 'fixed-b', 'fixed-c', 'fixed-d', 'fixed-e']

  // Act
  const printed = Array.from(
    doc.querySelectorAll('.cell:nth-of-type(2) .row li'),
  ).map((item) =>
    Array.from(item.querySelectorAll('.tag')).map((tag) => tag.textContent),
  )
  const colours = swatchClasses.map((swatchClass) =>
    backgroundOf(style, swatchClass),
  )

  // Assert
  expect(printed).toEqual([
    ['L 0.40', 'C 0.10'],
    ['L 0.50', 'C 0.10'],
    ['L 0.60', 'C 0.10'],
    ['L 0.70', 'C 0.10'],
    ['L 0.80', 'C 0.10'],
  ])
  expect(colours).toEqual([
    'oklch(0.4 0.1 250)',
    'oklch(0.5 0.1 250)',
    'oklch(0.6 0.1 250)',
    'oklch(0.7 0.1 250)',
    'oklch(0.8 0.1 250)',
  ])
})

test('states the chroma that holds and the limit of sRGB at each lightness exactly as the colour maths computes them', () => {
  // Arrange
  const { doc } = loadSpecimen()
  const lightnesses = [0.4, 0.5, 0.6, 0.7, 0.8]

  // Act
  const chosen = chromaThatHolds(lightnesses, 250).chroma.toFixed(2)
  const stated = doc.querySelector('[data-fixed-chroma]')?.textContent
  const limits = Array.from(doc.querySelectorAll('[data-limit-at]')).map(
    (element) => ({
      lightness: element.getAttribute('data-limit-at'),
      printed: element.textContent,
      computed: maxChromaInSrgb(
        Number(element.getAttribute('data-limit-at')),
        250,
      ).toFixed(3),
    }),
  )

  // Assert
  expect(stated).toBe(chosen)
  expect(limits.map((limit) => limit.lightness)).toEqual([
    '0.40',
    '0.50',
    '0.60',
    '0.70',
    '0.80',
    '0.30',
    '0.90',
  ])
  expect(limits.map((limit) => limit.printed)).toEqual(
    limits.map((limit) => limit.computed),
  )
  expect(limits.map((limit) => limit.printed)).toEqual([
    '0.113',
    '0.142',
    '0.170',
    '0.163',
    '0.105',
    '0.085',
    '0.050',
  ])
})

test('says in each swatch of the HSL row the lightness and chroma that the browser paints for its hsl() colour', () => {
  // Arrange
  const { doc, style } = loadSpecimen()
  const swatchClasses = ['hsl-a', 'hsl-b', 'hsl-c', 'hsl-d', 'hsl-e']

  // Act
  const printed = Array.from(
    doc.querySelectorAll('.cell:nth-of-type(3) .row li'),
  ).map((item) =>
    Array.from(item.querySelectorAll('.tag')).map((tag) => tag.textContent),
  )
  const painted = swatchClasses.map((swatchClass) => {
    const [, hue, saturation, lightness] =
      /hsl\((\d+) (\d+)% (\d+)%\)/u.exec(backgroundOf(style, swatchClass)) ?? []
    const colour = srgb8ToOklch(
      hslToRgb8(Number(hue), Number(saturation), Number(lightness)),
    )
    return [`L ${colour.l.toFixed(2)}`, `C ${colour.c.toFixed(2)}`]
  })

  // Assert
  expect(printed).toEqual(painted)
  expect(printed).toEqual([
    ['L 0.37', 'C 0.09'],
    ['L 0.50', 'C 0.13'],
    ['L 0.63', 'C 0.15'],
    ['L 0.75', 'C 0.10'],
    ['L 0.87', 'C 0.05'],
  ])
})

test('says under the last swatch of each hue the chroma that clipping paints for oklch(0.7 0.37 hue)', () => {
  // Arrange
  const { doc } = loadSpecimen()
  const hues = { blue: 250, green: 150, magenta: 340, orange: 55 }

  // Act
  const printed = Object.keys(hues).map(
    (name) => doc.querySelector(`.by-${name}`)?.textContent,
  )
  const painted = Object.values(hues).map((hue) => {
    const colour = srgb8ToOklch(toRgb8(clipToSrgb({ l: 0.7, c: 0.37, h: hue })))
    return `Beyond sRGB: paints C ${colour.c.toFixed(2)}`
  })

  // Assert
  expect(printed).toEqual(painted)
  expect(printed).toEqual([
    'Beyond sRGB: paints C 0.20',
    'Beyond sRGB: paints C 0.26',
    'Beyond sRGB: paints C 0.31',
    'Beyond sRGB: paints C 0.26',
  ])
})

test('keeps the ladder at lightness 0.7 inside sRGB up to chroma 0.16 for all four hues, so that each swatch can be painted as named', () => {
  // Arrange
  const { doc, style } = loadSpecimen()
  const hues = [250, 150, 340, 55]
  const tags = Array.from(doc.querySelectorAll('.ladder .tag')).map(
    (tag) => tag.textContent,
  )

  // Act
  const limits = hues.map((hue) => maxChromaInSrgb(0.7, hue))
  const hueRules = hues.map((hue) => style.includes(`--h: ${hue};`))

  // Assert
  expect(tags).toEqual([
    'C 0',
    'C 0.04',
    'C 0.08',
    'C 0.12',
    'C 0.16',
    'C 0.37',
  ])
  expect(limits.every((limit) => limit > 0.16)).toBe(true)
  expect(limits[0]).toBeLessThan(0.37)
  expect(hueRules).toEqual([true, true, true, true])
})
