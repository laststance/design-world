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
 * Tells whether a document holds the rule that keeps the line of an inline code from growing a pixel on the runner:
 * every `code` that is not in a `pre`, a `div` or a `section` and has no `leading-*` class and is no `code.whole` has a line height of `1`
 * (`DESIGN.md`, "An inline `code` has a line height under its line's, and the document gives it one").
 *
 * The tests below call it with the text of `SpecimenDocument.astro` and with documents that lack the rule.
 *
 * @param source - The text of a document: its `<style>` blocks are read, its comments are not.
 * @returns Whether the rule stands in the document's style sheets.
 *
 * @example
 * ```ts
 * hasCodeLineHeightRule("<style>:where(:not(pre, div, section) > code:not([class*='leading-'], .whole)) { line-height: 1; }</style>") // => true
 * ```
 */
function hasCodeLineHeightRule(source: string): boolean {
  const sheets = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)]
    .map((block) => (block[1] ?? '').replaceAll(/\/\*[\s\S]*?\*\//gu, ''))
    .join('\n')
  return /:where\(:not\(pre, div, section\) > code:not\(\[class\*=["']leading-["']\], \.whole\)\)\s*\{\s*line-height:\s*1;\s*\}/u.test(
    sheets,
  )
}

test('the specimen document gives a code outside a pre, a div and a section, and with no leading class, a line height of 1, so that no mono word grows its line a pixel on the runner', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const hasRule = hasCodeLineHeightRule(document)

  // Assert
  expect(hasRule).toBe(true)
})

test('names a document that has no line height for the code, a rule that a comment holds and a rule for every code, and passes the one that skips a pre, a div, a section and a leading class', () => {
  // Arrange
  const neither = '<style>code { color: red; }</style>'
  const commentedOut =
    "<style>/* :where(:not(pre, div, section) > code:not([class*='leading-'], .whole)) { line-height: 1; } */ p { color: red; }</style>"
  const forEveryCode = '<style>:where(code) { line-height: 1; }</style>'
  const intended =
    "<style>:where(:not(pre, div, section) > code:not([class*='leading-'], .whole)) { line-height: 1; }</style>"

  // Act
  const found = {
    neither: hasCodeLineHeightRule(neither),
    commentedOut: hasCodeLineHeightRule(commentedOut),
    forEveryCode: hasCodeLineHeightRule(forEveryCode),
    intended: hasCodeLineHeightRule(intended),
  }

  // Assert
  expect(found).toEqual({
    neither: false,
    commentedOut: false,
    forEveryCode: false,
    intended: true,
  })
})

/**
 * Lists the rules of a document's style sheets that set a line height, each as `selector: value`. A rule of the document
 * with no layer beats every utility of Tailwind (`leading-*`, and the line height inside `text-xs`), so each one that
 * sets a line height is a decision about every element it reaches (`DESIGN.md`, "An inline `code` has a line height under
 * its line's, and the document gives it one"): the test below holds the list.
 *
 * @param source - The text of a document: its `<style>` blocks are read, its comments are not.
 * @returns One line for each rule that sets a line height, in the order of the document.
 *
 * @example
 * ```ts
 * lineHeightRulesIn('<style>.a, .b { color: red; line-height: 1.5; }</style>') // => ['.a, .b: 1.5']
 * ```
 */
function lineHeightRulesIn(source: string): string[] {
  const sheets = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)]
    .map((block) => (block[1] ?? '').replaceAll(/\/\*[\s\S]*?\*\//gu, ''))
    .join('\n')
  // The innermost rules: a selector, then a block with no brace in it
  return [...sheets.matchAll(/([^{}]+)\{([^{}]*)\}/gu)].flatMap((rule) => {
    const value = /(?:^|[\s;])line-height\s*:\s*([^;}]+)/u.exec(rule[2] ?? '')
    return value === null
      ? []
      : [
          `${(rule[1] ?? '').trim().replaceAll(/\s+/gu, ' ')}: ${(value[1] ?? '').trim()}`,
        ]
  })
}

test('the specimen document sets a line height only on the page, the waiting text and the code, so that no rule of no layer overrides the leading or the text size of another element', () => {
  // Arrange
  const document = readFileSync('specimens/SpecimenDocument.astro', 'utf8')

  // Act
  const rules = lineHeightRulesIn(document)

  // Assert
  expect(rules).toEqual([
    '.static-specimen: 1.5',
    ":where(:not(pre, div, section) > code:not([class*='leading-'], .whole)): 1",
    '.specimen-waiting: 1.5',
  ])
})

test('lists the rules that set a line height, and none for a custom property of one or for a comment', () => {
  // Arrange
  const sheet =
    '<style>:root { --text-xs--line-height: 1.2; } /* p { line-height: 9; } */ .a, .b { color: red; line-height: 1.5; } @media (min-width: 640px) { li { line-height: 2 } } span { color: red }</style>'

  // Act
  const rules = lineHeightRulesIn(sheet)

  // Assert
  expect(rules).toEqual(['.a, .b: 1.5', 'li: 2'])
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
