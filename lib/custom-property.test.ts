import { expect, test } from 'vitest'

import { readCustomProperty } from './custom-property.ts'

test('reads the colour a stylesheet declares for a custom property', () => {
  // Arrange
  const stylesheet = ':root {\n  --bg: #000;\n  --fg: #fff;\n}\n'

  // Act
  const foreground = readCustomProperty(stylesheet, '--fg')

  // Assert
  expect(foreground).toBe('#fff')
})

test('reads a value that refers to another property as it is written', () => {
  // Arrange
  const stylesheet = ":root[data-theme='dark'] { --blume-border: var(--line) }"

  // Act
  const border = readCustomProperty(stylesheet, '--blume-border')

  // Assert
  expect(border).toBe('var(--line)')
})

test('skips a declaration that only appears inside a comment', () => {
  // Arrange
  const stylesheet =
    '/* --bg: #fff; was the light scheme */\n:root { --bg: #000; }\n'

  // Act
  const background = readCustomProperty(stylesheet, '--bg')

  // Assert
  expect(background).toBe('#000')
})

test('names the missing property when the stylesheet does not declare it', () => {
  // Arrange
  const stylesheet = ':root { --bg: #000; }'

  // Act
  const readMissingProperty = () => readCustomProperty(stylesheet, '--fg')

  // Assert
  expect(readMissingProperty).toThrow('The stylesheet declares no --fg.')
})
