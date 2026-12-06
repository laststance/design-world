import { expect, test } from 'vitest'

import {
  parseStoredSelection,
  readStoredSelection,
  writeStoredSelection,
} from './consent-storage.ts'
import type { StorageLike } from './consent-storage.ts'

/**
 * Makes a storage that keeps its values in a map, as a tab's does.
 *
 * @returns The storage.
 */
function memoryStorage(): StorageLike {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value): void => {
      values.set(key, value)
    },
  }
}

test('a stored answer with three true or false switches is read back as it was written', () => {
  // Arrange
  const text = '{"preferences":true,"analytics":false,"marketing":true}'

  // Act
  const selection = parseStoredSelection(text)

  // Assert
  expect(selection).toEqual({
    preferences: true,
    analytics: false,
    marketing: true,
  })
})

test('text that is no answer is read as no answer, so that the notice asks again', () => {
  // Arrange
  const texts = [
    null,
    'accepted',
    '42',
    'null',
    '{"preferences":true}',
    '{"preferences":"yes","analytics":false,"marketing":false}',
  ]

  // Act
  const selections = texts.map((text) => parseStoredSelection(text))

  // Assert
  expect(selections).toEqual([null, null, null, null, null, null])
})

test('an answer written to a storage is found under the same key and nowhere else', () => {
  // Arrange
  const storage = memoryStorage()

  // Act
  writeStoredSelection(storage, 'cookie-sample-a', {
    preferences: false,
    analytics: true,
    marketing: false,
  })

  // Assert
  expect(readStoredSelection(storage, 'cookie-sample-a')).toEqual({
    preferences: false,
    analytics: true,
    marketing: false,
  })
  expect(readStoredSelection(storage, 'cookie-sample-b')).toBeNull()
})

test('a page with no storage reads no answer and writes without failing', () => {
  // Arrange
  const answer = { preferences: false, analytics: false, marketing: false }

  // Act
  const read = readStoredSelection(null, 'cookie-sample-a')
  writeStoredSelection(null, 'cookie-sample-a', answer)

  // Assert
  expect(read).toBeNull()
})

test('a storage that refuses the write leaves the answer for the page only, with no error', () => {
  // Arrange
  const refusing: StorageLike = {
    getItem: () => null,
    setItem: () => {
      throw new Error('The storage is full.')
    },
  }

  // Act
  const write = (): void => {
    writeStoredSelection(refusing, 'cookie-sample-a', {
      preferences: false,
      analytics: false,
      marketing: false,
    })
  }

  // Assert
  expect(write).not.toThrow()
})
