import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** Where the installed Blume's search index is built and queried, which a reader's browser runs. */
const BLUME_SEARCH_INDEX = new URL(
  '../../node_modules/blume/src/search/orama-index.ts',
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
    marksWholeWords:
      code.includes('tokens.add(wordTerm(word, isTyped));') &&
      code.includes('isTyped ? word : `${word}${WORD_END}`;'),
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
    recordsTermsOfPages:
      code.includes('const { full, head } = termsOfPages(db, rows);') &&
      code.includes('pageTerms.set(db, full);'),
    ranksAgain: code.includes('return rerankByCoverage(db, term, hits)'),
    pullsAWidePool: code.includes('limit: Math.max(limit, RERANK_POOL)'),
    weighsATermByItsRarity: code.includes(
      'Math.log(1 + (pages.size - count + 0.5) / (count + 0.5))',
    ),
    dividesByTheWholeWeight: code.includes('heldWeight / totalWeight'),
    raisesTheShareToAPower: code.includes(
      '(heldWeight / totalWeight) ** COVERAGE_POWER',
    ),
    squaresTheShare: code.includes('const COVERAGE_POWER = 2;'),
    putsTheNamedPageFirst:
      code.includes('nameOf(hit.document.title) === asked') &&
      code.includes('if (isNamed(hit)) {\n      return 3;') &&
      code.includes(
        '(standing.get(b)?.tier ?? 0) - (standing.get(a)?.tier ?? 0)',
      ),
    foldsNamesLikeWords: code.includes(
      '.map((word) => foldSpelling(foldPlural(word)))',
    ),
  }

  // Assert
  expect(marks).toEqual({
    recordsTermsOfPages: true,
    ranksAgain: true,
    pullsAWidePool: true,
    weighsATermByItsRarity: true,
    dividesByTheWholeWeight: true,
    raisesTheShareToAPower: true,
    squaresTheShare: true,
    putsTheNamedPageFirst: true,
    foldsNamesLikeWords: true,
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

/** Where the installed Blume's dialog finds a query in a result's words, to mark them. */
const BLUME_SEARCH_MARKS = new URL(
  '../../node_modules/blume/src/components/layout/search/types.ts',
  import.meta.url,
)

/** The words the index and the dialog's marks both read: the little words, the separator, the plural's fold. */
const BLUME_SEARCH_WORDS = new URL(
  '../../node_modules/blume/src/search/words.ts',
  import.meta.url,
)

test("Blume's search dialog marks a word the way the index matches it: the index and the marks read one list of little words, one separator and one fold of plurals, from a file that imports nothing", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')
  const words = readFileSync(BLUME_SEARCH_WORDS, 'utf8')

  // Act
  const reading = {
    wordsExportTheList: words.includes('export const STOP_WORDS'),
    wordsExportTheSeparator: words.includes('export const LATIN_SEPARATOR'),
    wordsExportTheFold: words.includes('export const foldPlural'),
    wordsImportNothing: !/^import /mu.test(words),
    indexReadsThemFromThere:
      index.includes('} from "./words.ts";') &&
      !index.includes('const STOP_WORDS'),
    marksReadThemFromThere: marks.includes(
      '} from "../../../search/words.ts";',
    ),
    marksDropTheLittleWords: marks.includes(
      'isDroppedLittleWord(piece, pieces)',
    ),
    marksKeepALoneLittleWordAsAStart: words.includes(
      'pieces.at(-1) === piece && pieces.filter(Boolean).length === 1',
    ),
    marksLeaveLittleWordsOfATextUnmarked: marks.includes(
      'STOP_WORDS.has(folded)',
    ),
    indexKeepsALoneLittleWordOfAQuery: index.includes(
      'property === undefined\n          ? isDroppedLittleWord(piece, pieces)',
    ),
    marksLeaveTheTypedWordOpen: marks.includes(
      'isTyped: position === pieces.length - 1',
    ),
    marksFoldPlurals: marks.includes('foldPlural(foldLatin('),
    marksNoLongerSplitOnSpaces: !marks.includes('const queryTokens'),
    windowsEndAtWholeWords:
      marks.includes('while (start < keep && cutsAWord(text, start))') &&
      marks.includes('while (end > keep && cutsAWord(text, end))'),
  }

  // Assert
  expect(reading).toEqual({
    wordsExportTheList: true,
    wordsExportTheSeparator: true,
    wordsExportTheFold: true,
    wordsImportNothing: true,
    indexReadsThemFromThere: true,
    marksReadThemFromThere: true,
    marksDropTheLittleWords: true,
    marksKeepALoneLittleWordAsAStart: true,
    marksLeaveLittleWordsOfATextUnmarked: true,
    indexKeepsALoneLittleWordOfAQuery: true,
    marksLeaveTheTypedWordOpen: true,
    marksFoldPlurals: true,
    marksNoLongerSplitOnSpaces: true,
    windowsEndAtWholeWords: true,
  })
})

/** The installed Blume's search dialog, which the site gives two slots and a mark to. */
const BLUME_SEARCH_DIALOG = new URL(
  '../../node_modules/blume/src/components/layout/Search.astro',
  import.meta.url,
)

test("Blume's search dialog gives a site a slot for a close control, a slot for what it says when a search finds nothing (written the query, in place of the results) and a mark on its key hints", () => {
  // Arrange
  const dialog = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const marks = {
    closeSlot: dialog.includes('<slot name="close" />'),
    missSlot: dialog.includes('<slot name="miss" />'),
    missBox: dialog.includes('data-blume-search-miss\n      hidden\n'),
    missBoxIsAStatus: dialog.includes('role="status"'),
    echoesTheQuery: dialog.includes('"[data-blume-search-miss-query]"'),
    hidesTheResultsOnAMiss: dialog.includes('this.grid.hidden = true;'),
    showsTheMissOnNoHit: dialog.includes(
      'this.showMiss(query, result.suggestion);',
    ),
    clearsTheMissOnEachRender: dialog.includes('this.hideMiss();'),
    keepsBlumesLineWithNoSlot: dialog.includes(
      'if (this.miss.childElementCount === 0) {\n          this.setMessage(this.noResultsMsg);',
    ),
    keyHintsMark: dialog.includes('data-blume-search-hints'),
  }

  // Assert
  expect(marks).toEqual({
    closeSlot: true,
    missSlot: true,
    missBox: true,
    missBoxIsAStatus: true,
    echoesTheQuery: true,
    hidesTheResultsOnAMiss: true,
    showsTheMissOnNoHit: true,
    clearsTheMissOnEachRender: true,
    keepsBlumesLineWithNoSlot: true,
    keyHintsMark: true,
  })
})

/** The installed Blume's bundle that reduces a page to the plain text of the search index. */
const BLUME_PLAIN_TEXT = new URL(
  '../../node_modules/blume/dist/cli/chunk-zfx9pmyc.js',
  import.meta.url,
)

test("Blume's plain text of a page, which the search index and its preview pane hold, ends each block (a heading, a paragraph, a list item) with a line break and keeps a break inside a paragraph as a space", () => {
  // Arrange
  const code = readFileSync(BLUME_PLAIN_TEXT, 'utf8')

  // Act
  const marks = {
    namesTheBlockEnd: code.includes('var BLOCK_END = "\\u2029";'),
    endsAnyBlock: code.includes('out.push(BLOCK_END);'),
    endsAHeading: code.includes(
      'out.push(inner.join("").trimEnd(), BLOCK_END);',
    ),
    keepsTheBreakOfABlock: code.includes(
      'replaceAll(WHITESPACE, (run) => run.includes(BLOCK_END) ? "\\n" : " ")',
    ),
  }

  // Assert
  expect(marks).toEqual({
    namesTheBlockEnd: true,
    endsAnyBlock: true,
    endsAHeading: true,
    keepsTheBreakOfABlock: true,
  })
})

test("Blume's search indexes a word also as the name of each group of words that stand for it, and asks a question typed in Japanese in English as well, from the lists of the file that imports nothing", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const words = readFileSync(BLUME_SEARCH_WORDS, 'utf8')

  // Act
  const reading = {
    wordsExportTheGroups: words.includes('export const SYNONYM_GROUPS'),
    wordsExportTheLookup: words.includes('export const synonymGroupsOf'),
    wordsExportTheVocabulary: words.includes(
      'export const JAPANESE_VOCABULARY',
    ),
    wordsExportTheTranslation: words.includes(
      'export const englishWordsOfJapanese',
    ),
    indexAddsTheGroupNames:
      index.includes('for (const group of synonymGroupsOf(word))') &&
      index.includes('`${SYNONYM_MARK}${group}${WORD_END}`'),
    indexKeepsTheWordItself: index.includes(
      'tokens.add(wordTerm(word, isTyped));',
    ),
    indexTranslatesOnlyAQuery:
      index.includes('if (property === undefined) {') &&
      index.includes('englishWordsOfJapanese(text)'),
  }

  // Assert
  expect(reading).toEqual({
    wordsExportTheGroups: true,
    wordsExportTheLookup: true,
    wordsExportTheVocabulary: true,
    wordsExportTheTranslation: true,
    indexAddsTheGroupNames: true,
    indexKeepsTheWordItself: true,
    indexTranslatesOnlyAQuery: true,
  })
})

test("Blume's search puts a page whose Japanese keyword is the whole question first from a store of the keywords as the page gave them, and counts a word that only the text of a page holds for half in the share of the question's weight", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const words = readFileSync(BLUME_SEARCH_WORDS, 'utf8')

  // Act
  const reading = {
    wordsExportTheNameFold: words.includes('export const japaneseNameOf'),
    indexKeepsTheNamesOfEachPage:
      index.includes('const pageJapaneseNames = new WeakMap') &&
      index.includes(
        'new Set((doc.keywords ?? []).map(japaneseNameOf).filter(Boolean))',
      ),
    indexNamesAPageByAJapaneseKeyword: index.includes(
      'namesOfPages?.get(hit.document.route)?.has(askedInJapanese)',
    ),
    indexKeepsTheHeadTermsOfEachPage:
      index.includes('const pageHeadTerms = new WeakMap') &&
      index.includes('pageHeadTerms.set(db, head);'),
    indexHalvesAWordOfTheTextAlone:
      index.includes('const TEXT_ONLY_SHARE = 0.5;') &&
      index.includes('? TEXT_ONLY_SHARE'),
  }

  // Assert
  expect(reading).toEqual({
    wordsExportTheNameFold: true,
    indexKeepsTheNamesOfEachPage: true,
    indexNamesAPageByAJapaneseKeyword: true,
    indexKeepsTheHeadTermsOfEachPage: true,
    indexHalvesAWordOfTheTextAlone: true,
  })
})

test("Blume's search keeps each word of a synonym group in the form the index folds it to and no little word, so that a group never misses the word it names, and keeps the Japanese vocabulary free of one-character keywords except a few that stand for one thing", async () => {
  // Arrange
  const words: {
    SYNONYM_GROUPS: readonly (readonly string[])[]
    STOP_WORDS: ReadonlySet<string>
    foldPlural: (word: string) => string
    JAPANESE_VOCABULARY: readonly (readonly [string, string])[]
  } = await import(BLUME_SEARCH_WORDS.href)

  // Act
  const wordsThatFoldAway = words.SYNONYM_GROUPS.flat().filter(
    (word) => words.foldPlural(word) !== word,
  )
  const littleWords = words.SYNONYM_GROUPS.flat().filter((word) =>
    words.STOP_WORDS.has(word),
  )
  const groupsWithOneWord = words.SYNONYM_GROUPS.filter(
    (group) => group.length < 2,
  )
  const keywords = words.JAPANESE_VOCABULARY.map(([keyword]) => keyword)
  const oneCharacterKeywords = keywords
    .filter((keyword) => [...keyword].length === 1)
    .toSorted()
  const repeatedKeywords = keywords.filter(
    (keyword, position) => keywords.indexOf(keyword) !== position,
  )

  // Assert
  expect({
    wordsThatFoldAway,
    littleWords,
    groupsWithOneWord,
    oneCharacterKeywords,
    repeatedKeywords,
  }).toEqual({
    wordsThatFoldAway: [],
    littleWords: [],
    groupsWithOneWord: [],
    oneCharacterKeywords: [...'丸枠影絵縁'].toSorted(),
    repeatedKeywords: [],
  })
})

test("Blume's search folds every American spelling that the site's writing rule turns into British to that British spelling, so that a question in either spelling finds the page that holds the other", async () => {
  // Arrange
  const { BRITISH_OF } = await import('../../lib/writing-rules.ts')
  const words: { foldSpelling: (word: string) => string } = await import(
    BLUME_SEARCH_WORDS.href
  )

  // Act
  const notFolded = [...BRITISH_OF].filter(
    ([american, british]) => words.foldSpelling(american) !== british,
  )
  const changesABritishWord = [...BRITISH_OF.values()].filter(
    (british) => words.foldSpelling(british) !== british,
  )

  // Assert
  expect({ notFolded, changesABritishWord }).toEqual({
    notFolded: [],
    changesABritishWord: [],
  })
})

/** Where the installed Blume words its interface: the strings of the search among them. */
const BLUME_UI_STRINGS = new URL(
  '../../node_modules/blume/src/core/i18n-ui.ts',
  import.meta.url,
)

/** The chunk of Blume's command line that holds the same strings as the build reads them. */
const BLUME_CLI_STRINGS = new URL(
  '../../node_modules/blume/dist/cli/chunk-9cegneh7.js',
  import.meta.url,
)

test("Blume's search dialog draws the list that needs no index in the frame it opens in, before the client and the index arrive", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const open = code.slice(
    code.indexOf('async open()'),
    code.indexOf('async load() {'),
  )
  const load = code.slice(
    code.indexOf('async load() {'),
    code.indexOf('async retry() {'),
  )
  const rendersBeforeItWaits =
    load.includes('this.render();') &&
    load.indexOf('this.render();') < load.indexOf('await loadSearchClient()')

  // Assert
  expect({
    rendersBeforeItWaits,
    rendersAgainOnlyForAWordTypedOrAFailure: open.includes(
      'if (!this.input.value.trim() && !this.loadFailed) {\n            return;\n          }',
    ),
  }).toEqual({
    rendersBeforeItWaits: true,
    rendersAgainOnlyForAWordTypedOrAFailure: true,
  })
})

test("Blume's search dialog shows the preview through the site's own markup: a block for each line, a label set apart, never the page's text as one run, in a window that holds more than the pane shows (#808) and opens on the definition, then on the label of the part that holds the match (#843)", () => {
  // Arrange
  const dialog = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')

  // Act
  const reading = {
    dialogImportsThePreview: dialog.includes(
      '      previewHtml,\n      previewWindow,\n      SEARCH_LIMIT,\n    } from "./search/types.ts";',
    ),
    dialogShowsIt: dialog.includes(
      '? previewHtml(previewWindow(hit.content, query), query)',
    ),
    windowOpensOnTheDefinition: marks.includes(
      'export const previewWindow = (text: string, query: string): string => {',
    ),
    windowGoesOnAtTheLabelOfTheMatchsPart: marks.includes(
      'if (isLoneLabel(text.slice(above, line - 1))) {\n      head = above;',
    ),
    windowOpensAsBefore: marks.includes('export const PREVIEW_RADIUS = 600;'),
    windowHoldsMoreThanThePane: marks.includes(
      'export const PREVIEW_LENGTH = 3000;',
    ),
    windowHoldsWhatItIsGiven: marks.includes(
      'let end = Math.min(text.length, start + length);',
    ),
    marksExportIt: marks.includes('export const previewHtml'),
    marksWriteALabel: marks.includes('<span data-preview-label>'),
    marksCutBetweenJoinedWords: marks.includes(
      "const WORD_CHARACTER = /[\\p{Script=Latin}\\p{M}0-9_'\\u2019\\u00AD-]/u;",
    ),
  }

  // Assert
  expect(reading).toEqual({
    dialogImportsThePreview: true,
    dialogShowsIt: true,
    windowOpensOnTheDefinition: true,
    windowGoesOnAtTheLabelOfTheMatchsPart: true,
    windowOpensAsBefore: true,
    windowHoldsMoreThanThePane: true,
    windowHoldsWhatItIsGiven: true,
    marksExportIt: true,
    marksWriteALabel: true,
    marksCutBetweenJoinedWords: true,
  })
})

test('Blume files a page that sits in no sidebar group under "About", the name of the site\'s own section, in the strings of the dialog and in those the build reads, so that no filter chip says "Docs"', () => {
  // Arrange
  const source = readFileSync(BLUME_UI_STRINGS, 'utf8')
  const built = readFileSync(BLUME_CLI_STRINGS, 'utf8')

  // Act
  const reading = {
    sourceSaysAbout: source.includes('docs: z.string().default("About"),'),
    buildSaysAbout: built.includes('docs: z70.string().default("About"),'),
  }

  // Assert
  expect(reading).toEqual({ sourceSaysAbout: true, buildSaysAbout: true })
})

test("Blume's search dialog answers a typed query once the field has rested for 150ms, at once for an emptied field, and makes Enter and the arrows wait for the answer to the words typed", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const reading = {
    namesTheRest: code.includes('const SETTLE_MS = 150;'),
    inputSettles: code.includes(
      'this.input.addEventListener("input", () => {\n          this.tracker.entered();\n          this.settle();\n        });',
    ),
    emptiedAnswersAtOnce:
      code.includes('if (!this.input.value.trim()) {') &&
      code.includes(
        'this.settleTimer = window.setTimeout(() => this.render(), SETTLE_MS);',
      ),
    renderStopsTheTimer: code.includes(
      'async search(refine = false) {\n        window.clearTimeout(this.settleTimer);',
    ),
    arrowsWait: code.includes('this.whenSettled(() => this.move(1));'),
    waitsForASearchInFlight: code.includes(
      'if (this.settleTimer === undefined && this.answer === undefined) {',
    ),
    dropsAKeyForANewerAnswer: code.includes(
      'if (generation === this.renderGeneration && this.dialog.open) {',
    ),
    enterWaits: code.includes(
      'this.whenSettled(() => {\n              const item',
    ),
    closeStopsTheTimer: code.includes(
      'this.dialog.addEventListener("close", () => {\n          window.clearTimeout(this.settleTimer);',
    ),
  }

  // Assert
  expect(reading).toEqual({
    namesTheRest: true,
    inputSettles: true,
    emptiedAnswersAtOnce: true,
    renderStopsTheTimer: true,
    arrowsWait: true,
    waitsForASearchInFlight: true,
    dropsAKeyForANewerAnswer: true,
    enterWaits: true,
    closeStopsTheTimer: true,
  })
})

test("Blume's search indexes the stem of an English verb form as one more term of a page, asks the stems of the query's words, counts a page that holds only a stem for 0.4 of the word, and lets the dialog's marks read the same forms", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const words = readFileSync(BLUME_SEARCH_WORDS, 'utf8')
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')

  // Act
  const reading = {
    wordsExportTheFold: words.includes('export const foldInflection'),
    wordsExportTheAbleForms: words.includes('export const ableFormsOf'),
    wordsExportTheStems: words.includes('export const stemsOf'),
    wordsListWhatOnlyLooksInflected: words.includes(
      'const NOT_INFLECTED: ReadonlySet<string> = new Set([',
    ),
    indexAddsTheStemsOfAWord: index.includes(
      'for (const stem of stemsOf(word)) {\n    tokens.add(wordTerm(stem, isTyped));',
    ),
    indexAsksTheStemsOfTheQuery: index.includes(
      'const stemTermsOfQuery = (query: string): Map<string, string[]> => {',
    ),
    indexCountsAStemForPartOfTheWord: index.includes('const STEM_SHARE = 0.4;'),
    indexWeighsNoStemInTheTotal: index.includes(
      '(sum, weight, position) => sum + (isStem.has(position) ? 0 : weight),',
    ),
    marksReadTheForms: marks.includes('forms: [term, ...stemsOf(term)],'),
  }

  // Assert
  expect(reading).toEqual({
    wordsExportTheFold: true,
    wordsExportTheAbleForms: true,
    wordsExportTheStems: true,
    wordsListWhatOnlyLooksInflected: true,
    indexAddsTheStemsOfAWord: true,
    indexAsksTheStemsOfTheQuery: true,
    indexCountsAStemForPartOfTheWord: true,
    indexWeighsNoStemInTheTotal: true,
    marksReadTheForms: true,
  })
})

/** The installed Blume's Orama client, which fetches the index and, since the site's patch, the meaning layer. */
const BLUME_SEARCH_CLIENT = new URL(
  '../../node_modules/blume/src/components/layout/search/orama.ts',
  import.meta.url,
)

/** The installed Blume's meaning layer: the tokenizer, the table's reader and the fusion, which the patch adds. */
const BLUME_MEANING = new URL(
  '../../node_modules/blume/src/search/meaning.ts',
  import.meta.url,
)

test("Blume's search fuses the words' order with the entries' closeness in meaning from a module that imports nothing, and fetches the layer once the index is built, so that the words answer at once", () => {
  // Arrange
  const meaning = readFileSync(BLUME_MEANING, 'utf8')
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const client = readFileSync(BLUME_SEARCH_CLIENT, 'utf8')

  // Act
  const reading = {
    meaningImportsNothing: !/^import /mu.test(meaning),
    meaningExportsTheFusion: meaning.includes('export const fuseMeaning'),
    meaningExportsTheTokenizer: meaning.includes(
      'export const tokenizeMeaning',
    ),
    meaningWeighsTheWordsAtSixTenths: meaning.includes(
      'export const WORD_SHARE = 0.6;',
    ),
    meaningNeverAnswersAlone: meaning.includes('if (words.length === 0) {'),
    indexExposesTheWordsValue: index.includes('export const queryOramaScored'),
    indexFusesAnAnswer: index.includes('export const queryOramaFused'),
    clientNamesTheFileTheSiteServes: client.includes(
      'const MEANING_FILE = "search-meaning.bin.gz";',
    ),
    clientFetchesAfterTheIndex:
      client.indexOf('await buildOramaIndex(') <
      client.indexOf('void loadMeaning(opts.indexUrl, MEANING_FILE)'),
    clientUnzipsInTheBrowser: client.includes(
      'new DecompressionStream("gzip")',
    ),
    clientTellsTheWindow: client.includes(
      'window.dispatchEvent(new CustomEvent(MEANING_READY_EVENT));',
    ),
    clientKeepsTheWordsWithoutTheFile: client.includes(
      'const docs = await queryOramaIndex(db, query, RESULT_POOL, filters);',
    ),
  }

  // Assert
  expect(reading).toEqual({
    meaningImportsNothing: true,
    meaningExportsTheFusion: true,
    meaningExportsTheTokenizer: true,
    meaningWeighsTheWordsAtSixTenths: true,
    meaningNeverAnswersAlone: true,
    indexExposesTheWordsValue: true,
    indexFusesAnAnswer: true,
    clientNamesTheFileTheSiteServes: true,
    clientFetchesAfterTheIndex: true,
    clientUnzipsInTheBrowser: true,
    clientTellsTheWindow: true,
    clientKeepsTheWordsWithoutTheFile: true,
  })
})

test("Blume's search puts the first thirty rows of the fused order in the order of round 11's reranker for a question that holds no Japanese character (and keeps a Japanese one in the fused order until the Japanese table has arrived), from the pieces of the entries' texts that the meaning file holds", () => {
  // Arrange
  const meaning = readFileSync(BLUME_MEANING, 'utf8')
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')

  // Act
  const reading = {
    meaningExportsTheReranker: meaning.includes('export const rerankFused'),
    meaningReordersThirtyRows: meaning.includes(
      'export const RERANK_ROWS = 30;',
    ),
    meaningWeighsTheWordsAsFitted: meaning.includes(
      'words: 1.8717362433458484,',
    ),
    meaningWeighsTheLateInteractionAsFitted: meaning.includes(
      'late: [1.2656139330167038, 1.5797858461327734, 1.0187924451404293],',
    ),
    meaningKeepsAJapaneseQuestionInTheFusedOrder: meaning.includes(
      'if (fused.length < 2 || (isJapanese && japanese === undefined)) {',
    ),
    meaningFileHoldsTheTextsPieces: meaning.includes(
      'readonly bagPieces: readonly Uint16Array[];',
    ),
    meaningFileIsTheSecondForm: meaning.includes('const MAGIC = "DWSM2\\n";'),
    indexFusesThirtyRowsAtLeast: index.includes('Math.max(limit, RERANK_ROWS)'),
    indexReordersTheFusedOrder: index.includes(
      'return rerankFused(fused, words, meaning, query, term, japanese)',
    ),
  }

  // Assert
  expect(reading).toEqual({
    meaningExportsTheReranker: true,
    meaningReordersThirtyRows: true,
    meaningWeighsTheWordsAsFitted: true,
    meaningWeighsTheLateInteractionAsFitted: true,
    meaningKeepsAJapaneseQuestionInTheFusedOrder: true,
    meaningFileHoldsTheTextsPieces: true,
    meaningFileIsTheSecondForm: true,
    indexFusesThirtyRowsAtLeast: true,
    indexReordersTheFusedOrder: true,
  })
})

test("Blume's search puts the first thirty rows of a question that holds a Japanese character in the order of round 13's reranker, which reads the Japanese table beside the first and keeps a page that is no entry in its place, and the dialog fetches that table the first time a question holds a Japanese character", () => {
  // Arrange
  const meaning = readFileSync(BLUME_MEANING, 'utf8')
  const client = readFileSync(BLUME_SEARCH_CLIENT, 'utf8')

  // Act
  const reading = {
    meaningWeighsTheWordsAsFitted: meaning.includes(
      'words: 1.999617784815197,',
    ),
    meaningWeighsTheJapaneseTableAsFitted: meaning.includes(
      'japaneseCosines: [0.11444506057418306, 0.180860887199241, 1.9515750820258928],',
    ),
    meaningReadsTheJapaneseTableInLowerCase: meaning.includes(
      'const japaneseText = term.toLowerCase();',
    ),
    meaningKeepsAPageThatIsNoEntryInItsPlace: meaning.includes(
      'const entries = head.filter(({ isEntry }) => isEntry).toSorted(byReranker);',
    ),
    meaningTellsAJapaneseQuestion: meaning.includes(
      'export const holdsJapanese = (term: string): boolean =>',
    ),
    clientNamesTheJapaneseFile: client.includes(
      'const JAPANESE_MEANING_FILE = "search-meaning-ja.bin.gz";',
    ),
    clientFetchesItOnTheFirstJapaneseQuestion: client.includes(
      'if (!isJapaneseAsked && holdsJapanese(query)) {',
    ),
    clientHandsItToTheFusedQuery: client.includes(
      `        meaning,
        japanese
      );`,
    ),
  }

  // Assert
  expect(reading).toEqual({
    meaningWeighsTheWordsAsFitted: true,
    meaningWeighsTheJapaneseTableAsFitted: true,
    meaningReadsTheJapaneseTableInLowerCase: true,
    meaningKeepsAPageThatIsNoEntryInItsPlace: true,
    meaningTellsAJapaneseQuestion: true,
    clientNamesTheJapaneseFile: true,
    clientFetchesItOnTheFirstJapaneseQuestion: true,
    clientHandsItToTheFusedQuery: true,
  })
})

test("Blume's search dialog puts the open list in the fused order when the layer arrives only while the focus is in the field, the reader has not moved in the list and the query was asked less than a second ago, and replaces it in one step", () => {
  // Arrange
  const dialog = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const reading = {
    listensForTheLayer: dialog.includes(
      'window.addEventListener(MEANING_READY_EVENT, this.#onMeaningReady);',
    ),
    namesTheEventAsTheClientDoes: dialog.includes(
      'const MEANING_READY_EVENT = "blume:search-meaning";',
    ),
    answersAgainOnlyIfTheFocusIsInTheField: dialog.includes(
      '          document.activeElement === this.input &&\n          !this.didMove &&',
    ),
    answersAgainOnlyIfNotMoved: dialog.includes(
      '          !this.didMove &&\n          performance.now() - this.askedAt <= REFINE_WINDOW_MS &&\n          this.settleTimer === undefined\n        ) {\n          void this.search(true);',
    ),
    theWindowIsASecondFromTheQueryAsked: dialog.includes(
      'const REFINE_WINDOW_MS = 1000;',
    ),
    theQueryAskedIsTimedWhenItIsNotARefine: dialog.includes(
      '          this.didMove = false;\n          this.askedAt = performance.now();',
    ),
    arrowsAreAMove: dialog.includes(
      '["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(event.key)',
    ),
    wheelFingerAndPressAreAMove: dialog.includes(
      '["wheel", "touchmove", "pointerdown"]',
    ),
    aPointerThatMovedIsAMove: dialog.includes(
      '"pointermove",\n          (event) => {\n            if (event.movementX !== 0 || event.movementY !== 0) {\n              this.didMove = true;',
    ),
    aRowSlidingUnderThePointerIsNoMove: !dialog.includes(
      '"mouseenter", (event) =>',
    ),
    refineReplacesTheListInOneStep: dialog.includes(
      '        if (refine) {\n          clearList();\n        }',
    ),
  }

  // Assert
  expect(reading).toEqual({
    listensForTheLayer: true,
    namesTheEventAsTheClientDoes: true,
    answersAgainOnlyIfTheFocusIsInTheField: true,
    answersAgainOnlyIfNotMoved: true,
    theWindowIsASecondFromTheQueryAsked: true,
    theQueryAskedIsTimedWhenItIsNotARefine: true,
    arrowsAreAMove: true,
    wheelFingerAndPressAreAMove: true,
    aPointerThatMovedIsAMove: true,
    aRowSlidingUnderThePointerIsNoMove: true,
    refineReplacesTheListInOneStep: true,
  })
})

test("Blume's search puts a name in tiers (the page it names, a page it is another name of, a page a design system calls by it, a page whose title holds it), lists a Katakana name by the pages that write it, and shows a sentence about the thing under a result and not its other names, a design system's name of it, a credit or a citation (#842, #843)", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')
  const words = readFileSync(BLUME_SEARCH_WORDS, 'utf8')

  // Act
  const reading = {
    readsTheOtherNamesOfPages: index.includes(
      'const ALSO_CALLED = /^Also called: (?<names>.+)\\.$/mu;',
    ),
    asksTheOneWordOfAName: index.includes(
      'const askedWordOf = (query: string): string => {',
    ),
    tiersAnOtherName: index.includes('return 2;'),
    readsTheSystemsNamesOfPages:
      words.includes('const SYSTEMS_LABEL_LINE = /^In design systems:$/mu;') &&
      words.includes('if (name !== NO_EQUIVALENT) {') &&
      index.includes(
        'new Set((systemsPartOf(doc.content)?.names ?? []).map(nameOf).filter(Boolean)),',
      ),
    tiersASystemsNameTypedWhole: index.includes(
      'if (asked !== "" && systemNamesOfPages?.get(hit.document.route)?.has(asked)) {\n      return 1.5;',
    ),
    tiersATitleThatHoldsTheWord:
      index.includes(
        'if (title.split(" ").includes(askedWord)) {\n      return 1;',
      ) &&
      index.includes(
        'return askedWord.length >= 3 && title.startsWith(askedWord) ? 0.5 : 0;',
      ),
    listsAKatakanaNameByThePagesThatWriteIt: index.includes(
      'const writesTheName = (hit: Hit): boolean =>',
    ),
    skipsOtherNamesCreditsAndCitations: marks.includes(
      'const INCIDENTAL_PART = /^(?:Also called|Credit): |\\)\\. Look for: /u;',
    ),
    showsTheFirstPartThatSaysSomething: marks.includes(
      '(found.find((candidate) => !isIncidental(candidate)) ?? found[0])?.part;',
    ),
    skipsTheSystemsNames: marks.includes(
      '(systems !== undefined && start >= systems.start && start < systems.end);',
    ),
  }

  // Assert
  expect(reading).toEqual({
    readsTheOtherNamesOfPages: true,
    asksTheOneWordOfAName: true,
    tiersAnOtherName: true,
    readsTheSystemsNamesOfPages: true,
    tiersASystemsNameTypedWhole: true,
    tiersATitleThatHoldsTheWord: true,
    listsAKatakanaNameByThePagesThatWriteIt: true,
    skipsOtherNamesCreditsAndCitations: true,
    showsTheFirstPartThatSaysSomething: true,
    skipsTheSystemsNames: true,
  })
})

test("Blume's search offers a question that found nothing spelt as the pages' names spell it, a word of five letters or more that no page holds replaced by the nearest name within two edits (a name that keeps the word's shape and names the most pages first), and ranks nothing by it", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const result = readFileSync(BLUME_SEARCH_MARKS, 'utf8')

  // Act
  const reading = {
    suggestsTheSpelling: index.includes(
      'export const suggestSpelling = (db: AnyOrama, query: string): string | undefined => {',
    ),
    readsWordsOfFiveLetters: index.includes('const MISSPELT_WORD_LETTERS = 5;'),
    allowsTwoEdits: index.includes('const MISSPELT_WORD_EDITS = 2;'),
    countsASwapAsOneEdit: index.includes(
      'edits = Math.min(edits, (beforePrevious[column - 2] ?? tooFar) + 1);',
    ),
    asksOnlyWhenNoPageMatched: result.includes(
      'const suggestion = docs.length === 0 ? suggest?.() : undefined;',
    ),
    givesTheSuggestion: result.includes('  suggestion?: string;'),
    weighsTheShapeOfTheWordFirst: index.includes(
      'if (byShape && candidate.keepsShape !== best.keepsShape) {\n    return candidate.keepsShape;',
    ),
    weighsTheShapeOnlyWhenANearestNameKeepsIt: index.includes(
      'const byShape = candidates.some(({ edits, keepsShape: kept }) => edits === fewestEdits && kept);',
    ),
    readsTheShapeAsItsConsonantsAndItsLength: index.includes(
      'typed.length === name.length && consonantsOf(typed) === consonantsOf(name);',
    ),
    countsThePagesANameNames: index.includes(
      'return candidate.namedPages > best.namedPages;',
    ),
  }

  // Assert
  expect(reading).toEqual({
    suggestsTheSpelling: true,
    readsWordsOfFiveLetters: true,
    allowsTwoEdits: true,
    countsASwapAsOneEdit: true,
    asksOnlyWhenNoPageMatched: true,
    givesTheSuggestion: true,
    weighsTheShapeOfTheWordFirst: true,
    weighsTheShapeOnlyWhenANearestNameKeepsIt: true,
    readsTheShapeAsItsConsonantsAndItsLength: true,
    countsThePagesANameNames: true,
  })
})

/** The installed Blume's Latin folding, which the index and the dialog's marks both read. */
const BLUME_SEARCH_FOLD = new URL(
  '../../node_modules/blume/src/search/fold.ts',
  import.meta.url,
)

test("Blume's search builds its index with each distinct word folded once, each text tokenized once for the two sets of a page's terms, and the fold of ASCII text skipped, so that the build is faster and the index is the same", () => {
  // Arrange
  const index = readFileSync(BLUME_SEARCH_INDEX, 'utf8')
  const fold = readFileSync(BLUME_SEARCH_FOLD, 'utf8')

  // Act
  const reading = {
    foldsADistinctWordOnce: index.includes(
      'const termsOfWord = (piece: string): readonly string[] => {',
    ),
    keepsTheOrderOfTheTerms: index.includes(
      'for (const term of termsOfWord(piece)) {\n          tokens.add(term);',
    ),
    leavesAWordBeingTypedToTheFold: index.includes(
      'addWordTerms(tokens, foldSpelling(foldPlural(piece)), true);',
    ),
    boundsTheMemo: index.includes(
      'if (wholeWordTerms.size >= WHOLE_WORD_MEMO_LIMIT) {',
    ),
    tokenizesATextOnceForBothSets: index.includes(
      'const fullTerms = new Set(headTerms);',
    ),
    skipsTheFoldOfAscii: fold.includes(
      'ASCII_ONLY.test(lowered)\n    ? lowered',
    ),
  }

  // Assert
  expect(reading).toEqual({
    foldsADistinctWordOnce: true,
    keepsTheOrderOfTheTerms: true,
    leavesAWordBeingTypedToTheFold: true,
    boundsTheMemo: true,
    tokenizesATextOnceForBothSets: true,
    skipsTheFoldOfAscii: true,
  })
})

test("Blume's search dialog marks a question typed in Japanese through the English words it is asked as, never a direction or a joining word, and leaves a page's lines for agents (a label and an address of the site alone, on a line or at its end) out of a row and the preview", () => {
  // Arrange
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')

  // Act
  const reading = {
    importsTheTranslation: marks.includes('englishWordsOfJapanese,'),
    marksTheEnglishWords: marks.includes(
      'for (const english of englishWordsOfJapanese(query.normalize("NFC")))',
    ),
    namesTheWordsNeverMarked: marks.includes(
      'const NEVER_MARKED: ReadonlySet<string> = new Set([',
    ),
    leavesTheQueryWordsAlone: !marks.includes('NEVER_MARKED.has(piece)'),
    leavesOutTheAddresses:
      marks.includes(
        'const FOR_AGENTS = /^(?!\\/)[^.!?:]{1,40}: (?:\\/|https?:\\/\\/)\\S*$/u;',
      ) &&
      marks.includes(
        'const FOR_AGENTS_AT_END =\n  /(?<=[.!?])\\s+(?!\\/)[^.!?:]{1,40}: (?:\\/|https?:\\/\\/)\\S*$/u;',
      ) &&
      marks.includes('content ??= withoutAgentLines(doc.content);'),
    judgesTheWordOfTheText: marks.includes('!NEVER_MARKED.has(folded) &&'),
    keepsATokenWhole: marks.includes('const JOINING_MARK = /[.:]/u;'),
  }

  // Assert
  expect(reading).toEqual({
    importsTheTranslation: true,
    marksTheEnglishWords: true,
    namesTheWordsNeverMarked: true,
    leavesTheQueryWordsAlone: true,
    leavesOutTheAddresses: true,
    judgesTheWordOfTheText: true,
    keepsATokenWhole: true,
  })
})

test("Blume's search dialog takes from the site its words while it loads, its examples, the link that ends every list, a failure state that tries again and a suggestion for a miss, and downloads the index on the hover or the focus of its button", () => {
  // Arrange
  const dialog = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')
  const client = readFileSync(BLUME_SEARCH_CLIENT, 'utf8')

  // Act
  const marks = {
    readsTheSiteParts: dialog.includes('"[data-blume-search-site]"'),
    saysTheSiteWordsWhileLoading: dialog.includes(
      'this.setMessage(this.site.loading || "…");',
    ),
    messageIsAStatusThatStays:
      dialog.includes('data-blume-search-message\n          role="status"') &&
      !dialog.includes('this.message.hidden'),
    offersTheExamplesBeforeTyping: dialog.includes(
      'const item = this.createExampleRow(query);',
    ),
    endsEveryListWithTheBrowseLink: dialog.includes(
      'if (isLast && this.site.browse) {',
    ),
    showsTheFailureState: dialog.includes(
      'this.showPanel("[data-blume-search-failure]");',
    ),
    triesAgain: dialog.includes('"[data-blume-search-retry]"'),
    offersTheSuggestion: dialog.includes(
      '"[data-blume-search-miss-suggestion]"',
    ),
    prefetchesOnHoverAndFocus: dialog.includes(
      'trigger?.addEventListener(type, prefetchSearch, { once: true });',
    ),
    prefetchesTheDownloadAlone:
      dialog.includes('void fetch(INDEX_URL)') &&
      !dialog
        .slice(dialog.indexOf('const prefetchSearch'))
        .split('};')[0]
        ?.includes('createSearch'),
    enterActsFromTheFieldOrARowOnly: dialog.includes(
      '(event.target === this.input ||\n            this.selectables.some((item) => item.el === event.target))',
    ),
    previewsTheClosingRow: dialog.includes(
      'item?.el.hasAttribute("data-blume-search-browse") &&',
    ),
    clientAsksTheSpellingOfAMiss:
      client.split('suggestSpelling(db, query)').length - 1 === 2,
  }

  // Assert
  expect(marks).toEqual({
    readsTheSiteParts: true,
    saysTheSiteWordsWhileLoading: true,
    messageIsAStatusThatStays: true,
    offersTheExamplesBeforeTyping: true,
    endsEveryListWithTheBrowseLink: true,
    showsTheFailureState: true,
    triesAgain: true,
    offersTheSuggestion: true,
    prefetchesOnHoverAndFocus: true,
    prefetchesTheDownloadAlone: true,
    enterActsFromTheFieldOrARowOnly: true,
    previewsTheClosingRow: true,
    clientAsksTheSpellingOfAMiss: true,
  })
})

test("Blume's search dialog draws the filter chips under the list in its markup, so that the Tab key and the eye meet them in one order, and the first key typed leaves the list in its place", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const listAt = code.indexOf('data-blume-search-results\n')
  const messageAt = code.indexOf('data-blume-search-message\n')
  const chipsAt = code.indexOf('data-blume-search-filters\n')
  const chipsHaveTheirBorderOnTop = code.includes(
    'border-border border-t px-3 py-2 scrollbar-thin',
  )

  // Assert
  expect({
    listThenMessageThenChips: listAt < messageAt && messageAt < chipsAt,
    chipsHaveTheirBorderOnTop,
  }).toEqual({
    listThenMessageThenChips: true,
    chipsHaveTheirBorderOnTop: true,
  })
})

test("Blume's search dialog makes the row that the Tab key reaches the current row, so that the focus ring, the fill and the preview stand on one row and Enter opens it, and the list's box that scrolls is no Tab stop of its own (#843)", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const bindRow = code.slice(
    code.indexOf('bindRow(item: Selectable) {'),
    code.indexOf('finishRender() {'),
  )
  const reading = {
    focusSelectsTheRow: bindRow.includes(
      'item.el.addEventListener("focus", () => {\n          this.selectIndex(this.selectables.indexOf(item));\n        });',
    ),
    listBoxIsNoTabStop: code.includes(
      'data-blume-search-results\n          id="blume-search-listbox"\n          role="listbox"\n          tabindex="-1"\n        >',
    ),
  }

  // Assert
  expect(reading).toEqual({
    focusSelectsTheRow: true,
    listBoxIsNoTabStop: true,
  })
})

test("Blume's search lists every page of the pool that the filter chips count, each made into a row's words when it is first read, and the dialog draws the first twelve rows with the answer and the rest once they are on screen, and a refine's whole list in one step (#807)", () => {
  // Arrange
  const dialog = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')

  // Act
  const reading = {
    listsEveryPageOfThePool: marks.includes(
      'const hits = filtered.map((doc) => hitOf(doc, query));',
    ),
    slicesNoPageAway: !marks.includes('filtered.slice(0, SEARCH_LIMIT)'),
    makesAnExcerptWhenRead: marks.includes(
      'excerpt ??= highlight(excerptFor(doc.description, this.content ?? "", query), query);',
    ),
    drawsTwelveWithTheAnswer: dialog.includes(
      'const drawnNow = refine\n          ? result.hits\n          : result.hits.slice(0, SEARCH_LIMIT);',
    ),
    drawsTheRestOnceTheyAreOnScreen: dialog.includes(
      'await afterPaint();\n          if (generation === this.renderGeneration) {\n            this.appendHitRows(results, drawnLater, query, true);',
    ),
  }

  // Assert
  expect(reading).toEqual({
    listsEveryPageOfThePool: true,
    slicesNoPageAway: true,
    makesAnExcerptWhenRead: true,
    drawsTwelveWithTheAnswer: true,
    drawsTheRestOnceTheyAreOnScreen: true,
  })
})

test("Blume's search dialog opens the preview on the first word of a line, never on the tail of one, so that no pane begins with a fragment", () => {
  // Arrange
  const marks = readFileSync(BLUME_SEARCH_MARKS, 'utf8')

  // Act
  const opensOnALine = marks.includes(
    'if (opensOnLine && start > 0) {\n    const lineStart = text.lastIndexOf("\\n", start - 1) + 1;',
  )

  // Assert
  expect(opensOnALine).toBe(true)
})

test("Blume's search dialog closes on first Escape, clears the query and restores focus to the opener on close, Tabs to the highlighted row, and ignores a resting pointer", () => {
  // Arrange
  const code = readFileSync(BLUME_SEARCH_DIALOG, 'utf8')

  // Act
  const reading = {
    capturesOpener: code.includes('this.opener ='),
    clearsQueryOnClose: code.includes('this.input.value = "";'),
    restoresFocusOnClose: code.includes('target?.focus();'),
    closesOnFirstEscape: code.includes(
      'else if (event.key === "Escape" && !event.isComposing) {',
    ),
    tabsToSelectedRow:
      code.includes('event.key === "Tab" &&') &&
      code.includes('item.el.focus();'),
    ignoresRestingPointer:
      code.includes('item.el.addEventListener("pointermove",') &&
      !code.includes('item.el.addEventListener("mouseenter",'),
  }

  // Assert
  expect(reading).toEqual({
    capturesOpener: true,
    clearsQueryOnClose: true,
    restoresFocusOnClose: true,
    closesOnFirstEscape: true,
    tabsToSelectedRow: true,
    ignoresRestingPointer: true,
  })
})

test("Blume's search accelerates late interaction with an inline WebAssembly SIMD kernel (with a scalar fallback) and scales meaning scores over Atlas entries alone so non-entry pages score without shifting entry rankings", () => {
  // Arrange
  const meaning = readFileSync(BLUME_MEANING, 'utf8')

  // Act
  const reading = {
    buildsSimdKernel: meaning.includes('const buildLateInteractionSimdWasm'),
    hasScalarFallback: meaning.includes('const lateInteractionScalar'),
    distinguishesEntryRoutes: meaning.includes(
      'const ENTRY_ROUTE = /^\\/atlas\\/[^/]+\\/[^/]+$/u;',
    ),
    clampsScaledScores: meaning.includes(
      'Math.min(1, Math.max(0, (score - foot) / span))',
    ),
    scoresAllEmbeddedRoutes: meaning.includes('if (entry !== undefined) {'),
  }

  // Assert
  expect(reading).toEqual({
    buildsSimdKernel: true,
    hasScalarFallback: true,
    distinguishesEntryRoutes: true,
    clampsScaledScores: true,
    scoresAllEmbeddedRoutes: true,
  })
})
