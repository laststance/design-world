import { expect, test } from 'vitest'

import {
  embedMeaning,
  fuseMeaning,
  meaningDataOf,
  meaningScoresOf,
  packMeaning,
  parseMeaning,
  quantiseVectors,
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
    bagScales: scales,
    bags: rows,
    routes: routes.map(({ route }) => route),
  }
}

test('reads back the table, the pieces and the entries’ vectors that were packed', () => {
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

test('lifts the entry closest in meaning above one the words rank four times higher, since the words count on a gentle scale', () => {
  // Arrange
  const routes = ['/atlas/worded', '/atlas/meant']
  const words = [
    { route: '/atlas/worded', tier: 0, value: 10 },
    { route: '/atlas/meant', tier: 0, value: 2.5 },
  ]
  const scores = new Float32Array([0.1, 0.9])

  // Act
  const fused = fuseMeaning(words, scores, routes, 12)

  // Assert
  expect(fused).toEqual(['/atlas/meant', '/atlas/worded'])
})

test('keeps the order of the words when the entry closest in meaning holds a fifth of the best words value', () => {
  // Arrange
  const routes = ['/atlas/worded', '/atlas/meant']
  const words = [
    { route: '/atlas/worded', tier: 0, value: 10 },
    { route: '/atlas/meant', tier: 0, value: 2 },
  ]
  const scores = new Float32Array([0.1, 0.9])

  // Act
  const fused = fuseMeaning(words, scores, routes, 12)

  // Assert
  expect(fused).toEqual(['/atlas/worded', '/atlas/meant'])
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
