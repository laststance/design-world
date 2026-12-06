import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  advanceWidthOfGlyph,
  coverageGlyphs,
  featureTagsOfScript,
  glyphOfCharacter,
  readWoff2,
  singleSubstitutions,
  substitutionsOfFeature,
} from './woff2-font.ts'

/**
 * Fontsource's Albert Sans 400: the unmodified face, which has neither a `tnum` feature nor a tabular digit. It is found
 * through the package by name, as `blume.config.ts` finds Geist Mono's files.
 */
const FONTSOURCE_ALBERT_SANS_400 = new URL(
  import.meta
    .resolve('@fontsource/albert-sans/files/albert-sans-latin-400-normal.woff2'),
)

test('lists the features of the Latin default language system of Fontsource’s Albert Sans 400, which has no tnum', () => {
  // Arrange
  const font = readWoff2(readFileSync(FONTSOURCE_ALBERT_SANS_400))

  // Act
  const latinFeatures = featureTagsOfScript(font, 'latn')
  const defaultScriptFeatures = featureTagsOfScript(font, 'DFLT')
  const catalanFeatures = featureTagsOfScript(font, 'latn', 'CAT ')
  const tabularSubstitutions = substitutionsOfFeature(font, 'tnum')

  // Assert
  expect(latinFeatures).toEqual(['ccmp', 'frac', 'liga'])
  expect(defaultScriptFeatures).toEqual(['ccmp', 'frac', 'liga'])
  expect(catalanFeatures).toEqual(['ccmp', 'frac', 'liga', 'locl'])
  expect(tabularSubstitutions.size).toBe(0)
})

test('finds no features for a script or a language system that the font does not write out', () => {
  // Arrange
  const font = readWoff2(readFileSync(FONTSOURCE_ALBERT_SANS_400))

  // Act
  const cyrillicFeatures = featureTagsOfScript(font, 'cyrl')
  const germanFeatures = featureTagsOfScript(font, 'latn', 'DEU ')

  // Assert
  expect(cyrillicFeatures).toEqual([])
  expect(germanFeatures).toEqual([])
})

test('reads the advance width of each digit of Fontsource’s Albert Sans 400 through its cmap and hmtx tables: a 1 is about half as wide as a 0', () => {
  // Arrange
  const font = readWoff2(readFileSync(FONTSOURCE_ALBERT_SANS_400))

  // Act
  const digitAdvances = [...'0123456789'].map((digit) =>
    advanceWidthOfGlyph(font, glyphOfCharacter(font, digit)),
  )

  // Assert
  expect(digitAdvances).toEqual([
    629, 306, 601, 599, 655, 624, 599, 556, 632, 599,
  ])
})

test('gives the missing glyph, 0, for a character that the Latin subset of the face has no glyph for', () => {
  // Arrange
  const font = readWoff2(readFileSync(FONTSOURCE_ALBERT_SANS_400))

  // Act
  const hiraganaGlyph = glyphOfCharacter(font, 'あ')

  // Assert
  expect(hiraganaGlyph).toBe(0)
})

test('refuses bytes that do not start with the WOFF2 signature, so that a test never reads a file of another kind as a font', () => {
  // Arrange
  const notAFont = new TextEncoder().encode(
    'This is plain text, longer than the forty-eight bytes of a WOFF2 header.',
  )

  // Act
  const readNotAFont = (): unknown => readWoff2(notAFont)

  // Assert
  expect(readNotAFont).toThrow(
    'the file does not start with the WOFF2 signature (wOF2)',
  )
})

test('reads a coverage that lists its glyphs one by one (format 1) and one that lists runs of glyphs (format 2)', () => {
  // Arrange
  const listedOneByOne = new DataView(
    new Uint8Array([0, 1, 0, 2, 0, 7, 0, 9]).buffer,
  )
  const listedAsRuns = new DataView(
    new Uint8Array([0, 2, 0, 2, 0, 3, 0, 4, 0, 0, 0, 10, 0, 11, 0, 2]).buffer,
  )

  // Act
  const glyphsOfFormat1 = coverageGlyphs(listedOneByOne, 0)
  const glyphsOfFormat2 = coverageGlyphs(listedAsRuns, 0)

  // Assert
  expect(glyphsOfFormat1).toEqual([7, 9])
  expect(glyphsOfFormat2).toEqual([3, 4, 10, 11])
})

test('refuses a coverage whose format the OpenType specification does not define', () => {
  // Arrange
  const format3 = new DataView(new Uint8Array([0, 3, 0, 0]).buffer)

  // Act
  const readFormat3 = (): number[] => coverageGlyphs(format3, 0)

  // Assert
  expect(readFormat3).toThrow('coverage format 3 is not defined')
})

test('reads a single substitution that moves each glyph by one number (format 1) and one that names each replacement (format 2)', () => {
  // Arrange
  const movesByDelta = new DataView(
    new Uint8Array([0, 1, 0, 6, 0, 100, 0, 1, 0, 2, 0, 7, 0, 9]).buffer,
  )
  const namesEachGlyph = new DataView(
    new Uint8Array([0, 2, 0, 10, 0, 2, 1, 44, 1, 45, 0, 1, 0, 2, 0, 7, 0, 9])
      .buffer,
  )

  // Act
  const substitutionsOfFormat1 = singleSubstitutions(movesByDelta, 0)
  const substitutionsOfFormat2 = singleSubstitutions(namesEachGlyph, 0)

  // Assert
  expect([...substitutionsOfFormat1]).toEqual([
    [7, 107],
    [9, 109],
  ])
  expect([...substitutionsOfFormat2]).toEqual([
    [7, 300],
    [9, 301],
  ])
})

test('refuses a single substitution whose format the OpenType specification does not define', () => {
  // Arrange
  const format3 = new DataView(
    new Uint8Array([0, 3, 0, 6, 0, 0, 0, 1, 0, 0]).buffer,
  )

  // Act
  const readFormat3 = (): Map<number, number> => singleSubstitutions(format3, 0)

  // Assert
  expect(readFormat3).toThrow('single substitution format 3 is not defined')
})
