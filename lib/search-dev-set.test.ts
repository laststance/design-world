import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { entryById, loadCatalog } from './catalog.ts'
import {
  copiedRun,
  formatReport,
  isOnlyAName,
  parseDevQuestions,
  rankQuestions,
  rateWithin,
} from './search-dev-set.ts'

test('reports a question that repeats four words in a row of the entry text as a copy', () => {
  // Arrange
  const texts = ['A bar that fills while it loads shows progress.']

  // Act
  const run = copiedRun('thing that fills while it takes forever', 'en', texts)

  // Assert
  expect(run).toBe('that fills while it')
})

test('accepts a question that shares only three words in a row with the entry text', () => {
  // Arrange
  const texts = ['A bar that fills while it loads shows progress.']

  // Act
  const run = copiedRun('a bar that slowly fills up', 'en', texts)

  // Assert
  expect(run).toBeUndefined()
})

test('does not count the middle of a longer word as a word of the entry text', () => {
  // Arrange
  const texts = ['The slider thumbs along its track.']

  // Act
  const run = copiedRun('a slider thumb along its', 'en', texts)

  // Assert
  expect(run).toBeUndefined()
})

test('reports a Japanese question that repeats eight characters in a row of the entry text as a copy', () => {
  // Arrange
  const texts = ['右から出てくる細長いパネル']

  // Act
  const run = copiedRun('画面の右から出てくる細長いやつ', 'ja', texts)

  // Assert
  expect(run).toBe('右から出てくる細')
})

test('accepts a Japanese question that shares only seven characters in a row with the entry text', () => {
  // Arrange
  const texts = ['右から出てくる細長いパネル']

  // Act
  const run = copiedRun('スマホで右から出てくる板', 'ja', texts)

  // Assert
  expect(run).toBeUndefined()
})

test('counts a Japanese run across the commas and spaces of the entry text', () => {
  // Arrange
  const texts = ['ロゴは左に残り、ボタンだけが右端へ押しやられるバー']

  // Act
  const run = copiedRun('ロゴは左に残り ボタンだけが 右端のやつ', 'ja', texts)

  // Assert
  expect(run).toBe('ロゴは左に残りボ')
})

test('knows a question that is only the entry name, whatever its case, spaces and hyphens', () => {
  // Arrange
  const names = ['Rounded corners', 'border-radius', 'Corner radius']

  // Act
  const verdicts = [
    isOnlyAName('rounded  Corners', names),
    isOnlyAName('Border Radius', names),
    isOnlyAName('round corners of a button', names),
  ]

  // Assert
  expect(verdicts).toEqual([true, true, false])
})

test('refuses a question file whose ids repeat, so that a miss names one question', () => {
  // Arrange
  const repeated = [
    { id: 'en-001', language: 'en', question: 'one', entry: 'drawer' },
    { id: 'en-001', language: 'en', question: 'two', entry: 'modal' },
  ]

  // Act
  const parse = () => parseDevQuestions(repeated)

  // Assert
  expect(parse).toThrow('A question id is used twice.')
})

test('refuses a question with a key the file does not define', () => {
  // Arrange
  const withExtraKey = [
    {
      id: 'en-001',
      language: 'en',
      question: 'one',
      entry: 'drawer',
      alsoAccept: 'modal',
    },
  ]

  // Act
  const parse = () => parseDevQuestions(withExtraKey)

  // Assert
  expect(parse).toThrow()
})

test('rates the questions whose entry stands within the first places, for all of them and for one language', () => {
  // Arrange
  const questions = parseDevQuestions([
    { id: 'en-001', language: 'en', question: 'a', entry: 'drawer' },
    { id: 'en-002', language: 'en', question: 'b', entry: 'modal' },
    { id: 'ja-001', language: 'ja', question: 'c', entry: 'badge' },
    { id: 'ja-002', language: 'ja', question: 'd', entry: 'tag' },
  ])
  const results = [
    ['/atlas/drawer', '/atlas/alert'],
    ['/atlas/alert', '/atlas/card', '/atlas/banner', '/atlas/modal'],
    ['/atlas/tag', '/atlas/card', '/atlas/badge'],
    [],
  ]

  // Act
  const ranked = rankQuestions(questions, (id) => `/atlas/${id}`, results)

  // Assert
  expect({
    ranks: ranked.map((question) => question.rank),
    allInThree: rateWithin(ranked, 3),
    englishInThree: rateWithin(ranked, 3, 'en'),
    japaneseInThree: rateWithin(ranked, 3, 'ja'),
    allInFirst: rateWithin(ranked, 1),
  }).toEqual({
    ranks: [1, 4, 3, undefined],
    allInThree: { found: 2, total: 4 },
    englishInThree: { found: 1, total: 2 },
    japaneseInThree: { found: 1, total: 2 },
    allInFirst: { found: 1, total: 4 },
  })
})

test('prints each miss of the first three with the place of its entry and the routes that stood above it', () => {
  // Arrange
  const questions = parseDevQuestions([
    {
      id: 'en-001',
      language: 'en',
      question: 'slide in menu',
      entry: 'drawer',
    },
  ])
  const ranked = rankQuestions(questions, (id) => `/atlas/${id}`, [
    ['/atlas/alert', '/atlas/card', '/atlas/banner', '/atlas/drawer'],
  ])

  // Act
  const report = formatReport(ranked)

  // Assert
  expect(report).toContain(
    'en-001 [place 4] slide in menu\n      wanted drawer; first three: /atlas/alert, /atlas/card, /atlas/banner',
  )
})

// The development set is read while tuning, so its own rules are held by a test: a question that copies the entry or
// names it measures nothing about a reader who does not know the name

/** The questions of the development set, as the file holds them. */
function developmentSet() {
  return parseDevQuestions(
    JSON.parse(
      readFileSync(
        new URL('./search-dev-questions.json', import.meta.url),
        'utf8',
      ),
    ),
  )
}

test('the development set has 243 English and 243 Japanese questions, each about an entry that exists', () => {
  // Arrange
  const catalog = loadCatalog()

  // Act
  const questions = developmentSet()
  const withoutEntry = questions.filter(
    (question) => entryById(catalog, question.entry) === undefined,
  )

  // Assert
  expect({
    english: questions.filter((question) => question.language === 'en').length,
    japanese: questions.filter((question) => question.language === 'ja').length,
    withoutEntry: withoutEntry.map((question) => question.id),
  }).toEqual({ english: 243, japanese: 243, withoutEntry: [] })
})

test('no question of the development set repeats four words or eight Japanese characters of its entry text or is only a name of it', () => {
  // Arrange
  const catalog = loadCatalog()

  // Act
  const breaches = developmentSet().flatMap((question) => {
    const entry = entryById(catalog, question.entry)
    // A question without an entry is reported by the test above
    if (entry === undefined) {
      return []
    }
    const texts = [
      entry.title,
      entry.definition,
      ...entry.otherNames,
      ...entry.describedAs,
      ...entry.describedAsJa,
      entry.usedFor,
      ...entry.checks,
      ...entry.notTheSameAs.map((near) => near.difference),
    ]
    const names = [entry.title, entry.id, ...entry.otherNames]
    return [
      ...(copiedRun(question.question, question.language, texts) === undefined
        ? []
        : [`${question.id} copies ${entry.id}`]),
      ...(isOnlyAName(question.question, names)
        ? [`${question.id} is only a name of ${entry.id}`]
        : []),
    ]
  })

  // Assert
  expect(breaches).toEqual([])
})
