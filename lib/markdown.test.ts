import { expect, test } from 'vitest'

import { markdownLink } from './markdown.ts'

test('writes a plain link as text and address', () => {
  // Arrange
  const text = 'Modal'

  // Act
  const link = markdownLink(text, '/atlas/components/modal')

  // Assert
  expect(link).toBe('[Modal](/atlas/components/modal)')
})

test('keeps parentheses in link text, which Markdown reads as text', () => {
  // Arrange
  const text = 'Dialog (Modal) Pattern'

  // Act
  const link = markdownLink(
    text,
    'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
  )

  // Assert
  expect(link).toBe(
    '[Dialog (Modal) Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)',
  )
})

test('escapes brackets in link text so that the link does not end early', () => {
  // Arrange
  const text = 'The [hidden] attribute'

  // Act
  const link = markdownLink(text, 'https://example.com/hidden')

  // Assert
  expect(link).toBe('[The \\[hidden\\] attribute](https://example.com/hidden)')
})

test('puts an address with parentheses or angle brackets in angle brackets', () => {
  // Arrange
  const address = 'https://en.wikipedia.org/wiki/Dialog_(computing)<x>'

  // Act
  const link = markdownLink('Dialog', address)

  // Assert
  expect(link).toBe(
    '[Dialog](<https://en.wikipedia.org/wiki/Dialog_(computing)%3Cx%3E>)',
  )
})
