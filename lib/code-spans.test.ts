import { expect, test } from 'vitest'

import {
  bindCodePunctuationInMdx,
  codeSpansOf,
  holdSiteFigures,
  namePiecesOf,
  proseRunsOf,
  wholeWordRunsOf,
} from './code-spans.ts'

test('draws each name between backticks as code and keeps the words around it plain, so that a CSS name never breaks at its hyphen', () => {
  // Arrange
  const sentence =
    'Choose `ease-in` for the first curve and `ease-out` for the second.'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([
    { text: 'Choose ', isCode: false },
    { text: 'ease-in', isCode: true },
    { text: ' for the first curve and ', isCode: false },
    { text: 'ease-out', isCode: true },
    { text: ' for the second.', isCode: false },
  ])
})

test('gives a sentence with no backtick as one plain run, so that every existing entry reads as it did', () => {
  // Arrange
  const sentence = 'the names of the curves and the numbers each one gives'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([{ text: sentence, isCode: false }])
})

test('leaves no empty run when a sentence starts or ends with a name, and keeps a function name with its brackets whole', () => {
  // Arrange
  const sentence = '`cubic-bezier()` is the last word of `linear`'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([
    { text: 'cubic-bezier()', isCode: true },
    { text: ' is the last word of ', isCode: false },
    { text: 'linear', isCode: true },
  ])
})

test('reads a lone backtick as a plain character, so that an unclosed quote never swallows the rest of a sentence', () => {
  // Arrange
  const sentence = 'a `broken name and more words'

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([{ text: sentence, isCode: false }])
})

test('gives no run for an empty sentence', () => {
  // Arrange
  const sentence = ''

  // Act
  const spans = codeSpansOf(sentence)

  // Assert
  expect(spans).toEqual([])
})

test('keeps figures attached to their units with no-break spaces in rendered prose', () => {
  // Arrange
  const sentence =
    'Use a target of 44 by 44 px, a 200 ms fade, and at least 4.5 to 1 contrast at 100 percent.'

  // Act
  const held = holdSiteFigures(sentence)

  // Assert
  expect(held).toBe(
    'Use a target of 44 by 44\u00a0px, a 200\u00a0ms fade, and at least 4.5\u00a0to\u00a01 contrast at 100\u00a0percent.',
  )
})

test('turns plain CSS and ARIA hyphenated names into code runs with attached punctuation and leaves ordinary compounds and URLs plain', () => {
  // Arrange
  const sentence =
    'Change justify-content, break-after or break-inside, and set aria-current="page". Keep scroll-linked and https://example.com/justify-content plain, with a 44 px target.'

  // Act
  const runs = proseRunsOf(sentence)

  // Assert
  expect(runs).toEqual([
    { text: 'Change ', isCode: false },
    { text: 'justify-content', isCode: true, punctuation: ',' },
    { text: ' ', isCode: false },
    { text: 'break-after', isCode: true },
    { text: ' or ', isCode: false },
    { text: 'break-inside', isCode: true, punctuation: ',' },
    { text: ' and set ', isCode: false },
    { text: 'aria-current="page"', isCode: true, punctuation: '.' },
    {
      text: ' Keep scroll-linked and https://example.com/justify-content plain, with a 44\u00a0px target.',
      isCode: false,
    },
  ])
})

test('binds compiled MDX inline code spans to trailing punctuation without altering code blocks or plain text', () => {
  // Arrange
  const compiled = [
    'import { jsx as _jsx, jsxs as _jsxs } from "astro/jsx-runtime";',
    '_jsxs(_components.p, { children: [',
    '  "Reviews: ",',
    '  _jsx(_components.code, { children: "/design-review" }),',
    '  ", ",',
    '  _jsx(_components.code, { children: "/make-interfaces-feel-better" }),',
    '  "."',
    '] });',
  ].join('\n')

  // Act
  const rewritten = bindCodePunctuationInMdx(compiled)

  // Assert
  expect(rewritten).toBe(
    [
      'import { jsx as _jsx, jsxs as _jsxs } from "astro/jsx-runtime";',
      '_jsxs(_components.p, { children: [',
      '  "Reviews: ",',
      '  _jsxs("span", { class: "code-punct", children: [_jsx(_components.code, { children: "/design-review" }), ","] }), " ",',
      '  _jsxs("span", { class: "code-punct", children: [_jsx(_components.code, { children: "/make-interfaces-feel-better" }), "."] })',
      '] });',
    ].join('\n'),
  )
})

test('cuts a source title that is one long name of code after each of its marks, so that a phone breaks the API name there and never inside a word (#1089)', () => {
  // Arrange
  const title =
    'ornament(visibility:attachmentAnchor:contentAlignment:ornament:)'

  // Act
  const pieces = namePiecesOf(title)

  // Assert
  expect(pieces).toEqual([
    { text: 'ornament(', mayBreakBefore: false },
    { text: 'visibility:', mayBreakBefore: true },
    { text: 'attachmentAnchor:', mayBreakBefore: true },
    { text: 'contentAlignment:', mayBreakBefore: true },
    { text: 'ornament:)', mayBreakBefore: true },
  ])
  expect(pieces.map((piece) => piece.text).join('')).toBe(title)
})

test('leaves a title of words (a version number among them) and a word with no mark of code as one piece, so that only a name of code gains places to break', () => {
  // Arrange
  const titles = [
    'Understanding Success Criterion 2.3.3: Animation from Interactions',
    'Sans-serif',
    'word-break CSS property',
  ]

  // Act
  const pieces = titles.map((title) => namePiecesOf(title))

  // Assert
  expect(pieces).toEqual([
    [
      {
        text: 'Understanding Success Criterion 2.3.3: Animation from Interactions',
        mayBreakBefore: false,
      },
    ],
    [{ text: 'Sans-serif', mayBreakBefore: false }],
    [{ text: 'word-break CSS property', mayBreakBefore: false }],
  ])
})

test('breaks a member name after its dot and keeps its closing brackets with the last word', () => {
  // Arrange
  const title = 'Element.scrollIntoView()'

  // Act
  const pieces = namePiecesOf(title)

  // Assert
  expect(pieces).toEqual([
    { text: 'Element.', mayBreakBefore: false },
    { text: 'scrollIntoView()', mayBreakBefore: true },
  ])
})

test('keeps a leading mark with the word after it, so that a pseudo-class or a pseudo-element of a title never breaks after its colon', () => {
  // Arrange
  const titles = [
    ':picture-in-picture',
    '::backdrop',
    'HTMLElement::scrollIntoView()',
  ]

  // Act
  const pieces = titles.map((title) => namePiecesOf(title))

  // Assert
  expect(pieces).toEqual([
    [{ text: ':picture-in-picture', mayBreakBefore: false }],
    [{ text: '::backdrop', mayBreakBefore: false }],
    [
      { text: 'HTMLElement::', mayBreakBefore: false },
      { text: 'scrollIntoView()', mayBreakBefore: true },
    ],
  ])
})

test('keeps a quotation mark before and after a name in code with it, so that no line ends on the mark or begins with it (nsw-dr-1)', () => {
  // Arrange
  const sentence =
    'the heading "`offset-path`" and the entry "aria-atomic", the attribute'

  // Act
  const runs = proseRunsOf(sentence)

  // Assert
  expect(runs).toEqual([
    { text: 'the heading ', isCode: false },
    { text: 'offset-path', isCode: true, punctuation: '"', opening: '"' },
    { text: ' and the entry ', isCode: false },
    { text: 'aria-atomic', isCode: true, punctuation: '",', opening: '"' },
    { text: ' the attribute', isCode: false },
  ])
})

test('cuts a definition into its words and its words joined by hyphens, so that a list of entries keeps prefers-reduced-motion whole on a phone (#1106)', () => {
  // Arrange
  const definition =
    'Reduced motion is a user setting, read by a page through the prefers-reduced-motion media feature, that asks for less non-essential animation.'

  // Act
  const runs = wholeWordRunsOf(definition)

  // Assert
  expect(runs).toEqual([
    {
      text: 'Reduced motion is a user setting, read by a page through the ',
      isWhole: false,
    },
    { text: 'prefers-reduced-motion', isWhole: true },
    { text: ' media feature, that asks for less ', isWhole: false },
    { text: 'non-essential', isWhole: true },
    { text: ' animation.', isWhole: false },
  ])
})

test('keeps every mark that touches a word joined by hyphens in its run, the colon of a pseudo-class, an equals sign and a full stop, and leaves a definition with no such word as one run', () => {
  // Arrange
  const definitions = [
    ':focus-visible shows a focus ring only when the keyboard moved the focus.',
    'The tag sets width=device-width, as a phone needs.',
    'A ring drawn in outline-color.',
    'A small label that counts what waits.',
  ]

  // Act
  const runs = definitions.map((definition) => wholeWordRunsOf(definition))

  // Assert
  expect(runs).toEqual([
    [
      { text: ':focus-visible', isWhole: true },
      {
        text: ' shows a focus ring only when the keyboard moved the focus.',
        isWhole: false,
      },
    ],
    [
      { text: 'The tag sets ', isWhole: false },
      { text: 'width=device-width,', isWhole: true },
      { text: ' as a phone needs.', isWhole: false },
    ],
    [
      { text: 'A ring drawn in ', isWhole: false },
      { text: 'outline-color.', isWhole: true },
    ],
    [{ text: 'A small label that counts what waits.', isWhole: false }],
  ])
})
