import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Reads the aspect ratio box's states specimen, as its markup is written.
 *
 * @returns The markup, with its style block.
 */
function markupOfStates(): string {
  return readFileSync(new URL('states.html', import.meta.url), 'utf8')
}

/**
 * Reads the declarations of the one rule of the specimen whose selector is the one given, in the order written.
 *
 * @param markup - The specimen's markup, with its style block.
 * @param selector - The selector of the rule, as written (`.sp .hack`).
 * @returns The rule's declarations, each `property: value`.
 */
function declarationsOf(markup: string, selector: string): string[] {
  const start = markup.indexOf(`${selector} {`)
  // A selector the style block does not write has no declarations
  if (start === -1) {
    return []
  }
  const body = markup.slice(
    markup.indexOf('{', start) + 1,
    markup.indexOf('}', start),
  )
  return body
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => declaration !== '')
}

test('the old way box runs the percentage padding that its caption and its note name, not a length that only looks like it', () => {
  // Arrange
  const markup = markupOfStates()

  // Act
  const hack = declarationsOf(markup, '.sp .hack')

  // Assert
  expect(hack).toContain('padding-top: 56.25%')
  expect(markup).toContain(
    '<figcaption><code>padding-top: 56.25%</code></figcaption>',
  )
  expect(markup).toContain(
    'Percentage padding is measured against the width, so 56.25% gives a',
  )
})

test('the old way pages fill their card in a row that no min-content pass of the layout lays out, so the percentage resolves against one width', () => {
  // Arrange
  const markup = markupOfStates()

  // Act
  const row = declarationsOf(markup, '.sp .hack-twin')
  const page = declarationsOf(markup, '.sp .mini')

  // Assert
  expect(row).toEqual([
    'container-type: inline-size',
    'grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.75rem), 1fr))',
  ])
  expect(page).toContain('grid-template-columns: minmax(0, 1fr)')
  expect(markup).not.toContain('@media (min-width: 49rem)')
  expect(markup).toContain('<div class="twin hack-twin">')
})
