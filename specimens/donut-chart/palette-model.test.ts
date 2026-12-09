import { expect, test } from 'vitest'

import {
  PALETTES,
  SEGMENTS,
  TOTAL,
  arcsOf,
  autoNoteOf,
  coloursFor,
  paletteSentence,
  resolvedPalette,
  shareOf,
  swatchesOf,
} from './palette-model.ts'

test('the total in the middle is the sum of the seven segments, and each share is a whole percent of it', () => {
  // Arrange
  const largest = SEGMENTS[0]

  // Act
  const share = shareOf(largest?.value ?? 0)

  // Assert
  expect(SEGMENTS).toHaveLength(7)
  expect(TOTAL).toBe(372)
  expect(share).toBe('32%')
})

test('the menu lists Auto, Colourful, Greys and eight one-hue palettes, in that order', () => {
  // Arrange
  const rows = PALETTES

  // Act
  const names = rows.map((row) => row.label)

  // Assert
  expect(names).toEqual([
    'Auto',
    'Colourful',
    'Greys',
    'Blue',
    'Yellow',
    'Green',
    'Purple',
    'Teal',
    'Orange',
    'Pink',
    'Red',
  ])
})

test('Auto uses several hues for a few segments and one blue ramp for many, and a named palette is itself', () => {
  // Arrange
  const few = 4
  const many = 7

  // Act
  const withFew = resolvedPalette('auto', few)
  const withMany = resolvedPalette('auto', many)
  const named = resolvedPalette('red', many)

  // Assert
  expect(withFew).toBe('colourful')
  expect(withMany).toBe('blue')
  expect(named).toBe('red')
})

test('the colourful palette gives each segment a hue of its own at one lightness', () => {
  // Arrange
  const count = 3

  // Act
  const colours = coloursFor('colourful', count)

  // Assert
  expect(colours).toEqual([
    'hsl(212 58% 58%)',
    'hsl(44 58% 58%)',
    'hsl(150 58% 58%)',
  ])
})

test('a one-hue palette runs from strong to pale as the segments get smaller', () => {
  // Arrange
  const count = 3

  // Act
  const colours = coloursFor('green', count)

  // Assert
  expect(colours).toEqual([
    'hsl(150 55% 48%)',
    'hsl(150 55% 67%)',
    'hsl(150 55% 86%)',
  ])
})

test('the greys carry no saturation, so that they stay grey', () => {
  // Arrange
  const count = 2

  // Act
  const colours = coloursFor('greys', count)

  // Assert
  expect(colours).toEqual(['hsl(0 0% 48%)', 'hsl(0 0% 86%)'])
})

test('a row of the menu draws five swatches of the palette it names', () => {
  // Arrange
  const segmentCount = 7

  // Act
  const blue = swatchesOf('blue', segmentCount)

  // Assert
  expect(blue).toEqual([
    'hsl(212 55% 48%)',
    'hsl(212 55% 58%)',
    'hsl(212 55% 67%)',
    'hsl(212 55% 77%)',
    'hsl(212 55% 86%)',
  ])
})

test('the Auto row of a chart of seven teams says it draws Blue and shows the Blue ramp, not the Colourful hues', () => {
  // Arrange
  const segmentCount = 7

  // Act
  const note = autoNoteOf(segmentCount)
  const auto = swatchesOf('auto', segmentCount)

  // Assert
  expect(note).toBe('draws Blue here')
  expect(auto).toEqual([
    'hsl(212 55% 48%)',
    'hsl(212 55% 58%)',
    'hsl(212 55% 67%)',
    'hsl(212 55% 77%)',
    'hsl(212 55% 86%)',
  ])
})

test('the Auto row of a chart of four teams says it draws Colourful and shows the Colourful hues', () => {
  // Arrange
  const segmentCount = 4

  // Act
  const note = autoNoteOf(segmentCount)
  const auto = swatchesOf('auto', segmentCount)

  // Assert
  expect(note).toBe('draws Colourful here')
  expect(auto).toEqual([
    'hsl(212 58% 58%)',
    'hsl(44 58% 58%)',
    'hsl(150 58% 58%)',
    'hsl(268 58% 58%)',
    'hsl(186 58% 58%)',
  ])
})

test('each arc starts where the one before it ends, and is shortened by a gap so that the ground shows between them', () => {
  // Arrange
  const halves = [
    { id: 'a', label: 'A', value: 1 },
    { id: 'b', label: 'B', value: 1 },
  ]

  // Act
  const arcs = arcsOf(halves)

  // Assert
  expect(arcs).toEqual([
    { id: 'a', length: 49.2, offset: 0 },
    { id: 'b', length: 49.2, offset: 50 },
  ])
})

test('the sentence says which palette is in force, what Auto chose, and what the colours do', () => {
  // Arrange
  const segmentCount = 7

  // Act
  const auto = paletteSentence('auto', segmentCount)
  const colourful = paletteSentence('colourful', segmentCount)
  const red = paletteSentence('red', segmentCount)

  // Assert
  expect(auto).toBe('Palette: Auto, which draws Blue for 7 teams.')
  expect(colourful).toBe('Palette: Colourful. Each team has a hue of its own.')
  expect(red).toBe(
    'Palette: Red. One hue, strong to pale as the teams get smaller.',
  )
})
