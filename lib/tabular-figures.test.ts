import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  advanceWidthOfGlyph,
  featureTagsOfScript,
  glyphOfCharacter,
  readWoff2,
  substitutionsOfFeature,
} from './woff2-font.ts'

/** The four faces of Albert Sans that the site serves (`blume.config.ts`), as `fonts/albert-sans/` keeps them. */
const SERVED_FACES = [
  'fonts/albert-sans/albert-sans-latin-400-normal.woff2',
  'fonts/albert-sans/albert-sans-latin-400-italic.woff2',
  'fonts/albert-sans/albert-sans-latin-500-normal.woff2',
  'fonts/albert-sans/albert-sans-latin-600-normal.woff2',
]

/**
 * The advance of the widest digit of each face as Fontsource has it, which is the one width that every tabular digit
 * of the face must have (`fonts/albert-sans/make-tabular-figures.py`).
 */
const WIDEST_DIGIT_OF_EACH_FACE = [655, 655, 654, 654]

test('lists tnum among the features that every served Albert Sans face turns on for Latin and default-script text, so that font-variant-numeric: tabular-nums finds it', () => {
  // Arrange
  const faces = SERVED_FACES.map((path) => readWoff2(readFileSync(path)))

  // Act
  const latinFeatures = faces.map((face) => featureTagsOfScript(face, 'latn'))
  const defaultScriptFeatures = faces.map((face) =>
    featureTagsOfScript(face, 'DFLT'),
  )

  // Assert
  const featuresOfEachFace = ['ccmp', 'frac', 'liga', 'tnum']
  expect(latinFeatures).toEqual([
    featuresOfEachFace,
    featuresOfEachFace,
    featuresOfEachFace,
    featuresOfEachFace,
  ])
  expect(defaultScriptFeatures).toEqual([
    featuresOfEachFace,
    featuresOfEachFace,
    featuresOfEachFace,
    featuresOfEachFace,
  ])
})

test('lists tnum in the language systems that the faces write out (Catalan, Moldavian, Romanian), which do not inherit the default system’s features, beside the localized forms they already had', () => {
  // Arrange
  const faces = SERVED_FACES.map((path) => readWoff2(readFileSync(path)))

  // Act
  const catalanFeatures = faces.map((face) =>
    featureTagsOfScript(face, 'latn', 'CAT '),
  )
  const moldavianFeatures = faces.map((face) =>
    featureTagsOfScript(face, 'latn', 'MOL '),
  )
  const romanianFeatures = faces.map((face) =>
    featureTagsOfScript(face, 'latn', 'ROM '),
  )

  // Assert
  const catalan = ['ccmp', 'frac', 'liga', 'locl', 'tnum']
  const others = ['ccmp', 'frac', 'liga', 'tnum']
  expect(catalanFeatures).toEqual([catalan, catalan, catalan, catalan])
  expect(moldavianFeatures).toEqual([others, others, others, others])
  expect(romanianFeatures).toEqual([others, others, others, others])
})

test('swaps each of the ten digits for a tabular glyph, and the ten tabular glyphs of a face all have the advance of the widest digit of Fontsource’s face', () => {
  // Arrange
  const faces = SERVED_FACES.map((path) => readWoff2(readFileSync(path)))

  // Act
  const tabularAdvanceSetOfEachFace = faces.map((face) => {
    const substitutions = substitutionsOfFeature(face, 'tnum')
    const digitGlyphs = [...'0123456789'].map((digit) =>
      glyphOfCharacter(face, digit),
    )
    const tabularGlyphs = digitGlyphs.map((glyph) => substitutions.get(glyph))
    return {
      swappedGlyphsAreTheDigits: [...substitutions.keys()].toSorted(
        (first, second) => first - second,
      ),
      digitGlyphs,
      distinctTabularAdvances: [
        ...new Set(
          tabularGlyphs.map((glyph) =>
            glyph === undefined ? -1 : advanceWidthOfGlyph(face, glyph),
          ),
        ),
      ],
    }
  })

  // Assert
  expect(
    tabularAdvanceSetOfEachFace.map((face) => face.swappedGlyphsAreTheDigits),
  ).toEqual(tabularAdvanceSetOfEachFace.map((face) => face.digitGlyphs))
  expect(
    tabularAdvanceSetOfEachFace.map((face) => face.distinctTabularAdvances),
  ).toEqual(WIDEST_DIGIT_OF_EACH_FACE.map((advance) => [advance]))
})

test('leaves the proportional digits of the served 400 face as Fontsource has them, so that text outside a numerals context keeps its widths', () => {
  // Arrange
  const face = readWoff2(readFileSync(SERVED_FACES[0] ?? ''))

  // Act
  const digitAdvances = [...'0123456789'].map((digit) =>
    advanceWidthOfGlyph(face, glyphOfCharacter(face, digit)),
  )

  // Assert
  expect(digitAdvances).toEqual([
    629, 306, 601, 599, 655, 624, 599, 556, 632, 599,
  ])
})

test('keeps the SIL Open Font License and the copyright notice of Albert Sans beside the modified faces, as the licence requires of a copy', () => {
  // Arrange
  const licence = readFileSync('fonts/albert-sans/OFL.txt', 'utf8')

  // Act
  const firstLine = licence.split('\n')[0]

  // Assert
  expect(firstLine).toBe(
    'Copyright 2021 The Albert Sans Project Authors (https://github.com/usted/Albert-Sans)',
  )
  expect(licence).toContain(
    'SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007',
  )
  expect(licence).not.toContain('with Reserved Font Name')
})

test('has the specimen document serve the same four files of Albert Sans that the site serves, each declared once, and no Albert Sans of Fontsource, so that tabular-nums draws digits of one width in a specimen', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const declaredFiles = [
    ...document.matchAll(/url\('\.\.\/(fonts\/albert-sans\/[^']+\.woff2)'\)/gu),
  ].map((match) => match[1])
  const importsFontsourceAlbertSans = /@fontsource\/albert-sans/u.test(
    document.slice(0, document.indexOf('---', 3)),
  )

  // Assert
  expect(declaredFiles.toSorted()).toEqual(SERVED_FACES.toSorted())
  expect(importsFontsourceAlbertSans).toBe(false)
})
