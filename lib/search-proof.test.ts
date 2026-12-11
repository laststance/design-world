import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { z } from 'zod'

import {
  entryAddress,
  entryById,
  loadCatalog,
  shownVariantsOf,
} from './catalog.ts'
import type { Catalog } from './catalog.ts'
import { vercelSourcesMayMatchOneAddress } from './host-headers.ts'
import { AREA_IDS } from './schemas.ts'
import {
  DEVELOPMENT_QUESTION_FILES,
  parseDevQuestions,
} from './search-dev-set.ts'
import { flaggedQuestions, nearRepeatsOf } from './search-proof-guards.ts'
import {
  charactersOf,
  differencesOf,
  isQuestionOnlyAName,
  languageGap,
  parseProof,
  parseQuestions,
  proofOf,
  proofPasses,
  questionsHashOf,
  readProof,
  readQuestions,
  requiredQuestionCount,
  sharedRun,
  splitByLiveness,
  textsNotToCopy,
  wordsOf,
} from './search-proof.ts'
import type { SearchQuestion } from './search-proof.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Finds the waiting questions whose entry the site retired: merged into another entry or taken out, so that the
 * address of its page is now the source of a redirect of `vercel.json`. Such a question would wait for ever, and the
 * proof would rank one question fewer with no test failing (#722, #753), so the test of the question file fails on each
 * one: the pull request that merges or retires an entry points the entry's questions to the entry that takes it in.
 *
 * It stands here and not in `lib/search-proof.ts`, which `tests/site/search-proof.spec.ts` imports: Playwright loads
 * that module, and a value of `lib/catalog.ts` there would load Blume's TypeScript, which Playwright cannot load from
 * `node_modules`. A waiting entry has no area on the site, so the address of its page is tried in every area.
 *
 * @param pending - The questions that wait for their entry ({@link splitByLiveness}). A live entry that kept its id in
 * another area leaves a redirect from its old page, and its questions are active, so they are never handed in here.
 * @param redirectSources - The sources of the redirects of `vercel.json`, matched as Vercel matches an address
 * ({@link vercelSourcesMayMatchOneAddress}).
 * @returns The questions of retired entries, in the order given.
 *
 * @example
 * ```ts
 * questionsOfRetiredEntries(pending, ['/atlas/components/side-sheet']).map((question) => question.entry)
 * // => ['side-sheet']
 * ```
 */
function questionsOfRetiredEntries(
  pending: readonly SearchQuestion[],
  redirectSources: readonly string[],
): SearchQuestion[] {
  // A question is of a retired entry when its entry's page, in any area, is a redirect's source
  return pending.filter((question) =>
    AREA_IDS.some((area) =>
      redirectSources.some((source) =>
        vercelSourcesMayMatchOneAddress(
          source,
          entryAddress(area, question.entry),
        ),
      ),
    ),
  )
}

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

test('a question that waits for an entry merged into another, whose page now redirects, is named by its entry and language, and a question of an entry still to come is not', () => {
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
    {
      entry: 'side-sheet',
      language: 'ja',
      text: '画面の横から出てくる細長い板',
    },
  ]
  const { pending } = splitByLiveness(questions, new Set(['badge']))

  // Act
  const waitingForEver = questionsOfRetiredEntries(pending, [
    '/atlas/components/side-sheet',
    '/atlas/components/side-sheet.md',
  ]).map((question) => `${question.entry}:${question.language}`)

  // Assert
  expect(waitingForEver).toEqual(['side-sheet:ja'])
})

test('a question of an entry that moved to another area and kept its id is still asked, though its old page redirects', () => {
  // Arrange
  const questions: SearchQuestion[] = [
    {
      entry: 'toast',
      language: 'en',
      text: 'the little message that pops up in a corner and goes away',
    },
  ]
  const { active, pending } = splitByLiveness(questions, new Set(['toast']))

  // Act
  const waitingForEver = questionsOfRetiredEntries(pending, [
    '/atlas/ux/toast',
  ]).map((question) => `${question.entry}:${question.language}`)

  // Assert
  expect(active.map((question) => question.entry)).toEqual(['toast'])
  expect(waitingForEver).toEqual([])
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
    isQuestionOnlyAName(question, names),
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

test('the entries of an entry list give the texts a question must not copy: everything the development sets read, and the Japanese names', () => {
  // Arrange
  const entry = {
    title: 'Badge',
    otherNames: ['Count badge'],
    namesJa: [{ name: 'バッジ', url: 'https://example.test/badge' }],
    describedAs: ['a number on an icon'],
    describedAsJa: ['アイコンの角の数字'],
    definition: 'A badge is a very small count.',
    usedFor: 'It shows how many.',
    checks: ['The count is read out.'],
    notTheSameAs: [
      { entry: 'tag', difference: 'A tag names, a badge counts.' },
    ],
    read: [
      {
        title: 'Badges',
        url: 'https://example.test/read',
        publisher: 'Example',
        kind: 'article',
        lookFor: 'The count.',
      },
    ],
    see: [
      {
        title: 'A badge',
        url: 'https://example.test/see',
        publisher: 'Example',
        kind: 'article',
        lookFor: 'The corner.',
      },
    ],
  }
  const variants = [{ title: 'Dot', keptBecause: 'It needs no number.' }]

  // Act
  const texts = textsNotToCopy(entry, variants)

  // Assert
  expect(texts).toEqual([
    'Badge',
    'A badge is a very small count.',
    'Count badge',
    'a number on an icon',
    'アイコンの角の数字',
    'It shows how many.',
    'The count is read out.',
    'A tag names, a badge counts.',
    'Badges',
    'The count.',
    'A badge',
    'The corner.',
    'Dot',
    'It needs no number.',
    'バッジ',
  ])
})

// What follows reads the files of the site, so that a new entry or a new question is judged at once

/**
 * A proof of two questions, as {@link proofOf} makes it, for the tests of what differs between two proofs.
 *
 * @param ranks - The rank of each of the two questions' entries.
 * @param hash - The hash of the questions ranked.
 * @returns The proof.
 */
function proofOfTwoQuestions(
  ranks: [number | null, number | null],
  hash: string,
) {
  return proofOf({
    questionsSha256: hash,
    ranking: 'words and meaning',
    liveEntries: 2,
    indexedPages: 4,
    pending: 0,
    questions: [
      { entry: 'badge', language: 'en', text: 'one' },
      { entry: 'drawer', language: 'ja', text: '二' },
    ],
    addressOf: new Map([
      ['badge', BADGE],
      ['drawer', DRAWER],
    ]),
    routesOf: ranks.map((rank) =>
      rank === null
        ? ['/atlas/other']
        : [
            ...Array(rank - 1).fill('/atlas/other'),
            rank === 1 ? BADGE : DRAWER,
          ],
    ),
  })
}

test('finds no difference between a proof and itself', () => {
  // Arrange
  const proof = proofOfTwoQuestions([1, 2], 'a'.repeat(64))

  // Act
  const differences = differencesOf(proof, proof)

  // Assert
  expect(differences).toEqual([])
})

test('names a question whose rank moved by its entry and language, with the pages first, and the totals and the hash that moved, and never a word', () => {
  // Arrange
  const committed = proofOfTwoQuestions([1, 2], 'a'.repeat(64))
  const fresh = proofOfTwoQuestions([1, 5], 'b'.repeat(64))

  // Act
  const differences = differencesOf(committed, fresh)

  // Assert
  expect(differences).toEqual([
    `questionsSha256: ${'a'.repeat(64)} -> ${'b'.repeat(64)}`,
    'totals.all.hits: 2 -> 1',
    'totals.japanese.hits: 1 -> 0',
    'drawer:ja: rank 2 -> 5, first /atlas/other, /atlas/components/drawer -> /atlas/other, /atlas/other, /atlas/other',
  ])
})

test('names a question that only one of the two proofs holds, in either direction', () => {
  // Arrange
  const both = proofOfTwoQuestions([1, 2], 'a'.repeat(64))
  const first = {
    ...both,
    questions: both.questions.slice(0, 1),
  }

  // Act
  const lacking = differencesOf(first, both)
  const surplus = differencesOf(both, first)

  // Assert
  expect(lacking).toEqual(['drawer:ja: not in the committed results'])
  expect(surplus).toEqual(['drawer:ja: not in the fresh ranking'])
})

/**
 * The questions that the proof's checks flag and that wait for their replacement, each as `entry:language rule`, in the
 * order of the file. The list is empty: the 22 questions that the checks flagged when they were widened (#357) were
 * replaced by a writer who saw only an entry's title and its area (README, "The search proof"), the replacements were
 * frozen, and no question is flagged now. A question flagged that is not listed fails the test below; a list that holds
 * ids holds questions that await a writer who has never seen the entry's text, and says so in the pull request.
 */
const FLAGGED_AND_AWAITING_REPLACEMENT: string[] = []

test('the questions that the proof’s checks flag are the ones listed as awaiting their replacement, and none is listed: a name held, or a run of the entry’s texts copied, whatever the entry’s page, its sources and its variants say', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const flagged = flaggedQuestions(readQuestions(), (id) => {
    const entry = entryById(catalog, id)
    return entry === undefined
      ? undefined
      : { entry, variants: shownVariantsOf(catalog, entry) }
  }).map(({ entryId, language, rule }) => `${entryId}:${language} ${rule}`)

  // Assert
  expect(flagged).toEqual(FLAGGED_AND_AWAITING_REPLACEMENT)
})

test('no question of the search proof is only the name of an entry, one of its other names or one of its kinds', () => {
  // Arrange
  const catalog = catalogOnce()
  const names = catalog.entries.flatMap((entry) => [
    entry.title,
    ...entry.otherNames,
    ...(entry.kinds ?? []),
  ])

  // Act
  const justNames = readQuestions()
    .filter((question) => isQuestionOnlyAName(question, names))
    .map((question) => `${question.entry}:${question.language}`)

  // Assert
  expect(justNames).toEqual([])
})

test('the search proof asks at least one question for every three live entries', () => {
  // Arrange
  const catalog = catalogOnce()
  const liveEntryIds = new Set(catalog.entries.map((entry) => entry.id))

  // Act
  const asked = splitByLiveness(readQuestions(), liveEntryIds).active.length
  const required = requiredQuestionCount(catalog.entries.length)

  // Assert
  expect(asked).toBeGreaterThanOrEqual(required)
})

test('no question of the search proof waits for an entry the site retired, so that the pull request that merges or retires an entry points its questions to the entry that takes it in', () => {
  // Arrange
  const catalog = catalogOnce()
  const { pending } = splitByLiveness(
    readQuestions(),
    new Set(catalog.entries.map((entry) => entry.id)),
  )
  const redirectSources = z
    .object({ redirects: z.array(z.object({ source: z.string() })) })
    .parse(
      JSON.parse(
        readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
      ),
    )
    .redirects.map(({ source }) => source)

  // Act
  const waitingForEver = questionsOfRetiredEntries(
    pending,
    redirectSources,
  ).map((question) => `${question.entry}:${question.language}`)

  // Assert
  expect(waitingForEver).toEqual([])
})

test('half of the live questions are English and half Japanese, give or take one', () => {
  // Arrange
  const catalog = catalogOnce()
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
    questionsSha256: '0'.repeat(64),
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
    questionsSha256: '0'.repeat(64),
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
    questionsSha256: '0'.repeat(64),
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
      questionsSha256: '0'.repeat(64),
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
        questionsSha256: '0'.repeat(64),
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

test('the recorded results are those of the questions asked now: the same entries and languages, in the order of the question file, with the counts of the live entries', () => {
  // Arrange
  const catalog = catalogOnce()
  const { active, pending } = splitByLiveness(
    readQuestions(),
    new Set(catalog.entries.map((entry) => entry.id)),
  )

  // Act
  const proof = readProof()

  // Assert
  expect(
    proof.questions.map(({ entry, language }) => ({ entry, language })),
  ).toEqual(active.map(({ entry, language }) => ({ entry, language })))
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

/**
 * The SHA-256 of the frozen questions ({@link questionsHashOf}: entry, language and words, in the order of the file).
 * Changing it takes a new measure of the proof and the reason in the pull request, with the ids of the questions touched
 * (written at {@link readQuestions}); nobody who has read the questions while the search was tuned changes it.
 */
const FROZEN_QUESTIONS_SHA256 =
  '42de2b5949a5d0aad9cf50d2f1adedfcabadab40877ae3b430081945a4d5c026'

test('the questions are the frozen ones: a question reworded, added, removed or moved fails until the hash is changed on purpose, with a new measure and the reason in the pull request', () => {
  // Arrange
  const questions = readQuestions()

  // Act
  const hash = questionsHashOf(questions)

  // Assert
  expect(hash).toBe(FROZEN_QUESTIONS_SHA256)
})

test('the recorded results were ranked from the frozen questions, so that a results file of other questions is never the proof', () => {
  // Arrange
  const proof = readProof()

  // Act
  const hash = proof.questionsSha256

  // Assert
  expect(hash).toBe(FROZEN_QUESTIONS_SHA256)
})

test('no development question nearly repeats a question of the proof of the same entry and language, by a run of four words or eight characters or by an overlap of 0.6 of the shorter one’s content words or character pairs: the exam is not in the practice book', () => {
  // Arrange
  const developmentQuestions = DEVELOPMENT_QUESTION_FILES.flatMap((file) =>
    parseDevQuestions(JSON.parse(readFileSync(file, 'utf8'))).map(
      (question) => ({ ...question, id: `${file} ${question.id}` }),
    ),
  )

  // Act
  const pairs = nearRepeatsOf(readQuestions(), developmentQuestions).map(
    ({ entryId, language, developmentId }) =>
      `${entryId}:${language} is repeated by ${developmentId}`,
  )

  // Assert
  expect(pairs).toEqual([])
})

test('at least 95 in 100 of the active questions find their entry among the first three results of the site’s search', () => {
  // Arrange
  const proof = readProof()

  // Act
  const passes = proofPasses(proof)

  // Assert
  expect(passes).toBe(true)
})
