import { expect, test } from 'vitest'

import { whenFacesAreIn } from './faces-in.ts'

test('asks the document for each face the specimen serves and settles once they have loaded, so that the keyboard is measured in the page letters', async () => {
  // Arrange
  const asked: string[] = []
  const doc = {
    fonts: {
      load: async (face: string): Promise<unknown[]> => {
        asked.push(face)
        return []
      },
    },
  } as unknown as Document

  // Act
  await whenFacesAreIn(doc)

  // Assert
  expect(asked).toEqual([
    '400 1em "Albert Sans"',
    '500 1em "Albert Sans"',
    '600 1em "Albert Sans"',
    '400 1em "Geist Mono"',
    '500 1em "Geist Mono"',
  ])
})

test('settles even when a face fails to load, so that the keyboard still scrolls into view', async () => {
  // Arrange
  const doc = {
    fonts: {
      load: async (): Promise<unknown[]> => {
        throw new Error('no such face')
      },
    },
  } as unknown as Document

  // Act
  const settled = whenFacesAreIn(doc)

  // Assert
  await expect(settled).resolves.toBeUndefined()
})

test('settles at once in a document that has no font set, so that a test without one is not held up', async () => {
  // Arrange
  const doc = {} as unknown as Document

  // Act
  const settled = whenFacesAreIn(doc)

  // Assert
  await expect(settled).resolves.toBeUndefined()
})
