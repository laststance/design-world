import { expect, test } from 'vitest'

import { shardOfTestAt, testsOfOtherShards } from './e2e-shard.ts'

test('deals the tests out one by one, so that tests that lie side by side go to different shards', () => {
  // Arrange
  const total = 4

  // Act
  const shards = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((index) =>
    shardOfTestAt(index, total),
  )

  // Assert
  expect(shards).toEqual([1, 2, 3, 4, 1, 2, 3, 4, 1])
})

test('keeps for a shard the tests it is dealt, and excludes the tests of every other shard', () => {
  // Arrange
  const tests = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

  // Act
  const excludedFromFirst = testsOfOtherShards(tests, { current: 1, total: 3 })
  const excludedFromSecond = testsOfOtherShards(tests, { current: 2, total: 3 })
  const excludedFromThird = testsOfOtherShards(tests, { current: 3, total: 3 })

  // Assert
  expect(excludedFromFirst).toEqual(['b', 'c', 'e', 'f'])
  expect(excludedFromSecond).toEqual(['a', 'c', 'd', 'f', 'g'])
  expect(excludedFromThird).toEqual(['a', 'b', 'd', 'e', 'g'])
})

test('runs every test of a suite of 13000 tests, about the size of the Chromium project, in exactly one of its 20 jobs, 650 in each', () => {
  // Arrange
  const tests = Array.from({ length: 13000 }, (_unused, index) => index)

  // Act
  const runsOfEachTest = new Map<number, number>()
  const sizes: number[] = []
  // Each shard keeps the tests that it does not exclude
  for (let current = 1; current <= 20; current += 1) {
    const excluded = new Set(testsOfOtherShards(tests, { current, total: 20 }))
    const kept = tests.filter((candidate) => !excluded.has(candidate))
    sizes.push(kept.length)
    // Count each run of a test
    for (const keptTest of kept) {
      runsOfEachTest.set(keptTest, (runsOfEachTest.get(keptTest) ?? 0) + 1)
    }
  }

  // Assert
  expect(sizes).toEqual(Array.from({ length: 20 }, () => 650))
  expect(runsOfEachTest.size).toBe(13000)
  expect([...runsOfEachTest.values()].every((runs) => runs === 1)).toBe(true)
})

test('gives a shard one test more than another when the tests do not divide evenly, never more', () => {
  // Arrange
  const tests = Array.from({ length: 10 }, (_unused, index) => index)

  // Act
  const sizes = [1, 2, 3, 4].map(
    (current) =>
      tests.length - testsOfOtherShards(tests, { current, total: 4 }).length,
  )

  // Assert
  expect(sizes).toEqual([3, 3, 2, 2])
})

test('refuses a shard that is not a whole number from 1 to its total, which would run nothing or everything', () => {
  // Arrange
  const tests = ['a', 'b']

  // Act
  const zero = (): string[] =>
    testsOfOtherShards(tests, { current: 0, total: 2 })
  const beyond = (): string[] =>
    testsOfOtherShards(tests, { current: 3, total: 2 })
  const fractional = (): string[] =>
    testsOfOtherShards(tests, { current: 1.5, total: 2 })

  // Assert
  expect(zero).toThrow(
    'Shard 0 of 2 is not a whole number from 1 to the total.',
  )
  expect(beyond).toThrow(
    'Shard 3 of 2 is not a whole number from 1 to the total.',
  )
  expect(fractional).toThrow(
    'Shard 1.5 of 2 is not a whole number from 1 to the total.',
  )
})
