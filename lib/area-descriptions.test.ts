import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { readFrontmatter } from './catalog.ts'
import { AREA_DESCRIPTIONS, AREA_IDS, AREA_LABELS } from './schemas.ts'

// The test files sit in lib/, one level under the project root
const PROJECT_ROOT = join(import.meta.dirname, '..')

test('every area has a description, so that no area row shows a name and a count alone', () => {
  // Arrange
  const describedAreas = Object.keys(AREA_DESCRIPTIONS).toSorted()

  // Act
  const areas = [...AREA_IDS].toSorted()

  // Assert
  expect(describedAreas).toEqual(areas)
  expect(areas).toHaveLength(14)
})

test('each description is one sentence in one line that ends with a full stop, so that a row shows it whole', () => {
  // Arrange
  const sentences = AREA_IDS.map((area) => AREA_DESCRIPTIONS[area])

  // Act
  const faults = sentences.filter(
    (sentence) =>
      !/^[A-Z][^\r\n]+\.$/u.test(sentence) ||
      sentence.length > 120 ||
      // A second sentence would start after a full stop and a space
      /\.\s/u.test(sentence),
  )

  // Assert
  expect(faults).toEqual([])
})

test('no two areas share a description, so that a reader can tell the rows apart', () => {
  // Arrange
  const sentences = AREA_IDS.map((area) => AREA_DESCRIPTIONS[area])

  // Act
  const distinct = new Set(sentences)

  // Assert
  expect(distinct.size).toBe(14)
})

test('no description repeats the name of its area as its first word, which the row shows above it', () => {
  // Arrange
  const repeats = AREA_IDS.filter((area) =>
    AREA_DESCRIPTIONS[area]
      .toLowerCase()
      .startsWith(AREA_LABELS[area].toLowerCase()),
  )

  // Act
  const names = repeats.map((area) => AREA_LABELS[area])

  // Assert
  expect(names).toEqual([])
})

test("each area's index page says the area's sentence as its description, so that the sentence is written once and the page's lead agrees with the rows", () => {
  // Arrange
  const areasWhoseIndexPageSaysAnother: string[] = []

  // Act
  for (const area of AREA_IDS) {
    const path = join('content', 'atlas', area, 'index.mdx')
    const text = readFileSync(join(PROJECT_ROOT, path), 'utf8')
    // An index page whose description is not the area's sentence is named
    if (readFrontmatter(path, text).description !== AREA_DESCRIPTIONS[area]) {
      areasWhoseIndexPageSaysAnother.push(area)
    }
  }

  // Assert
  expect(areasWhoseIndexPageSaysAnother).toEqual([])
})
