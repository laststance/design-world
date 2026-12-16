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
        descriptors: [
          { name: 'font-display', syntax: 'auto | block | swap' },
        ],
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
        syntax: "cubic-bezier( [ <number [0,1]>, <number> ]#{2} )",
      },
    ],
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

test('finds a property wherever a sentence writes it, and a keyword only where the sentence speaks of CSS', () => {
  // Arrange
  const names = readCssNames()
  const lookFor = 'the normal, break-all and keep-all values'

  // Act
  const found = [
    cssNamesIn(
      'how view-transition-name puts an element in a snapshot',
      'how view-transition-name puts an element in a snapshot',
      names,
    ),
    cssNamesIn(lookFor, `word-break CSS property ${lookFor}`, names),
    cssNamesIn('tabular-nums, for digits', 'font-variant-numeric', names),
    cssNamesIn('the cubic-bezier curve', 'the cubic-bezier curve', names),
  ]

  // Assert
  expect(found).toEqual([
    ['view-transition-name'],
    ['break-all', 'keep-all'],
    ['tabular-nums'],
    [],
  ])
})

test('leaves an English word that a CSS value also takes, an ordinary hyphenated word, and a name of a path, an address or a selector as words', () => {
  // Arrange
  const names = readCssNames()
  const sentences = [
    'Each choice is a full-width row at least 44 px tall.',
    'In right-to-left text the chevron points left.',
    'comparing sans-serif faces and noting which suit signs',
    'A signed-in reader sees the long cross-fade example.',
    'the :focus-visible rule, the @font-face rule and /docs/word-break',
  ]

  // Act
  const found = sentences.flatMap((sentence) =>
    cssNamesIn(sentence, sentence, names),
  )

  // Assert
  expect(found).toEqual([])
})
