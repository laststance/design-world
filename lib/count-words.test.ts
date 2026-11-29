import { expect, test } from 'vitest'

import { countWords } from './count-words.ts'

test('writes one thing with the singular noun', () => {
  // Arrange
  const count = 1

  // Act
  const words = countWords(count, 'source', 'sources')

  // Assert
  expect(words).toBe('1 source')
})

test('writes several things with the plural noun', () => {
  // Arrange
  const count = 3

  // Act
  const words = countWords(count, 'source', 'sources')

  // Assert
  expect(words).toBe('3 sources')
})

test('writes nothing at all with the plural noun', () => {
  // Arrange
  const count = 0

  // Act
  const words = countWords(count, 'entry', 'entries')

  // Assert
  expect(words).toBe('0 entries')
})
