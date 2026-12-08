import { expect, test } from 'vitest'

import {
  bagPiecesOf,
  embedMeaning,
  fuseMeaning,
  meaningDataOf,
  meaningScoresOf,
  packMeaning,
  parseMeaning,
  quantiseVectors,
  holdsJapanese,
  rerankFused,
} from './search-meaning.ts'
import type { MeaningParts } from './search-meaning.ts'

/** Two directions of a made-up two-number space: "cat" and "feline" point along the first, "dog" along the second. */
const MADE_UP_PIECES: readonly (readonly [string, number])[] = [
  ['▁cat', -1],
  ['▁feline', -1],
  ['▁dog', -1],
  ['▁pet', -1],
]

/**
 * Makes a made-up table of four pieces in two numbers: "cat" and "feline" along the first, "dog" along the second,
 * "pet" between them.
 *
 * @param routes - The entries, each with the texts of its three bags.
 * @returns Parts a test can pack and parse.
 */
function madeUpParts(
  routes: readonly { route: string; bags: readonly string[] }[],
): MeaningParts {
  const base: MeaningParts = {
    bagPieces: [],
    bagScales: new Float32Array(0),
    bags: new Int8Array(0),
    dim: 2,
    pieces: MADE_UP_PIECES,
    routes: [],
    scales: new Float32Array([1 / 127, 1 / 127, 1 / 127, 1 / 127]),
    table: new Int8Array([127, 0, 120, 30, 0, 127, 90, 90]),
  }
  const data = meaningDataOf(base)
  const vectors = routes.flatMap(({ bags }) =>
    bags.map((text) => embedMeaning(data, text)),
  )
  const { rows, scales } = quantiseVectors(vectors)
  return {
    ...base,
    bagPieces: routes.flatMap(({ bags }) =>
      bags.map((text) => bagPiecesOf(data.unigram, text)),
    ),
    bagScales: scales,
    bags: rows,
    routes: routes.map(({ route }) => route),
  }
}

test('reads back the table, the pieces, the entries’ vectors and the pieces of their texts that were packed', () => {
  // Arrange
  const parts = madeUpParts([
    { bags: ['cat', 'cat', 'cat'], route: '/atlas/a' },
    { bags: ['dog', 'dog', 'dog'], route: '/atlas/b' },
  ])

  // Act
  const data = parseMeaning(packMeaning(parts))

  // Assert
  expect(data.dim).toBe(2)
  expect(data.routes).toEqual(['/atlas/a', '/atlas/b'])
  expect([...data.table]).toEqual([127, 0, 120, 30, 0, 127, 90, 90])
  expect(data.unigram.pieces).toEqual(['▁cat', '▁feline', '▁dog', '▁pet'])
  // Two entries, three vectors each, two numbers in each
  expect(data.bags.length).toBe(12)
  // Each text of the first entry is "cat" (piece 0), of the second "dog" (piece 2)
  expect(data.bagPieces.map((pieces) => [...pieces])).toEqual([
    [0],
    [0],
    [0],
    [2],
    [2],
    [2],
  ])
})

test('refuses bytes that are no meaning file, and a file cut short', () => {
  // Arrange
  const bytes = packMeaning(
    madeUpParts([{ bags: ['cat', 'cat', 'cat'], route: '/a' }]),
  )

  // Act
  const readNoise = () => parseMeaning(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))
  const readCut = () => parseMeaning(bytes.subarray(0, bytes.length - 3))

  // Assert
  expect(readNoise).toThrow('Not a meaning file')
  expect(readCut).toThrow('The meaning file is cut short')
})

test('gives a text of a word the table knows a vector of length one, and a text it knows nothing of the zero vector', () => {
  // Arrange
  const data = meaningDataOf(madeUpParts([]))

  // Act
  const known = embedMeaning(data, 'cat')
  const unknown = embedMeaning(data, '★')

  // Assert
  expect(Math.hypot(...known)).toBeCloseTo(1, 5)
  expect([...unknown]).toEqual([0, 0])
})

test('scores the entry whose vectors point where the question points above the entry that points elsewhere', () => {
  // Arrange
  const data = parseMeaning(
    packMeaning(
      madeUpParts([
        { bags: ['cat', 'cat', 'cat'], route: '/atlas/cat' },
        { bags: ['dog', 'dog', 'dog'], route: '/atlas/dog' },
      ]),
    ),
  )

  // Act
  const [forCat = 0, forDog = 0] = meaningScoresOf(
    data,
    embedMeaning(data, 'feline'),
  )

  // Assert
  expect(forCat).toBeCloseTo(0.97, 2)
  expect(forDog).toBeCloseTo(0.24, 2)
})

test('puts the entry that is close in meaning above an entry the words rank higher by a little', () => {
  // Arrange
  const routes = ['/atlas/a', '/atlas/b']
  const words = [
    { route: '/atlas/a', tier: 0, value: 10 },
    { route: '/atlas/b', tier: 0, value: 9 },
  ]
  const scores = new Float32Array([0.1, 0.9])

  // Act
  const fused = fuseMeaning(words, scores, routes, 12)

  // Assert
  expect(fused).toEqual(['/atlas/b', '/atlas/a'])
})

test('keeps the page the question names above an entry that is closer in meaning', () => {
  // Arrange
  const routes = ['/atlas/named', '/atlas/close']
  const words = [
    { route: '/atlas/close', tier: 0, value: 20 },
    { route: '/atlas/named', tier: 3, value: 5 },
  ]
  const scores = new Float32Array([0, 1])

  // Act
  const fused = fuseMeaning(words, scores, routes, 12)

  // Assert
  expect(fused).toEqual(['/atlas/named', '/atlas/close'])
})

test('lists no entry that no word found, however close in meaning it is, so that every row holds a word of the question', () => {
  // Arrange
  const routes = ['/atlas/found', '/atlas/unfound']
  const words = [{ route: '/atlas/found', tier: 0, value: 4 }]
  const scores = new Float32Array([0, 1])

  // Act
  const fused = fuseMeaning(words, scores, routes, 12)

  // Assert
  expect(fused).toEqual(['/atlas/found'])
})

test('finds nothing for a question that no word found, so that a sentence of little words still meets the miss', () => {
  // Arrange
  const scores = new Float32Array([1, 0.5])

  // Act
  const fused = fuseMeaning([], scores, ['/atlas/a', '/atlas/b'], 12)

  // Assert
  expect(fused).toEqual([])
})

test('gives back no more pages than the limit', () => {
  // Arrange
  const routes = ['/a', '/b', '/c']
  const words = routes.map((route, place) => ({
    route,
    tier: 0,
    value: 3 - place,
  }))

  // Act
  const fused = fuseMeaning(words, new Float32Array([0, 0, 0]), routes, 2)

  // Assert
  expect(fused).toEqual(['/a', '/b'])
})

/**
 * Makes the meaning files of the reranker's tests: "/atlas/far" holds "dog" in each text, "/atlas/close" holds "cat",
 * which points nearly where "feline" points.
 *
 * @returns The files, read as the dialog reads them.
 */
function farAndCloseEntries() {
  return parseMeaning(
    packMeaning(
      madeUpParts([
        { bags: ['dog', 'dog', 'dog'], route: '/atlas/far' },
        { bags: ['cat', 'cat', 'cat'], route: '/atlas/close' },
      ]),
    ),
  )
}

test('puts an entry whose texts hold a piece close to an English question above an entry the fusion kept first on the words', () => {
  // Arrange
  const data = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 0, value: 1 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(data, 'feline')

  // Act
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )
  const reranked = rerankFused(fused, words, data, query, 'feline')

  // Assert
  expect(fused).toEqual(['/atlas/far', '/atlas/close'])
  expect(reranked).toEqual(['/atlas/close', '/atlas/far'])
})

test("keeps a question that holds a Japanese character in the fused order until the Japanese table has arrived, since round 11's reranker did not hold on Japanese questions", () => {
  // Arrange
  const data = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 0, value: 1 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(data, 'feline 猫')
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )

  // Act
  const reranked = rerankFused(fused, words, data, query, 'feline 猫')

  // Assert
  expect(reranked).toEqual(['/atlas/far', '/atlas/close'])
})

test('keeps the page the question names first whatever the reranker says of the others', () => {
  // Arrange
  const data = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 3, value: 1 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(data, 'feline')
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )

  // Act
  const reranked = rerankFused(fused, words, data, query, 'feline')

  // Assert
  expect(reranked).toEqual(['/atlas/far', '/atlas/close'])
})

test('leaves the rows below the first thirty where the fusion put them, however close in meaning their entry is', () => {
  // Arrange
  const data = farAndCloseEntries()
  // Thirty pages that are no entry, which the words rank above the close entry
  const pages = Array.from({ length: 30 }, (_, place) => ({
    route: `/page-${String(place).padStart(2, '0')}`,
    tier: 0,
    value: 1 - place / 100,
  }))
  const words = [...pages, { route: '/atlas/close', tier: 0, value: 0.01 }]
  const query = embedMeaning(data, 'feline')
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )

  // Act
  const reranked = rerankFused(fused, words, data, query, 'feline')

  // Assert
  expect(fused.at(30)).toBe('/atlas/close')
  expect(reranked.at(30)).toBe('/atlas/close')
  expect(reranked.length).toBe(31)
})

test('puts an entry close to a Japanese question in both tables above an entry the fusion kept first on the words, once the Japanese table has arrived', () => {
  // Arrange
  const data = farAndCloseEntries()
  const japanese = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 0, value: 1 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(data, 'feline 猫')
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )

  // Act
  const reranked = rerankFused(fused, words, data, query, 'feline 猫', japanese)

  // Assert
  expect(fused).toEqual(['/atlas/far', '/atlas/close'])
  expect(reranked).toEqual(['/atlas/close', '/atlas/far'])
})

test('reads a Japanese question in the Japanese table in lower case, as its model reads a text, so that capitals typed in it change nothing', () => {
  // Arrange
  const data = farAndCloseEntries()
  const japanese = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 0, value: 1 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const fusedOf = (term: string) =>
    fuseMeaning(
      words,
      meaningScoresOf(data, embedMeaning(data, term)),
      data.routes,
      48,
    )

  // Act
  const lower = rerankFused(
    fusedOf('feline 猫'),
    words,
    data,
    embedMeaning(data, 'feline 猫'),
    'feline 猫',
    japanese,
  )
  const upper = rerankFused(
    fusedOf('feline 猫'),
    words,
    data,
    embedMeaning(data, 'feline 猫'),
    'FELINE 猫',
    japanese,
  )

  // Assert
  expect(upper).toEqual(lower)
})

test("keeps a page that is no entry in its place for a Japanese question, the entries around it taking the reranker's order, so that a page about a decision or a pick is not pushed down by a weight no question taught", () => {
  // Arrange
  const data = farAndCloseEntries()
  const japanese = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 0, value: 1 },
    { route: '/decisions/a-page', tier: 0, value: 0.9 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(data, 'feline 猫')
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )

  // Act
  const reranked = rerankFused(fused, words, data, query, 'feline 猫', japanese)

  // Assert
  expect(fused).toEqual(['/atlas/far', '/decisions/a-page', '/atlas/close'])
  expect(reranked).toEqual(['/atlas/close', '/decisions/a-page', '/atlas/far'])
})

test('puts an English question in the same order whether or not the Japanese table has arrived, so that a reader who asks in English alone is ranked as before', () => {
  // Arrange
  const data = farAndCloseEntries()
  const japanese = farAndCloseEntries()
  const words = [
    { route: '/atlas/far', tier: 0, value: 1 },
    { route: '/decisions/a-page', tier: 0, value: 0.9 },
    { route: '/atlas/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(data, 'feline')
  const fused = fuseMeaning(
    words,
    meaningScoresOf(data, query),
    data.routes,
    48,
  )

  // Act
  const without = rerankFused(fused, words, data, query, 'feline')
  const withTable = rerankFused(fused, words, data, query, 'feline', japanese)

  // Assert
  expect(withTable).toEqual(without)
})

test('tells a question that holds a Japanese character from one that holds none, so that the dialog fetches the Japanese table for the first alone', () => {
  // Arrange
  const questions = [
    'a drawer that slides in',
    '引き出しのように出る',
    'カード',
    'ひらがな',
    'x 漢',
  ]

  // Act
  const holds = questions.map((question) => holdsJapanese(question))

  // Assert
  expect(holds).toEqual([false, true, true, true, true])
})

test('ranks identically on 16-number SIMD tables as on 2-number scalar tables', () => {
  // Arrange
  const dim = 16
  const row = (first: number, second: number): number[] => [
    first,
    second,
    ...Array.from({ length: dim - 2 }, () => 0),
  ]
  const base: MeaningParts = {
    bagPieces: [],
    bagScales: new Float32Array(0),
    bags: new Int8Array(0),
    dim,
    pieces: MADE_UP_PIECES,
    routes: [],
    scales: new Float32Array([1 / 127, 1 / 127, 1 / 127, 1 / 127]),
    table: new Int8Array([
      ...row(127, 0),
      ...row(120, 30),
      ...row(0, 127),
      ...row(90, 90),
    ]),
  }
  const seed = meaningDataOf(base)
  const routeDefs = [
    { bags: ['dog', 'dog', 'dog'], route: '/atlas/components/far' },
    { bags: ['cat', 'cat', 'cat'], route: '/atlas/components/close' },
  ]
  const vectors = routeDefs.flatMap(({ bags }) =>
    bags.map((text) => embedMeaning(seed, text)),
  )
  const { rows, scales } = quantiseVectors(vectors)
  const simdData = parseMeaning(
    packMeaning({
      ...base,
      bagPieces: routeDefs.flatMap(({ bags }) =>
        bags.map((text) => bagPiecesOf(seed.unigram, text)),
      ),
      bagScales: scales,
      bags: rows,
      routes: routeDefs.map(({ route }) => route),
    }),
  )
  const words = [
    { route: '/atlas/components/far', tier: 0, value: 1 },
    { route: '/atlas/components/close', tier: 0, value: 0.2 },
  ]
  const query = embedMeaning(simdData, 'feline pet')

  // Act
  const fused = fuseMeaning(
    words,
    meaningScoresOf(simdData, query),
    simdData.routes,
    48,
  )
  const reranked = rerankFused(fused, words, simdData, query, 'feline pet')

  // Assert
  expect(fused).toEqual(['/atlas/components/far', '/atlas/components/close'])
  expect(reranked).toEqual(['/atlas/components/close', '/atlas/components/far'])
})

test('gives a non-entry page with meaning vectors its score without shifting entry scaling, and still pins it on Japanese queries', () => {
  // Arrange
  const data = parseMeaning(
    packMeaning(
      madeUpParts([
        { bags: ['dog', 'dog', 'dog'], route: '/atlas/components/far' },
        { bags: ['pet', 'pet', 'pet'], route: '/atlas/components/near' },
        { bags: ['cat', 'cat', 'cat'], route: '/systems/cat-system' },
      ]),
    ),
  )
  const japanese = parseMeaning(
    packMeaning(
      madeUpParts([
        { bags: ['dog', 'dog', 'dog'], route: '/atlas/components/far' },
        { bags: ['pet', 'pet', 'pet'], route: '/atlas/components/near' },
      ]),
    ),
  )
  const words = [
    { route: '/systems/cat-system', tier: 0, value: 1 },
    { route: '/atlas/components/far', tier: 0, value: 0.9 },
    { route: '/atlas/components/near', tier: 0, value: 0.85 },
  ]
  const englishQuery = embedMeaning(data, 'feline')
  const japaneseQuery = embedMeaning(data, 'feline 猫')

  // Act
  const englishFused = fuseMeaning(
    words,
    meaningScoresOf(data, englishQuery),
    data.routes,
    48,
  )
  const englishReranked = rerankFused(
    englishFused,
    words,
    data,
    englishQuery,
    'feline',
  )
  const japaneseFused = fuseMeaning(
    [
      { route: '/atlas/components/far', tier: 0, value: 1 },
      { route: '/systems/cat-system', tier: 0, value: 0.7 },
      { route: '/atlas/components/near', tier: 0, value: 0.2 },
    ],
    meaningScoresOf(data, japaneseQuery),
    data.routes,
    48,
  )
  const japaneseReranked = rerankFused(
    japaneseFused,
    [
      { route: '/atlas/components/far', tier: 0, value: 1 },
      { route: '/systems/cat-system', tier: 0, value: 0.7 },
      { route: '/atlas/components/near', tier: 0, value: 0.2 },
    ],
    data,
    japaneseQuery,
    'feline 猫',
    japanese,
  )

  // Assert
  expect(englishFused[0]).toBe('/systems/cat-system')
  expect(englishReranked[0]).toBe('/systems/cat-system')
  // Non-entry page stays at its fused slot on Japanese queries while Atlas entries reorder around it
  expect(japaneseReranked.indexOf('/systems/cat-system')).toBe(
    japaneseFused.indexOf('/systems/cat-system'),
  )
  expect(japaneseReranked.indexOf('/atlas/components/near')).toBeLessThan(
    japaneseReranked.indexOf('/atlas/components/far'),
  )
})
