// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { factsOf, filesOf, isFileDrag } from './file-intake.ts'

/**
 * Makes a data carrier the way a browser does for a drop or a paste.
 *
 * @param files - The files it holds.
 * @param text - The text it holds, if any.
 * @returns The data carrier.
 */
function carrierOf(files: File[], text?: string): DataTransfer {
  const data = new DataTransfer()
  files.forEach((file) => data.items.add(file))
  // Only a carrier of text gets a string
  if (text !== undefined) {
    data.setData('text/plain', text)
  }
  return data
}

test('a drag that carries a file from the desktop is a file drag, and a drag of text or no drag is not', () => {
  // Arrange
  const withFile = carrierOf([new File(['a'], 'a.txt', { type: 'text/plain' })])
  // happy-dom does not list Files among the types of a carrier that holds a file, as a browser does
  Object.defineProperty(withFile, 'types', { value: ['Files'] })
  const withText = carrierOf([], 'plain words')

  // Act
  const results = [isFileDrag(withFile), isFileDrag(withText), isFileDrag(null)]

  // Assert
  expect(results).toEqual([true, false, false])
})

test('a paste of two files gives both files in the order they were put on the clipboard', () => {
  // Arrange
  const data = carrierOf([
    new File(['a'], 'first.png', { type: 'image/png' }),
    new File(['b'], 'second.png', { type: 'image/png' }),
  ])

  // Act
  const names = filesOf(data).map((file) => file.name)

  // Assert
  expect(names).toEqual(['first.png', 'second.png'])
})

test('a paste of text gives no file, and no data carrier gives no file', () => {
  // Arrange
  const data = carrierOf([], 'plain words')

  // Act
  const fromText = filesOf(data)
  const fromNothing = filesOf(null)

  // Assert
  expect(fromText).toEqual([])
  expect(fromNothing).toEqual([])
})

test('a file that comes as an item only is read from the items, and the text beside it is left out', () => {
  // Arrange
  const image = new File(['a'], 'image.png', { type: 'image/png' })
  const items = [
    { kind: 'string', getAsFile: () => null },
    { kind: 'file', getAsFile: () => image },
    { kind: 'file', getAsFile: () => null },
  ]
  const data = new DataTransfer()
  // A carrier whose `files` list is empty but whose items hold a file, as a pasted image can arrive
  Object.defineProperty(data, 'items', { value: items })

  // Act
  const names = filesOf(data).map((file) => file.name)

  // Assert
  expect(names).toEqual(['image.png'])
})

test('a file keeps its name, size and type, and one without a name gets a stand-in', () => {
  // Arrange
  const named = new File(['abc'], 'notes.txt', { type: 'text/plain' })
  const unnamed = new File(['abcd'], '', { type: 'image/png' })

  // Act
  const facts = [factsOf(named), factsOf(unnamed)]

  // Assert
  expect(facts).toEqual([
    { name: 'notes.txt', size: 3, type: 'text/plain' },
    { name: 'pasted-file', size: 4, type: 'image/png' },
  ])
})
