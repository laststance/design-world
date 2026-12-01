import { Script } from 'node:vm'

import { expect, test } from 'vitest'

import { headLineOf } from './head-line.ts'

test('gives a head line that runs as written from a source without semicolons, as the project writes its functions', () => {
  // Arrange
  const source = [
    'function mark(page, view) {',
    "  const asked = String(new URLSearchParams(page.location.search).get('variant'))",
    "  page.documentElement.setAttribute('data-entry-variant', asked)",
    "  ;[view].forEach((each) => each.addEventListener('popstate', () => undefined))",
    '}',
  ].join('\n')

  // Act
  const line = headLineOf(source)

  // Assert
  expect(() => new Script(line)).not.toThrow()
})

test('keeps the line breaks and drops the indentation, applied to the document and the window', () => {
  // Arrange
  const source =
    'function mark(page, view) {\n    page.title = String(view.name)\n\n}'

  // Act
  const line = headLineOf(source)

  // Assert
  expect(line).toBe(
    '(function mark(page, view) {\npage.title = String(view.name)\n})(document, window)',
  )
})
