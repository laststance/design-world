import { expect, test } from 'vitest'

import { codeSpansOf } from './code-spans.ts'

test('draws each name between backticks as code and keeps the words around it plain, so that a CSS name never breaks at its hyphen', () => {
  // Arrange
  const sentence =
    'Choose `ease-in` for the first curve and `ease-out` for the second.'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([
    { text: 'Choose ', isCode: false },
    { text: 'ease-in', isCode: true },
    { text: ' for the first curve and ', isCode: false },
    { text: 'ease-out', isCode: true },
    { text: ' for the second.', isCode: false },
  ])
})

test('gives a sentence with no backtick as one plain run, so that every existing entry reads as it did', () => {
  // Arrange
  const sentence = 'the names of the curves and the numbers each one gives'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([{ text: sentence, isCode: false }])
})

test('leaves no empty run when a sentence starts or ends with a name, and keeps a function name with its brackets whole', () => {
  // Arrange
  const sentence = '`cubic-bezier()` is the last word of `linear`'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([
    { text: 'cubic-bezier()', isCode: true },
    { text: ' is the last word of ', isCode: false },
    { text: 'linear', isCode: true },
  ])
})

test('reads a lone backtick as a plain character, so that an unclosed quote never swallows the rest of a sentence', () => {
  // Arrange
  const sentence = 'a `broken name and more words'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([{ text: sentence, isCode: false }])
})

test('gives no run for an empty sentence', () => {
  // Arrange
  const sentence = ''

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([])
})
