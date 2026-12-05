import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** Where the installed Blume's search index is built and queried, which a reader's browser runs. */
const BLUME_SEARCH_INDEX = new URL(
  '../node_modules/blume/src/search/orama-index.ts',
  import.meta.url,
)

/** The statement of the tokenizer for an index with no locale, down to its closing brace. */
const LATIN_TOKENIZER =
  /const latinTokenizer = \(\): Tokenizer => \(\{(?<body>[\s\S]*?)\n\}\);/u

test("Blume's search tokenizer for a site with no locale drops the little words of English and indexes runs of Han, Hiragana and Katakana as pairs of characters and each Han character alone", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const body = LATIN_TOKENIZER.exec(code)?.groups?.body ?? ''
  const marks = {
    dropsLittleWords: body.includes('STOP_WORDS.has(word)'),
    pairsOfRuns:
      body.includes('text.matchAll(CJK_RUN)') &&
      body.includes('addBigrams(run, tokens)'),
    eachHanCharacter: body.includes('text.matchAll(HAN_CHARACTER)'),
  }

  // Assert
  expect(marks).toEqual({
    dropsLittleWords: true,
    pairsOfRuns: true,
    eachHanCharacter: true,
  })
})

test("Blume's search keeps the Japanese keywords of a page in a field of their own, searched with the same weight as the Latin ones, so that they do not lengthen the field of the Latin keywords", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const marks = {
    schemaHasField: code.includes('keywordsCjk: "string[]"'),
    boostMatchesKeywords: code.includes(
      'const BOOST = { description: 2, keywords: 3, keywordsCjk: 3, title: 3 };',
    ),
    rowsSplitKeywords: code.includes('...splitKeywords(doc.keywords)'),
    queryReadsField: code.includes(
      'properties: ["title", "keywords", "keywordsCjk", "description", "content"]',
    ),
  }

  // Assert
  expect(marks).toEqual({
    schemaHasField: true,
    boostMatchesKeywords: true,
    rowsSplitKeywords: true,
    queryReadsField: true,
  })
})
