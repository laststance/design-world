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
 * Tells which of the two rules of the specimen document that keep the line of an inline code from growing a pixel on
 * the runner a document holds: every `code` that is not in a `pre` has a line height of `1`, and a `code.whole` hangs
 * from the top of its line and keeps the line's height (`DESIGN.md`, "An inline `code` has a line height under its
 * line's, and the document gives it one").
 *
 * The tests below call it with the text of `SpecimenDocument.astro` and with a document that has neither rule.
 *
 * @param source - The text of a document: its `<style>` blocks are read, its comments are not.
 * @returns Whether each rule stands in the document's style sheets.
 *
 * @example
 * ```ts
 * codeRulesIn('<style>:where(:not(pre, div, section) > code) { line-height: 1; }</style>') // => { codeLineHeight: true, wholeCodeAtTop: false }
 * ```
 */
function codeRulesIn(source: string): {
  codeLineHeight: boolean
  wholeCodeAtTop: boolean
} {
  const sheets = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)]
    .map((block) => (block[1] ?? '').replaceAll(/\/\*[\s\S]*?\*\//gu, ''))
    .join('\n')
  return {
    codeLineHeight:
      /:where\(:not\(pre, div, section\) > code\)\s*\{\s*line-height:\s*1;\s*\}/u.test(
        sheets,
      ),
    wholeCodeAtTop:
      /\.static-specimen code\.whole\s*\{\s*vertical-align:\s*top;\s*line-height:\s*inherit;\s*\}/u.test(
        sheets,
      ),
  }
}

test('the specimen document gives a code outside a pre a line height of 1 and hangs a whole code from the top of its line, so that no mono word grows its line a pixel on the runner', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const rules = codeRulesIn(document)

  // Assert
  expect(rules).toEqual({ codeLineHeight: true, wholeCodeAtTop: true })
})

test('names a document that has no line height for the code and no top alignment for the whole code, and passes one that has both', () => {
  // Arrange
  const neither = '<style>code { color: red; }</style>'
  const commentedOut =
    '<style>/* :where(:not(pre, div, section) > code) { line-height: 1; } */ p { color: red; }</style>'
  const both =
    '<style>:where(:not(pre, div, section) > code) { line-height: 1; } .static-specimen code.whole { vertical-align: top; line-height: inherit; }</style>'

  // Act
  const found = {
    neither: codeRulesIn(neither),
    commentedOut: codeRulesIn(commentedOut),
    both: codeRulesIn(both),
  }

  // Assert
  expect(found).toEqual({
    neither: { codeLineHeight: false, wholeCodeAtTop: false },
    commentedOut: { codeLineHeight: false, wholeCodeAtTop: false },
    both: { codeLineHeight: true, wholeCodeAtTop: true },
  })
})
