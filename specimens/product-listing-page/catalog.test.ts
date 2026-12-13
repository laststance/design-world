import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** The catalogue's markup and style, as the file writes them. */
const CATALOG = readFileSync(new URL('catalog.html', import.meta.url), 'utf8')

/**
 * Reads one descriptor of a `@counter-style` rule of the catalogue.
 *
 * @param style - The counter style's name.
 * @param descriptor - The descriptor (`system`, `symbols`, `fallback`).
 * @returns Its value as written, empty when the rule or the descriptor is missing.
 */
function descriptorOf(style: string, descriptor: string): string {
  const rule = new RegExp(`@counter-style ${style} \\{([^}]*)\\}`, 'u').exec(
    CATALOG,
  )
  const value = new RegExp(`${descriptor}:\\s*([^;]+);`, 'u').exec(
    rule?.[1] ?? '',
  )
  return value?.[1]?.trim() ?? ''
}

/**
 * Gives the word a counter style of the catalogue writes for a count, as CSS Counter Styles 3 resolves the two systems
 * the catalogue uses: `fixed <first>` names the counts from its first value, one symbol each, and leaves any other count
 * to its fallback; `cyclic` names every count with its symbol.
 *
 * @param style - The counter style's name.
 * @param count - The counter's value.
 * @returns The word, without its quotes.
 */
function wordOf(style: string, count: number): string {
  const [system = '', first = '1'] = descriptorOf(style, 'system').split(/\s+/u)
  const symbol = descriptorOf(style, 'symbols').replaceAll("'", '')
  // A fixed style names its first value alone, here, and hands every other count to its fallback
  if (system === 'fixed' && count !== Number(first)) {
    return wordOf(descriptorOf(style, 'fallback'), count)
  }
  return symbol
}

/**
 * Writes the count line as the browser draws it for a number of cards on the page.
 *
 * @param count - How many cards the page shows.
 * @returns The line.
 */
function countLineFor(count: number): string {
  const content =
    /\.sp \.count::before \{\s*content: ([^;]+);/u.exec(CATALOG)?.[1] ?? ''
  return Array.from(
    content.matchAll(/counter\(shown(?:, ([\w-]+))?\)|'([^']*)'/gu),
  )
    .map(
      ([, style, text]) =>
        // A plain counter writes the number, a counter with a style its word, and a string itself
        text ?? (style === undefined ? String(count) : wordOf(style, count)),
    )
    .join('')
}

test('the catalogue counts one card left as "1 product on this page", in the singular', () => {
  // Arrange
  // Act
  const line = countLineFor(1)

  // Assert
  expect(line).toBe('1 product on this page')
})

test('the catalogue counts two cards as "2 products on this page", in the plural', () => {
  // Arrange
  // Act
  const line = countLineFor(2)

  // Assert
  expect(line).toBe('2 products on this page')
})

test('the catalogue counts no card as "0 products on this page", in the plural', () => {
  // Arrange
  // Act
  const line = countLineFor(0)

  // Assert
  expect(line).toBe('0 products on this page')
})
