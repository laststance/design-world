import { expect, test } from 'vitest'

import { treeLinesOf } from './tree-lines.ts'

test('gives each line of a tree its own indent, so that a wrapped line can hang under its words', () => {
  // Arrange
  const tree =
    '- dialog "Release notes":\n  - heading "Release notes"\n    - text: Notes\n'

  // Act
  const lines = treeLinesOf(tree)

  // Assert
  expect(lines).toEqual([
    { text: '- dialog "Release notes":', indentCharacters: 0 },
    { text: '  - heading "Release notes"', indentCharacters: 2 },
    { text: '    - text: Notes', indentCharacters: 4 },
  ])
})

test('does not count the newline that ends a file as a line', () => {
  // Arrange
  const tree = '- main\n'

  // Act
  const lines = treeLinesOf(tree)

  // Assert
  expect(lines).toEqual([{ text: '- main', indentCharacters: 0 }])
})

test('keeps an empty line in the middle of a tree as a line of no indent', () => {
  // Arrange
  const tree = '- a\n\n- b'

  // Act
  const lines = treeLinesOf(tree)

  // Assert
  expect(lines.map((line) => line.indentCharacters)).toEqual([0, 0, 0])
})
