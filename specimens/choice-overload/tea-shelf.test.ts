import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Reads the choice overload's tea shelf specimen, as its markup is written.
 *
 * @returns The markup, with its style block.
 */
function markupOfShelf(): string {
  return readFileSync(new URL('tea-shelf.html', import.meta.url), 'utf8')
}

/**
 * Reads the names of the blends of one shelf: the words beside each radio of the group.
 *
 * @param markup - The specimen's markup.
 * @param group - The `name` of the shelf's radios (`few`, `many` or `narrow`).
 * @returns The blends' names, sorted, so that two shelves compare as sets.
 */
function blendsOf(markup: string, group: string): string[] {
  const blend = new RegExp(
    `<input type="radio" name="${group}"[^>]*/><span>([^<]+)</span>`,
    'gu',
  )
  return [...markup.matchAll(blend)].map((found) => found[1] ?? '').sort()
}

/**
 * Counts the blends of the narrowed shelf that carry one kind, the class a chip filters by.
 *
 * @param markup - The specimen's markup.
 * @param kind - The kind (`green`, `black` or `herbal`).
 * @returns How many blends of that kind the shelf holds.
 */
function blendsOfKind(markup: string, kind: string): number {
  return [...markup.matchAll(new RegExp(`<label class="pick ${kind}"`, 'gu'))]
    .length
}

test('the narrowed shelf holds the same twenty-four blends as the shelf of twenty-four, so that the size of the set is the one thing that changes', () => {
  // Arrange
  const markup = markupOfShelf()

  // Act
  const twentyFour = blendsOf(markup, 'many')
  const narrowed = blendsOf(markup, 'narrow')

  // Assert
  expect(twentyFour).toHaveLength(24)
  expect(narrowed).toEqual(twentyFour)
})

test('each chip of the narrowed shelf leaves the eight blends that its note names, and the six blends are of the same shelf', () => {
  // Arrange
  const markup = markupOfShelf()

  // Act
  const kinds = [
    blendsOfKind(markup, 'green'),
    blendsOfKind(markup, 'black'),
    blendsOfKind(markup, 'herbal'),
  ]
  const six = blendsOf(markup, 'few')

  // Assert
  expect(kinds).toEqual([8, 8, 8])
  expect(markup).toContain('A filter cuts the shelf to eight blends')
  expect(six).toHaveLength(6)
  expect(blendsOf(markup, 'many')).toEqual(expect.arrayContaining(six))
})
