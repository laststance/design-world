import { expect, test } from 'vitest'

import { mayHold } from './text-words.ts'

test('selects a file whose text holds a word of the rule, so that a guard test parses the file and finds what the rule flags', () => {
  // Arrange
  const text =
    "import { readFileSync } from 'node:fs'\nexport const read = readFileSync"

  // Act
  const isSelected = mayHold(text, /\bfs\b/u)

  // Assert
  expect(isSelected).toBe(true)
})

test('selects a file that writes with an escape a letter the text does not show, since the string reads as a word of the rule: \\x, \\u, \\u{} and a line continuation', () => {
  // Arrange
  const withHexadecimalEscape = "import { readFileSync } from 'f\\x73'"
  const withUnicodeEscape = "import { readFileSync } from 'f\\u0073'"
  const withBracedUnicodeEscape = "import { readFileSync } from 'f\\u{73}'"
  const withLineContinuation = "import { readFileSync } from 'f\\\ns'"

  // Act
  const areSelected = [
    withHexadecimalEscape,
    withUnicodeEscape,
    withBracedUnicodeEscape,
    withLineContinuation,
  ].map((text) => mayHold(text, /\bfs\b/u))

  // Assert
  expect(areSelected).toEqual([true, true, true, true])
})

test('leaves out a file whose text holds none of the words of the rule and no escape, which is every specimen that names no file system, no content and no address', () => {
  // Arrange
  const text = [
    "import { useState } from 'react'",
    'export function Toggle() {',
    '  const [on, setOn] = useState(false)',
    '  return <button type="button" onClick={() => setOn(!on)}>{on ? "On" : "Off"}</button>',
    '}',
  ].join('\n')

  // Act
  const isSelected = mayHold(text, /\bfs\b/u)

  // Assert
  expect(isSelected).toBe(false)
})
