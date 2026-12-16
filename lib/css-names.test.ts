import { expect, test } from 'vitest'

import { cssNamesIn, cssNamesOf, readCssNames } from './css-names.ts'

test("reads a property's, a descriptor's and a media feature's name as CSS's own, and the keywords and function names their values reach through the types they name", () => {
  // Arrange
  const definitions = {
    properties: [
      { name: 'word-break', syntax: 'normal | break-all | keep-all' },
      { name: 'animation-timing-function', syntax: '<easing-function>#' },
      { name: 'color', syntax: '<color>' },
      { name: '-webkit-line-clamp', syntax: 'none | <integer>' },
    ],
    atrules: [
      {
        name: '@media',
        descriptors: [
          {
            name: 'prefers-reduced-motion',
            syntax: 'no-preference | reduce',
          },
        ],
      },
      {
        name: '@font-face',
        descriptors: [{ name: 'font-display', syntax: 'auto | block | swap' }],
      },
    ],
    types: [
      {
        name: 'easing-function',
        syntax: 'linear | ease-in-out | <cubic-bezier()>',
      },
      { name: 'unused-type', syntax: 'never-reached' },
    ],
    functions: [
      {
        name: 'cubic-bezier()',
        syntax: 'cubic-bezier( [ <number [0,1]>, <number> ]#{2} )',
      },
    ],
    selectors: [{ name: ':focus-visible' }, { name: ':hover' }],
  }

  // Act
  const names = cssNamesOf(definitions)

  // Assert
  expect([...names.names].toSorted()).toEqual([
    'animation-timing-function',
    'font-display',
    'prefers-reduced-motion',
    'word-break',
  ])
  expect([...names.valueWords].toSorted()).toEqual([
    'break-all',
    'cubic-bezier',
    'ease-in-out',
    'keep-all',
    'no-preference',
  ])
  expect([...names.signedNames].toSorted()).toEqual([
    ':focus-visible',
    '@font-face',
  ])
})

test('refuses data that lacks one of the lists the names are read from, so that a changed package fails here and not on a page', () => {
  // Arrange
  const withoutDescriptors = {
    properties: [],
    atrules: [{ name: '@media' }],
    types: [],
    functions: [],
  }

  // Act
  const read = (): unknown => cssNamesOf(withoutDescriptors)

  // Assert
  expect(read).toThrow()
})

test("holds every name the pages of #1072 broke, from the package's own data: keep-all of word-break, view-transition-name, prefers-reduced-motion, font-display and cubic-bezier, and no ordinary word like signed-in", () => {
  // Arrange
  const names = readCssNames()

  // Act
  const kinds = [
    'keep-all',
    'view-transition-name',
    'prefers-reduced-motion',
    'font-display',
    'cubic-bezier',
    'full-width',
    'signed-in',
  ].map((word) =>
    names.names.has(word)
      ? 'name'
      : names.valueWords.has(word)
        ? 'value'
        : 'none',
  )

  // Assert
  expect(kinds).toEqual([
    'value',
    'name',
    'name',
    'name',
    'value',
    'value',
    'none',
  ])
})

test('finds a property, a keyword and a function wherever a sentence writes them, as the complete source names them (#1072)', () => {
  // Arrange
  const names = readCssNames()
  const sentences = [
    'how view-transition-name puts an element in a snapshot',
    'the normal, break-all and keep-all values',
    'each curve named by the cubic-bezier it runs',
  ]

  // Act
  const found = sentences.map((sentence) =>
    cssNamesIn(sentence, sentence, names),
  )

  // Assert
  expect(found).toEqual([
    ['view-transition-name'],
    ['break-all', 'keep-all'],
    ['cubic-bezier'],
  ])
})

test('finds a selector and an at-rule written with their sign, alone or on an element, and leaves the same words with no sign', () => {
  // Arrange
  const names = readCssNames()
  const signed = 'the :focus-visible rule and the @font-face rule'
  const onAnElement = 'Style button:focus-visible with a ring.'
  const bare = 'the focus visible criterion and a font face'

  // Act
  const found = [
    cssNamesIn(signed, signed, names),
    cssNamesIn(onAnElement, onAnElement, names),
    cssNamesIn(bare, bare, names),
  ]

  // Assert
  expect(found).toEqual([
    [':focus-visible', '@font-face'],
    [':focus-visible'],
    [],
  ])
})

test('finds a word that English writes too only where its sentence speaks of CSS: it names a property or says CSS, a value, a keyword or a function', () => {
  // Arrange
  const names = readCssNames()
  const english = 'Each choice is a full-width row at least 44 px tall.'
  const css = 'the uppercase and full-width values of text-transform'

  // Act
  const found = [
    cssNamesIn(english, english, names),
    cssNamesIn(css, css, names),
    cssNamesIn(
      'sans-serif faces',
      'Counter (typography) sans-serif faces',
      names,
    ),
    cssNamesIn(
      'the generic sans-serif',
      'font-family CSS property: the generic sans-serif',
      names,
    ),
    cssNamesIn(
      'Values such as sans-serif',
      'Values such as sans-serif name a family',
      names,
    ),
    cssNamesIn('a sans-serif font', 'a sans-serif font for the body', names),
  ]

  // Assert
  expect(found).toEqual([
    [],
    ['full-width', 'text-transform'],
    [],
    ['sans-serif'],
    ['sans-serif'],
    [],
  ])
})

test('leaves an ordinary hyphenated word and a name in a path, an address or an id as words', () => {
  // Arrange
  const names = readCssNames()
  const sentence =
    'A signed-in reader opens /docs/word-break, https://example.com/keep-all and #view-transition-name.'

  // Act
  const found = cssNamesIn(sentence, sentence, names)

  // Assert
  expect(found).toEqual([])
})
