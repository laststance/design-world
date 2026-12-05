import { expect, test } from 'vitest'

import { DOCUMENTS } from './documents.ts'
import { editedText, factsOf, sizeText } from './result-format.ts'

test('a size of two thousand four hundred kilobytes is written with a thousands separator', () => {
  // Arrange
  const sizes = [6, 2400, 52000]

  // Act
  const texts = sizes.map(sizeText)

  // Assert
  expect(texts).toEqual(['6 KB', '2,400 KB', '52,000 KB'])
})

test('the last edit is written as today, one day ago, or a number of days ago', () => {
  // Arrange
  const days = [0, 1, 9]

  // Act
  const texts = days.map(editedText)

  // Assert
  expect(texts).toEqual([
    'edited today',
    'edited 1 day ago',
    'edited 9 days ago',
  ])
})

test('the facts of a file list its kind, its status, its size and its last edit', () => {
  // Arrange
  const banner = DOCUMENTS.find((file) => file.id === 'banner-drafts')

  // Act
  const facts = banner === undefined ? '' : factsOf(banner)

  // Assert
  expect(facts).toBe('Image, Draft, 640 KB, edited 3 days ago')
})

test('the sample list holds fourteen files with a name each, none of them empty', () => {
  // Arrange
  const files = DOCUMENTS

  // Act
  const names = files.map((file) => file.name)

  // Assert
  expect(names).toHaveLength(14)
  expect(new Set(DOCUMENTS.map((file) => file.id)).size).toBe(14)
  expect(names.every((name) => name.trim() !== '')).toBe(true)
})
