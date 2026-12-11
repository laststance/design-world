import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { entryById, loadCatalog, shownVariantsOf } from './catalog.ts'
import type { Catalog } from './catalog.ts'
import {
  copiedRun,
  formatNamesReport,
  formatReport,
  isOnlyAName,
  namesNotFirst,
  parseDevQuestions,
  rankQuestions,
  rateWithin,
  textsOfEntry,
} from './search-dev-set.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 * @throws When the content has a problem, as {@link loadCatalog} does.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 461
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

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

test('lists every text of an entry that a question must not copy: its page, its sources, its variants and its phrases', () => {
  // Arrange
  const entry = {
    title: 'Drawer',
    definition: 'A drawer is a panel.',
    otherNames: ['side panel'],
    describedAs: ['panel that slides in'],
    describedAsJa: ['右から出てくるパネル'],
    usedFor: 'A list of orders opens a panel.',
    checks: ['Escape closes the drawer.'],
    notTheSameAs: [{ entry: 'modal', difference: 'always blocks the page' }],
    read: [
      {
        title: 'Side sheets',
        url: 'https://example.com/a',
        publisher: 'A',
        kind: 'Guidelines',
        lookFor: 'standard and modal sheets',
      },
    ],
    see: [
      {
        title: 'A settings screen',
        url: 'https://example.com/b',
        publisher: 'B',
        kind: 'Example',
        lookFor: 'a drawer beside a list',
      },
    ],
  }
  const variants = [
    { title: 'Overlay', keptBecause: 'The page stays in view but dimmed.' },
  ]

  // Act
  const texts = textsOfEntry(entry, variants)

  // Assert
  expect(texts).toEqual([
    'Drawer',
    'A drawer is a panel.',
    'side panel',
    'panel that slides in',
    '右から出てくるパネル',
    'A list of orders opens a panel.',
    'Escape closes the drawer.',
    'always blocks the page',
    'Side sheets',
    'standard and modal sheets',
    'A settings screen',
    'a drawer beside a list',
    'Overlay',
    'The page stays in view but dimmed.',
  ])
})

test('a report of a held-aside set holds counts and no question, and a report with areas counts the first three for each area', () => {
  // Arrange
  const questions = parseDevQuestions([
    {
      id: 'en-h001',
      language: 'en',
      question: 'secret words',
      entry: 'drawer',
    },
    { id: 'ja-h001', language: 'ja', question: '秘密の言葉', entry: 'badge' },
  ])
  const ranked = rankQuestions(questions, (id) => `/atlas/${id}`, [
    ['/atlas/alert', '/atlas/card', '/atlas/banner', '/atlas/drawer'],
    ['/atlas/badge'],
  ])
  const areas = new Map([
    ['drawer', 'components'],
    ['badge', 'ux'],
  ])

  // Act
  const report = formatReport(ranked, { areas, listsMisses: false })

  // Assert
  expect(report).toContain('components   0 of 1')
  expect(report).toContain('ux           1 of 1')
  expect(report).toContain('Misses of the first 3 (1):')
  expect(report).not.toContain('secret words')
  expect(report).not.toContain('en-h001')
})

test('a report with groups counts the first three for each group, with each language of the group under it', () => {
  // Arrange
  const questions = parseDevQuestions([
    { id: 'en-001', language: 'en', question: 'a', entry: 'drawer' },
    { id: 'ja-001', language: 'ja', question: 'b', entry: 'drawer' },
    { id: 'ja-n001', language: 'ja', question: 'ドロワー', entry: 'drawer' },
    { id: 'ja-n002', language: 'ja', question: 'タブ', entry: 'tabs' },
  ])
  const ranked = rankQuestions(questions, (id) => `/atlas/${id}`, [
    ['/atlas/drawer'],
    ['/atlas/alert', '/atlas/card', '/atlas/banner', '/atlas/drawer'],
    ['/atlas/drawer'],
    ['/atlas/alert', '/atlas/tabs'],
  ])
  const groups = new Map([
    ['en-001', 'dev'],
    ['ja-001', 'dev'],
    ['ja-n001', 'names'],
    ['ja-n002', 'names'],
  ])

  // Act
  const report = formatReport(ranked, { groups })

  // Assert
  expect(report).toContain(
    [
      'In the first 3, by group:',
      '  dev          1 of 2     (50.0 %)',
      '    en           1 of 1     (100.0 %)',
      '    ja           0 of 1     (0.0 %)',
      '  names        2 of 2     (100.0 %)',
      '    ja           2 of 2     (100.0 %)',
    ].join('\n'),
  )
})

test('names every Japanese name that failed to place its entry first, and confirms when all rank first', () => {
  // Arrange
  const questions = parseDevQuestions([
    { id: 'ja-n001', language: 'ja', question: 'ボタン', entry: 'button' },
    { id: 'ja-n002', language: 'ja', question: 'タブ', entry: 'tabs' },
    { id: 'ja-n003', language: 'ja', question: 'カード', entry: 'card' },
  ])
  const allFirst = rankQuestions(questions, (id) => `/atlas/${id}`, [
    ['/atlas/button'],
    ['/atlas/tabs'],
    ['/atlas/card'],
  ])
  const withMisses = rankQuestions(questions, (id) => `/atlas/${id}`, [
    ['/atlas/button'],
    ['/atlas/alert', '/atlas/tabs'],
    [],
  ])

  // Act
  const missed = namesNotFirst(withMisses)
  const okReport = formatNamesReport(allFirst)
  const failReport = formatNamesReport(withMisses)

  // Assert
  expect(namesNotFirst(allFirst)).toEqual([])
  expect(missed.map((question) => question.id)).toEqual(['ja-n002', 'ja-n003'])
  expect(okReport).toBe('All 3 Japanese names put their entry first.')
  expect(failReport).toBe(
    [
      '1 of 3 Japanese names put their entry first (2 missed):',
      '  ja-n002 [place 2] タブ',
      '      wanted tabs; first three: /atlas/alert, /atlas/tabs',
      '  ja-n003 [not found] カード',
      '      wanted card; first three: none',
    ].join('\n'),
  )
})

// The development set is read while tuning, so its own rules are held by a test: a question that copies the entry or
// names it measures nothing about a reader who does not know the name

/**
 * The files of questions: the first set, the fresh questions read while tuning, the half that round 3 held aside and
 * has spent, round 4's questions read while tuning, the half round 4 held aside and has spent, the reviewers'
 * descriptions, the Japanese names of plain parts that a reviewer typed alone, the sets of rounds 12 and 13 (each of
 * which judged one change before it was read), round 14's fresh questions read while tuning, and the fresh half round
 * 14 keeps aside for all 464 entries.
 */
const QUESTION_FILES = {
  first: 'search-dev-questions.json',
  fresh: 'search-fresh-questions.json',
  spent: 'search-spent-questions.json',
  meaning: 'search-meaning-questions.json',
  round4Spent: 'search-round4-spent-questions.json',
  held: 'search-held-questions.json',
  reviewers: 'search-reviewers-questions.json',
  names: 'search-names-questions.json',
  round12: 'search-round12-questions.json',
  round13: 'search-round13-questions.json',
  round14: 'search-round14-questions.json',
} as const

/** The questions of one file of the development set, as the file holds them. */
function questionsOf(
  file: (typeof QUESTION_FILES)[keyof typeof QUESTION_FILES],
) {
  return parseDevQuestions(
    JSON.parse(readFileSync(new URL(`./${file}`, import.meta.url), 'utf8')),
  )
}

test('the first set has 222 English and 235 Japanese questions, the fresh set 180 and 179, the spent set 197 and 201, the meaning set 207 and 214, round 4’s spent held set 178 and 182, the fresh round 14 held-aside set 249 and 249, the reviewers group 50 and 58, the names group 0 and 26, round 12’s set 382 and 447, round 13’s set 389 and 425, and round 14’s read set 214 and 214, each about an entry that exists', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const counts = Object.entries(QUESTION_FILES).map(([name, file]) => {
    const questions = questionsOf(file)
    return {
      name,
      english: questions.filter((question) => question.language === 'en')
        .length,
      japanese: questions.filter((question) => question.language === 'ja')
        .length,
      withoutEntry: questions
        .filter((question) => entryById(catalog, question.entry) === undefined)
        .map((question) => question.id),
    }
  })

  // Assert
  expect(counts).toEqual([
    { name: 'first', english: 222, japanese: 235, withoutEntry: [] },
    { name: 'fresh', english: 180, japanese: 179, withoutEntry: [] },
    { name: 'spent', english: 197, japanese: 201, withoutEntry: [] },
    { name: 'meaning', english: 207, japanese: 214, withoutEntry: [] },
    { name: 'round4Spent', english: 178, japanese: 182, withoutEntry: [] },
    { name: 'held', english: 249, japanese: 249, withoutEntry: [] },
    { name: 'reviewers', english: 50, japanese: 58, withoutEntry: [] },
    { name: 'names', english: 0, japanese: 26, withoutEntry: [] },
    { name: 'round12', english: 382, japanese: 447, withoutEntry: [] },
    { name: 'round13', english: 389, japanese: 425, withoutEntry: [] },
    { name: 'round14', english: 214, japanese: 214, withoutEntry: [] },
  ])
})

test('the fresh questions stand for at most one question of an entry in each language, split between the set read while tuning and the set round 3 held aside (every entry had one before the near-repeats of the proof’s questions were taken out)', () => {
  // Arrange
  const fresh = questionsOf(QUESTION_FILES.fresh)
  const held = questionsOf(QUESTION_FILES.spent)

  // Act
  const entriesOf = (language: 'en' | 'ja') =>
    [...fresh, ...held]
      .filter((question) => question.language === language)
      .map((question) => question.entry)
  const english = entriesOf('en')
  const japanese = entriesOf('ja')
  const entriesInBoth = fresh
    .map((question) => question.entry)
    .filter((entry) => held.some((question) => question.entry === entry))

  // Assert
  expect({
    englishEntries: new Set(english).size,
    englishRepeats: english.length - new Set(english).size,
    japaneseEntries: new Set(japanese).size,
    japaneseRepeats: japanese.length - new Set(japanese).size,
    entriesInBothSets: entriesInBoth,
  }).toEqual({
    englishEntries: 377,
    englishRepeats: 0,
    japaneseEntries: 380,
    japaneseRepeats: 0,
    entriesInBothSets: [],
  })
})

test('round 4 questions stand for at most one question of each of its 404 entries in each language, split by a hash of the entry id between the set read while tuning and the half round 4 held aside (now spent)', () => {
  // Arrange
  const meaning = questionsOf(QUESTION_FILES.meaning)
  const spent = questionsOf(QUESTION_FILES.round4Spent)

  // Act
  const entriesOf = (language: 'en' | 'ja') =>
    [...meaning, ...spent]
      .filter((question) => question.language === language)
      .map((question) => question.entry)
  const english = entriesOf('en')
  const japanese = entriesOf('ja')
  const entriesInBoth = meaning
    .map((question) => question.entry)
    .filter((entry) => spent.some((question) => question.entry === entry))
  const halfOf = (entry: string) =>
    createHash('sha256').update(`round4:${entry}`).digest()[0]! % 2 === 0
      ? 'read'
      : 'held'
  const wrongHalf = [
    ...meaning
      .filter((question) => halfOf(question.entry) !== 'read')
      .map((question) => question.id),
    ...spent
      .filter((question) => halfOf(question.entry) !== 'held')
      .map((question) => question.id),
  ]

  // Assert
  expect({
    englishEntries: new Set(english).size,
    englishRepeats: english.length - new Set(english).size,
    japaneseEntries: new Set(japanese).size,
    japaneseRepeats: japanese.length - new Set(japanese).size,
    entriesInBothSets: entriesInBoth,
    questionsInTheWrongHalf: wrongHalf,
  }).toEqual({
    englishEntries: 385,
    englishRepeats: 0,
    japaneseEntries: 396,
    japaneseRepeats: 0,
    entriesInBothSets: [],
    questionsInTheWrongHalf: [],
  })
})

test('round 14 fresh questions cover every live entry with one English and one Japanese question, split by sha256("round14:" + id) between the read half and the untouched held-aside half', () => {
  // Arrange
  const read = questionsOf(QUESTION_FILES.round14)
  const held = questionsOf(QUESTION_FILES.held)

  // Act
  const entriesOf = (language: 'en' | 'ja') =>
    [...read, ...held]
      .filter((question) => question.language === language)
      .map((question) => question.entry)
  const english = entriesOf('en')
  const japanese = entriesOf('ja')
  const entriesInBoth = read
    .map((question) => question.entry)
    .filter((entry) => held.some((question) => question.entry === entry))
  const halfOf = (entry: string) =>
    createHash('sha256').update(`round14:${entry}`).digest()[0]! % 2 === 0
      ? 'read'
      : 'held'
  const wrongHalf = [
    ...read
      .filter((question) => halfOf(question.entry) !== 'read')
      .map((question) => question.id),
    ...held
      .filter((question) => halfOf(question.entry) !== 'held')
      .map((question) => question.id),
  ]

  // Assert
  expect({
    englishEntries: new Set(english).size,
    englishRepeats: english.length - new Set(english).size,
    japaneseEntries: new Set(japanese).size,
    japaneseRepeats: japanese.length - new Set(japanese).size,
    entriesInBothSets: entriesInBoth,
    questionsInTheWrongHalf: wrongHalf,
  }).toEqual({
    englishEntries: 463,
    englishRepeats: 0,
    japaneseEntries: 463,
    japaneseRepeats: 0,
    entriesInBothSets: [],
    questionsInTheWrongHalf: [],
  })
})

test('no question of the development set repeats four words or eight Japanese characters of any text of its entry, or is only a name of it', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const breaches = Object.values(QUESTION_FILES)
    .flatMap((file) => questionsOf(file))
    .flatMap((question) => {
      const entry = entryById(catalog, question.entry)
      // A question without an entry is reported by the test above
      if (entry === undefined) {
        return []
      }
      const texts = textsOfEntry(entry, shownVariantsOf(catalog, entry))
      const names = [
        entry.title,
        entry.id,
        ...entry.otherNames,
        ...(entry.kinds ?? []),
      ]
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

test('the definition of Primary color shares no run of four words with the two sentences it replaced, so that a person who describes the colour loosely repeats neither', () => {
  // Arrange
  const entry = entryById(catalogOnce(), 'primary-color')
  const replaced = [
    'A primary colour is the main brand colour of an interface, used for key actions and prominent components.',
    'A primary color is the main brand color of an interface, used for key actions and prominent components.',
    'Primary colour names the hue a product treats as its own: the one that fills its most important buttons and links and marks the standout parts of its screens.',
  ]

  // Act
  const run = copiedRun(entry?.definition ?? '', 'en', replaced)

  // Assert
  expect(entry?.definition).toBe(
    'The primary colour of a design system is its main hue, the one its tints, shades and state colours are made from and its ready-made components use unless told otherwise.',
  )
  expect(run).toBeUndefined()
})
