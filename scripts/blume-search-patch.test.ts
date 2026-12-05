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

test("Blume's search tokenizer for a site with no locale drops the little words of English, indexes each English word whole with its plural folded, and indexes runs of Han, Hiragana and Katakana as pairs of characters and each Han character alone", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const body = LATIN_TOKENIZER.exec(code)?.groups?.body ?? ''
  const marks = {
    dropsLittleWords: body.includes('STOP_WORDS.has(piece)'),
    foldsPlurals: body.includes('foldPlural(piece)'),
    marksWholeWords: body.includes('`${word}${WORD_END}`'),
    leavesTheTypedWordOpen: body.includes(
      'property === undefined && position === pieces.length - 1',
    ),
    pairsOfRuns:
      body.includes('text.matchAll(CJK_RUN)') &&
      body.includes('addBigrams(run, tokens)'),
    eachHanCharacter: body.includes('text.matchAll(HAN_CHARACTER)'),
  }

  // Assert
  expect(marks).toEqual({
    dropsLittleWords: true,
    foldsPlurals: true,
    marksWholeWords: true,
    leavesTheTypedWordOpen: true,
    pairsOfRuns: true,
    eachHanCharacter: true,
  })
})

test("Blume's search keeps the Japanese keywords of a page in a field of their own, searched with the same weight as the Latin ones, and keeps each of the two as one string, so that Orama scores the whole list and not its last keyword", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const marks = {
    schemaHasField: code.includes('keywordsCjk: "string",'),
    schemaKeepsKeywordsWhole: code.includes('  keywords: "string",'),
    boostMatchesKeywords: code.includes(
      'const BOOST = { description: 2, keywords: 3, keywordsCjk: 3, title: 3 };',
    ),
    rowsSplitKeywords: code.includes('...splitKeywords(doc.keywords)'),
    latinKeywordsJoined: code.includes(
      'keywords: keywords.filter((keyword) => !CJK_KEYWORD.test(keyword)).join(" "),',
    ),
    japaneseKeywordsJoined: code.includes(
      'keywordsCjk: keywords.filter((keyword) => CJK_KEYWORD.test(keyword)).join(" "),',
    ),
    queryReadsField: code.includes(
      'properties: ["title", "keywords", "keywordsCjk", "description", "content"]',
    ),
  }

  // Assert
  expect(marks).toEqual({
    schemaHasField: true,
    schemaKeepsKeywordsWhole: true,
    boostMatchesKeywords: true,
    rowsSplitKeywords: true,
    latinKeywordsJoined: true,
    japaneseKeywordsJoined: true,
    queryReadsField: true,
  })
})

test("Blume's search ranks the matches again by the share of the question's weight each page holds, a term weighing what BM25 gives it for its rarity in the index, from the terms the search recorded when it built the index", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const marks = {
    recordsTermsOfPages: code.includes(
      'pageTerms.set(db, termsOfPages(db, rows));',
    ),
    ranksAgain: code.includes('return rerankByCoverage(db, term, hits)'),
    pullsAWidePool: code.includes('limit: Math.max(limit, RERANK_POOL)'),
    weighsATermByItsRarity: code.includes(
      'Math.log(1 + (pages.size - count + 0.5) / (count + 0.5))',
    ),
    dividesByTheWholeWeight: code.includes('heldWeight / totalWeight'),
  }

  // Assert
  expect(marks).toEqual({
    recordsTermsOfPages: true,
    ranksAgain: true,
    pullsAWidePool: true,
    weighsATermByItsRarity: true,
    dividesByTheWholeWeight: true,
  })
})

test("Blume's search lets the length of a field count at 0.25 against a page, where Orama's default is 0.75", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const marks = {
    setsTheLength: code.includes('const LENGTH_NORMALIZATION = 0.25;'),
    handsItToOrama: code.includes('relevance: { b: LENGTH_NORMALIZATION },'),
  }

  // Assert
  expect(marks).toEqual({ setsTheLength: true, handsItToOrama: true })
})
