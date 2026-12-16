import { expect, test } from 'vitest'

import { heldRunsOf, holdFigures } from './hold-figures.ts'

test('a number and its unit stand on one line: the space between them is a no-break space', () => {
  // Arrange
  const words = 'The icon leans back 14 px first, then both travel for 900 ms.'

  // Act
  const held = holdFigures(words)

  // Assert
  expect(held).toBe(
    'The icon leans back 14 px first, then both travel for 900 ms.',
  )
})

test('a decimal number holds its unit, and the `to 1` of a ratio stays whole', () => {
  // Arrange
  const words = 'The contrast is 16.9 to 1 and the line is 1.5 rem high.'

  // Act
  const held = holdFigures(words)

  // Assert
  expect(held).toBe('The contrast is 16.9 to 1 and the line is 1.5 rem high.')
})

test('a number before a word that only begins like a unit keeps its ordinary space', () => {
  // Arrange
  const words = 'Press 3 pixels, 2 seconds, 4 frames and 5 s-shaped curves.'

  // Act
  const held = holdFigures(words)

  // Assert
  expect(held).toBe(
    'Press 3 pixels, 2 seconds, 4 frames and 5 s-shaped curves.',
  )
})

test('a sentence with no figure comes back unchanged', () => {
  // Arrange
  const words = 'The cross is named by what it removes.'

  // Act
  const held = holdFigures(words)

  // Assert
  expect(held).toBe('The cross is named by what it removes.')
})

test('an ARIA attribute name of a sentence is a run of its own, with the value the sentence gives it, so that the key draws it whole (#1072)', () => {
  // Arrange
  const sentence =
    'Its header says aria-sort ascending, and the tab says aria-current="page" at 14 px.'

  // Act
  const runs = heldRunsOf(sentence)

  // Assert
  expect(runs).toEqual([
    { text: 'Its header says ', isName: false },
    { text: 'aria-sort', isName: true },
    { text: ' ascending, and the tab says ', isName: false },
    { text: 'aria-current="page"', isName: true },
    { text: ' at 14 px.', isName: false },
  ])
})

test('a sentence with no ARIA name is one run of words, and an empty one has none', () => {
  // Arrange
  const sentences = ['A row nobody is touching: an empty box.', '']

  // Act
  const runs = sentences.map((sentence) => heldRunsOf(sentence))

  // Assert
  expect(runs).toEqual([
    [{ text: 'A row nobody is touching: an empty box.', isName: false }],
    [],
  ])
})
