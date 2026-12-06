import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Finds the declarations of a document's style sheets that set whether text wraps: the `text-wrap` shorthand, its
 * `text-wrap-mode` and `white-space`. Each is `text-wrap-mode` or sets it (`white-space: nowrap` is
 * `text-wrap-mode: nowrap`), and a rule with no layer beats a layered utility such as Tailwind's `truncate` and
 * `whitespace-nowrap`, whatever the rule's specificity (`DESIGN.md`, "The document sets the style of wrapping and
 * never the mode"). The style of wrapping (`text-wrap-style`) leaves the mode alone and is never listed.
 *
 * The tests below call it with the text of `SpecimenDocument.astro` and with sheets that are wrong in one way each.
 *
 * @param source - The text of a document: its `<style>` blocks are read, its comments are not.
 * @returns One line, `property: value`, for each declaration that sets the mode of wrapping.
 *
 * @example
 * ```ts
 * wrapModesIn('<style>:where(p) { text-wrap: pretty; }</style>') // => ['text-wrap: pretty']
 * ```
 */
function wrapModesIn(source: string): string[] {
  const sheets = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)].map(
    (block) => (block[1] ?? '').replaceAll(/\/\*[\s\S]*?\*\//gu, ''),
  )
  // A declaration starts after a brace, a semicolon or the start of a line; `text-wrap-style` never matches the names
  return sheets.flatMap((sheet) =>
    [
      ...sheet.matchAll(
        /(?:^|[{;])\s*(text-wrap|text-wrap-mode|white-space)\s*:\s*([^;}]+)/gmu,
      ),
    ].map((match) => `${match[1] ?? ''}: ${(match[2] ?? '').trim()}`),
  )
}

test('the specimen document writes the style of wrapping and never the mode, so that no truncate or whitespace-nowrap of a specimen is undone', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const modes = wrapModesIn(document)

  // Assert
  expect(modes).toEqual([])
})

test('names the text-wrap shorthand, text-wrap-mode and white-space of a style sheet, and passes text-wrap-style and a comment that names them', () => {
  // Arrange
  const shorthand = '<style>:where(p, li) { text-wrap: pretty; }</style>'
  const mode = '<style>:where(td) { text-wrap-mode: wrap }</style>'
  const whiteSpace = '<style>p { color: red; white-space: normal; }</style>'
  const styleOnly =
    '<style>:where(h1) { text-wrap-style: balance; } :where(p) { text-wrap-style: pretty }</style>'
  const comment =
    '<style>/* never `text-wrap: pretty` or `white-space: normal` */ p { color: red; }</style>'

  // Act
  const found = {
    shorthand: wrapModesIn(shorthand),
    mode: wrapModesIn(mode),
    whiteSpace: wrapModesIn(whiteSpace),
    styleOnly: wrapModesIn(styleOnly),
    comment: wrapModesIn(comment),
  }

  // Assert
  expect(found).toEqual({
    shorthand: ['text-wrap: pretty'],
    mode: ['text-wrap-mode: wrap'],
    whiteSpace: ['white-space: normal'],
    styleOnly: [],
    comment: [],
  })
})

/**
 * Finds the rules of a document's style sheets that set a `max-width`, so that no rule of the document narrows or widens
 * a box that is not the specimen's own introduction (`DESIGN.md`, "A static specimen opens at the top of its window, and
 * an introduction stops at 38rem"). A rule once read `:where(h1 + p)` and reached the paragraph after any first-level
 * heading, the heading of a drawn sample (a shop's hero, an article's byline) as well as the specimen's own title: 14
 * paragraphs of samples changed or lost the measure that their specimen gave them, and 6 introductions that set a
 * narrower one were widened.
 *
 * The tests below call it with the text of `SpecimenDocument.astro` and with sheets that are wrong in one way each.
 *
 * @param source - The text of a document: its `<style>` blocks are read, its comments are not.
 * @returns One line, `selector: value`, for each rule that sets a `max-width`; a rule inside an `@layer` block is read as
 * the rule it holds, and its selector's spaces are one space each.
 *
 * @example
 * ```ts
 * maxWidthRulesIn('<style>@layer base { :where(h1 + p) { max-width: 38rem; } }</style>') // => [':where(h1 + p): 38rem']
 * ```
 */
function maxWidthRulesIn(source: string): string[] {
  const sheets = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)].map(
    (block) => (block[1] ?? '').replaceAll(/\/\*[\s\S]*?\*\//gu, ''),
  )
  // A rule is the innermost braces: the selector is the text between the brace before it and its own
  return sheets.flatMap((sheet) =>
    [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].flatMap((rule) => {
      const width = /(?:^|;)\s*max-width\s*:\s*([^;}]+)/u.exec(rule[2] ?? '')
      return width === null
        ? []
        : [
            `${(rule[1] ?? '').replaceAll(/\s+/gu, ' ').trim()}: ${(width[1] ?? '').trim()}`,
          ]
    }),
  )
}

test('the specimen document sets a max-width on the specimen introduction, the waiting text and its picture, and on nothing else, so that no drawn sample changes its measure', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const rules = maxWidthRulesIn(document)

  // Assert
  expect(rules).toEqual([
    ':where([data-specimen-intro], .static-specimen .sp > h1 + .lead): 38rem',
    '.specimen-waiting p: 60ch',
    '.specimen-waiting img: 100%',
  ])
})

test('names a document rule that sets a max-width on any paragraph that follows a heading, and passes a comment that names one and a rule that sets another property', () => {
  // Arrange
  const afterAnyHeading = '<style>:where(h1 + p) { max-width: 38rem; }</style>'
  const insideALayer =
    '<style>@layer base { :where(h1 + p) { color: red; max-width: 38rem } }</style>'
  const everyParagraph = '<style>p { max-width: 60ch; }</style>'
  const commentedOut =
    '<style>/* :where(h1 + p) { max-width: 38rem; } */ p { color: red; }</style>'
  const otherProperty =
    '<style>:where(h1 + p) { min-width: 0; line-height: 1.5; }</style>'

  // Act
  const found = {
    afterAnyHeading: maxWidthRulesIn(afterAnyHeading),
    insideALayer: maxWidthRulesIn(insideALayer),
    everyParagraph: maxWidthRulesIn(everyParagraph),
    commentedOut: maxWidthRulesIn(commentedOut),
    otherProperty: maxWidthRulesIn(otherProperty),
  }

  // Assert
  expect(found).toEqual({
    afterAnyHeading: [':where(h1 + p): 38rem'],
    insideALayer: [':where(h1 + p): 38rem'],
    everyParagraph: ['p: 60ch'],
    commentedOut: [],
    otherProperty: [],
  })
})
