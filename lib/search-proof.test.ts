import { expect, test } from 'vitest'

import { loadCatalog } from './catalog.ts'
import {
  charactersOf,
  isOnlyAName,
  languageGap,
  parseProof,
  parseQuestions,
  proofOf,
  proofPasses,
  readProof,
  readQuestions,
  requiredQuestionCount,
  sharedRun,
  splitByLiveness,
  textsOfEntry,
  wordsOf,
} from './search-proof.ts'
import type { SearchQuestion } from './search-proof.ts'

/** The entry the unit tests hold questions against: the words of the drawer's own page. */
const DRAWER_TEXTS = [
  'Drawer',
  'side panel',
  'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.',
  '画面の端からスライドして開くメニュー',
]

test('the questions of the file stand for entries that need not be on the site yet, so that a batch of entries brings them in the same pull request or after them', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    {
      entry: 'badge',
      language: 'en',
      text: 'the little red number on an app icon',
    },
    {
      entry: 'avatar',
      language: 'en',
      text: 'the round little photo next to a username',
    },
  ]

  // Act
  const split = splitByLiveness(questions, new Set(['badge']))

  // Assert
  expect(split.active.map((question) => question.entry)).toEqual(['badge'])
  expect(split.pending.map((question) => question.entry)).toEqual(['avatar'])
})

test('a question turns active when its entry arrives on the site', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    {
      entry: 'avatar',
      language: 'en',
      text: 'the round little photo next to a username',
    },
  ]

  // Act
  const before = splitByLiveness(questions, new Set())
  const after = splitByLiveness(questions, new Set(['avatar']))

  // Assert
  expect(before.active).toEqual([])
  expect(after.active.map((question) => question.entry)).toEqual(['avatar'])
})

test('the proof needs one question for every three entries, and one more for each started three', () => {
  // Arrange
  const entryCounts = [0, 1, 3, 87, 88, 147]

  // Act
  const required = entryCounts.map((count) => requiredQuestionCount(count))

  // Assert
  expect(required).toEqual([0, 1, 1, 29, 30, 49])
})

test('an English and a Japanese question for the same count are a gap of none, and an odd count is a gap of one', () => {
  // Arrange
  const english: SearchQuestion = {
    entry: 'badge',
    language: 'en',
    text: 'the little red number on an app icon',
  }
  const japanese: SearchQuestion = {
    entry: 'drawer',
    language: 'ja',
    text: '画面の端から出てくるパネル',
  }

  // Act
  const evenGap = languageGap([english, japanese])
  const oddGap = languageGap([
    english,
    japanese,
    { ...english, entry: 'spinner' },
  ])
  const lopsidedGap = languageGap([
    english,
    { ...english, entry: 'spinner' },
    { ...english, entry: 'switch' },
  ])

  // Assert
  expect(evenGap).toBe(0)
  expect(oddGap).toBe(1)
  expect(lopsidedGap).toBe(3)
})

test('writes the words of a text without its case, its signs or its spaces', () => {
  // Arrange
  const text = 'Pop-up: a   Box!'

  // Act
  const words = wordsOf(text)

  // Assert
  expect(words).toEqual(['pop', 'up', 'a', 'box'])
})

test('writes the characters of a Japanese text without its signs and its spaces, and with a wide letter as a plain one', () => {
  // Arrange
  const text = '画面の端から、出てくる パネル ＡＢＣ'

  // Act
  const characters = charactersOf(text)

  // Assert
  expect(characters).toBe('画面の端から出てくるパネルabc')
})

test('an English question that repeats four words of its entry in a row is a copy, whatever the case and the signs', () => {
  // Arrange
  const question: SearchQuestion = {
    entry: 'drawer',
    language: 'en',
    text: 'what is A PANEL, anchored to an edge?',
  }

  // Act
  const run = sharedRun(question, DRAWER_TEXTS)

  // Assert
  expect(run).toBe('is a panel anchored')
})

test('an English question that shares only three words in a row with its entry is no copy', () => {
  // Arrange
  const question: SearchQuestion = {
    entry: 'drawer',
    language: 'en',
    text: 'a panel anchored somewhere, and the screen edge',
  }

  // Act
  const run = sharedRun(question, DRAWER_TEXTS)

  // Assert
  expect(run).toBeUndefined()
})

test('an English question shares nothing with its entry when it uses other words for the same thing', () => {
  // Arrange
  const question: SearchQuestion = {
    entry: 'drawer',
    language: 'en',
    text: 'a menu that glides out from the side of an app',
  }

  // Act
  const run = sharedRun(question, DRAWER_TEXTS)

  // Assert
  expect(run).toBeUndefined()
})

test('a Japanese question that repeats eight characters of its entry in a row is a copy', () => {
  // Arrange
  const question: SearchQuestion = {
    entry: 'drawer',
    language: 'ja',
    text: '画面の端からスライドして出る',
  }

  // Act
  const run = sharedRun(question, DRAWER_TEXTS)

  // Assert
  expect(run).toBe('画面の端からスラ')
})

test('a Japanese question that shares only six characters in a row with its entry is no copy', () => {
  // Arrange
  const question: SearchQuestion = {
    entry: 'drawer',
    language: 'ja',
    text: '画面の端から出てくるパネル',
  }

  // Act
  const run = sharedRun(question, DRAWER_TEXTS)

  // Assert
  expect(run).toBeUndefined()
})

test('a question that is only the name of an entry, or one of its other names, is no description', () => {
  // Arrange
  const names = ['Drawer', 'side panel']
  const name: SearchQuestion = {
    entry: 'drawer',
    language: 'en',
    text: 'Drawer',
  }
  const otherName: SearchQuestion = {
    entry: 'drawer',
    language: 'en',
    text: 'Side-Panel',
  }
  const description: SearchQuestion = {
    entry: 'drawer',
    language: 'en',
    text: 'the side panel that opens',
  }

  // Act
  const results = [name, otherName, description].map((question) =>
    isOnlyAName(question, names),
  )

  // Assert
  expect(results).toEqual([true, true, false])
})

test('the question file refuses a second question of an entry in a language, an unknown language and a key it does not know', () => {
  // Arrange
  const twice = JSON.stringify([
    {
      entry: 'badge',
      language: 'en',
      text: 'the little red number on an app icon',
    },
    {
      entry: 'badge',
      language: 'en',
      text: 'a count in the corner of a button',
    },
  ])
  const unknownLanguage = JSON.stringify([
    { entry: 'badge', language: 'fr', text: 'le petit nombre rouge' },
  ])
  const unknownKey = JSON.stringify([
    { entry: 'badge', language: 'en', text: 'a count', expected: 'badge' },
  ])

  // Act
  const messages = [twice, unknownLanguage, unknownKey].map((text) => {
    try {
      parseQuestions(text)
      return 'accepted'
    } catch (error) {
      return error instanceof Error ? error.message.split('\n')[1] : 'other'
    }
  })

  // Assert
  expect(messages).toEqual([
    '- 1: badge has a second question in language en.',
    '- 0.language: Invalid option: expected one of "en"|"ja"',
    '- 0: Unrecognized key: "expected"',
  ])
})

test('the entries of an entry list give the texts a question must not copy: name, other names, both kinds of phrase, definition, use and checks', () => {
  // Arrange
  const entry = {
    title: 'Badge',
    otherNames: ['Count badge'],
    describedAs: ['a number on an icon'],
    describedAsJa: ['アイコンの角の数字'],
    definition: 'A badge is a very small count.',
    usedFor: 'It shows how many.',
    checks: ['The count is read out.'],
  }

  // Act
  const texts = textsOfEntry(entry)

  // Assert
  expect(texts).toEqual([
    'Badge',
    'Count badge',
    'a number on an icon',
    'アイコンの角の数字',
    'A badge is a very small count.',
    'It shows how many.',
    'The count is read out.',
  ])
})

// What follows reads the files of the site, so that a new entry or a new question is judged at once

test('no question of the search proof repeats a run of its entry’s text: four words in English, eight characters in Japanese', () => {
  // Arrange
  const catalog = loadCatalog()
  const activeQuestions = splitByLiveness(
    readQuestions(),
    new Set(catalog.entries.map((entry) => entry.id)),
  ).active

  // Act
  const copies = activeQuestions.flatMap((question) => {
    const entry = catalog.entries.find(({ id }) => id === question.entry)
    // An active question has its entry, so a missing one is no copy to report here
    if (entry === undefined) {
      return []
    }
    const run = sharedRun(question, textsOfEntry(entry))
    return run === undefined
      ? []
      : [`${question.entry}:${question.language} copies "${run}"`]
  })

  // Assert
  expect(copies).toEqual([])
})

test('no question of the search proof is only the name of an entry or one of its other names', () => {
  // Arrange
  const catalog = loadCatalog()
  const names = catalog.entries.flatMap((entry) => [
    entry.title,
    ...entry.otherNames,
  ])

  // Act
  const justNames = readQuestions()
    .filter((question) => isOnlyAName(question, names))
    .map((question) => `${question.entry}:${question.language}`)

  // Assert
  expect(justNames).toEqual([])
})

test('the search proof asks at least one question for every three live entries', () => {
  // Arrange
  const catalog = loadCatalog()
  const liveEntryIds = new Set(catalog.entries.map((entry) => entry.id))

  // Act
  const asked = splitByLiveness(readQuestions(), liveEntryIds).active.length
  const required = requiredQuestionCount(catalog.entries.length)

  // Assert
  expect(asked).toBeGreaterThanOrEqual(required)
})

test('half of the live questions are English and half Japanese, give or take one', () => {
  // Arrange
  const catalog = loadCatalog()
  const liveEntryIds = new Set(catalog.entries.map((entry) => entry.id))

  // Act
  const gap = languageGap(splitByLiveness(readQuestions(), liveEntryIds).active)

  // Assert
  expect(gap).toBeLessThanOrEqual(1)
})

test('half of all the questions, the pending ones too, are English and half Japanese, so that the batch that brings a pending question keeps the halves', () => {
  // Arrange
  const questions = readQuestions()

  // Act
  const gap = languageGap(questions)

  // Assert
  expect(gap).toBeLessThanOrEqual(1)
})

/** The routes of a made-up site, as the search ranks them. */
const BADGE = '/atlas/components/badge'
const DRAWER = '/atlas/components/drawer'

test('puts the rank of the entry a question asks for into the proof, with the first three pages the search gave', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    {
      entry: 'badge',
      language: 'en',
      text: 'the little red number on an app icon',
    },
    {
      entry: 'drawer',
      language: 'ja',
      text: '画面の端からすっと出てくる板のようなもの',
    },
  ]

  // Act
  const proof = proofOf({
    ranking: 'words and meaning',
    liveEntries: 2,
    indexedPages: 5,
    pending: 1,
    questions,
    addressOf: new Map([
      ['badge', BADGE],
      ['drawer', DRAWER],
    ]),
    routesOf: [
      [
        '/atlas/components',
        '/atlas/components/alert',
        '/atlas/components/skeleton',
        '/atlas/components/tag',
        BADGE,
      ],
      [DRAWER, BADGE],
    ],
  })

  // Assert
  expect(proof.questions).toEqual([
    {
      entry: 'badge',
      language: 'en',
      text: 'the little red number on an app icon',
      address: BADGE,
      rank: 5,
      top3: [
        '/atlas/components',
        '/atlas/components/alert',
        '/atlas/components/skeleton',
      ],
      hit: false,
    },
    {
      entry: 'drawer',
      language: 'ja',
      text: '画面の端からすっと出てくる板のようなもの',
      address: DRAWER,
      rank: 1,
      top3: [DRAWER, BADGE],
      hit: true,
    },
  ])
})

test('counts a question whose entry the search did not rank at all as a miss with no rank', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    {
      entry: 'drawer',
      language: 'ja',
      text: '画面の端からすっと出てくる板のようなもの',
    },
  ]

  // Act
  const proof = proofOf({
    ranking: 'words and meaning',
    liveEntries: 1,
    indexedPages: 3,
    pending: 0,
    questions,
    addressOf: new Map([['drawer', DRAWER]]),
    routesOf: [[]],
  })

  // Assert
  expect(proof.questions[0]).toMatchObject({ rank: null, top3: [], hit: false })
  expect(proof.totals.japanese).toEqual({ active: 1, hits: 0, hitRate: 0 })
})

test('totals the hits of all the questions and of each language, with the share to four places', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    { entry: 'badge', language: 'en', text: 'one' },
    { entry: 'drawer', language: 'en', text: 'two' },
    { entry: 'alert', language: 'en', text: 'three' },
    { entry: 'tag', language: 'ja', text: '四' },
  ]

  // Act
  const proof = proofOf({
    ranking: 'words and meaning',
    liveEntries: 4,
    indexedPages: 9,
    pending: 2,
    questions,
    addressOf: new Map([
      ['badge', BADGE],
      ['drawer', DRAWER],
      ['alert', '/atlas/components/alert'],
      ['tag', '/atlas/components/tag'],
    ]),
    routesOf: [[BADGE], [DRAWER], [], ['/atlas/components/tag']],
  })

  // Assert
  expect(proof.totals).toEqual({
    liveEntries: 4,
    indexedPages: 9,
    pending: 2,
    all: { active: 4, hits: 3, hitRate: 0.75 },
    english: { active: 3, hits: 2, hitRate: 0.6667 },
    japanese: { active: 1, hits: 1, hitRate: 1 },
  })
})

test('refuses to pair the questions with answers when there are not as many answers as questions', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    { entry: 'badge', language: 'en', text: 'one' },
  ]

  // Act
  const pairing = () =>
    proofOf({
      ranking: 'words and meaning',
      liveEntries: 1,
      indexedPages: 1,
      pending: 0,
      questions,
      addressOf: new Map([['badge', BADGE]]),
      routesOf: [],
    })

  // Assert
  expect(pairing).toThrow('1 questions were asked and 0 answers came back.')
})

test('the proof passes at 19 hits of 20 questions and fails at 18, whatever the rounding of the share', () => {
  // Arrange
  const proofWith = (hits: number, active: number) =>
    parseProof(
      JSON.stringify({
        topRanks: 3,
        requiredHitPercent: 95,
        ranking: 'words and meaning',
        totals: {
          liveEntries: active,
          indexedPages: active,
          pending: 0,
          all: { active, hits, hitRate: hits / active },
          english: { active, hits, hitRate: hits / active },
          japanese: { active: 0, hits: 0, hitRate: 1 },
        },
        questions: [],
      }),
    )

  // Act
  const results = [
    proofPasses(proofWith(19, 20)),
    proofPasses(proofWith(18, 20)),
    proofPasses(proofWith(57, 60)),
    proofPasses(proofWith(56, 60)),
  ]

  // Assert
  expect(results).toEqual([true, false, true, false])
})

test('the proof file refuses a key it does not know', () => {
  // Arrange
  const text = JSON.stringify({ topRanks: 3, requiredHitPercent: 95, extra: 1 })

  // Act
  const parsing = () => parseProof(text)

  // Assert
  expect(parsing).toThrow('lib/search-results.json is wrong')
})

test('the recorded results are those of the questions asked now: the same entries, languages and words, in the order of the question file, with the counts of the live entries', () => {
  // Arrange
  const catalog = loadCatalog()
  const { active, pending } = splitByLiveness(
    readQuestions(),
    new Set(catalog.entries.map((entry) => entry.id)),
  )

  // Act
  const proof = readProof()

  // Assert
  expect(
    proof.questions.map(({ entry, language, text }) => ({
      entry,
      language,
      text,
    })),
  ).toEqual(active)
  expect(proof.totals.liveEntries).toBe(catalog.entries.length)
  expect(proof.totals.pending).toBe(pending.length)
  expect(proof.totals.all.active).toBe(active.length)
})

test('every recorded result agrees with itself: a hit is a rank of three or less, the first three pages start the list, and the totals add up', () => {
  // Arrange
  const proof = readProof()

  // Act
  const disagreements = proof.questions.flatMap((result) => {
    const hit = result.rank !== null && result.rank <= 3
    const listedFirst = result.rank !== null && result.rank <= 3
    // The entry's own page stands in the first three exactly when the question hit
    const inTopThree = result.top3.includes(result.address)
    return hit === result.hit && listedFirst === inTopThree
      ? []
      : [`${result.entry}:${result.language}`]
  })
  const hits = proof.questions.filter(({ hit }) => hit).length

  // Assert
  expect(disagreements).toEqual([])
  expect(proof.totals.all.hits).toBe(hits)
  expect(proof.totals.english.active + proof.totals.japanese.active).toBe(
    proof.totals.all.active,
  )
})

test('the recorded results were ranked as the search box ranks, by the words and the meaning layer, so that a proof of the words alone is never the proof', () => {
  // Arrange
  const proof = readProof()

  // Act
  const { ranking } = proof

  // Assert
  expect(ranking).toBe('words and meaning')
})

test('at least 95 in 100 of the active questions find their entry among the first three results of the site’s search', () => {
  // Arrange
  const proof = readProof()

  // Act
  const passes = proofPasses(proof)

  // Assert
  expect(passes).toBe(true)
})
