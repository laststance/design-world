import { afterAll, expect, test } from 'vitest'

import {
  countsInstead,
  linesOf,
  NOT_A_SCAN,
  stopsOnAFile,
} from './findings-without-coverage.fixture.ts'
import {
  answerOf,
  findingsWithoutCoverage,
  startScanThread,
} from './findings-without-coverage.ts'

/** The module of the scans the tests run, as a thread imports it. */
const SCANS = new URL('./findings-without-coverage.fixture.ts', import.meta.url)

/** A thread started with the file, as a test file that runs a scan more than once starts it. */
const thread = startScanThread(SCANS)

afterAll(async () => {
  await thread.end()
})

test('gives back the findings of a scan run once in a thread of its own, in the order the scan found them', async () => {
  // Arrange
  const texts = ['b.ts: second', 'a.ts: first']

  // Act
  const found = await findingsWithoutCoverage(SCANS, 'linesOf', [texts])

  // Assert
  expect(found).toEqual(['b.ts: second', 'a.ts: first'])
})

test('a thread started with the test file answers each request with its own findings, two at once too', async () => {
  // Arrange
  const first = ['a.ts: first']
  const second = ['b.ts: second', 'c.ts: third']

  // Act
  const answers = await Promise.all([
    thread.findings('linesOf', [first]),
    thread.findings('linesOf', [second]),
  ])

  // Assert
  expect(answers).toEqual([['a.ts: first'], ['b.ts: second', 'c.ts: third']])
})

test('fails with the words of the error when the scan in the thread stops, so that no stopped scan passes as clean', async () => {
  // Arrange
  const name = 'stopsOnAFile'

  // Act
  const found = thread.findings(name, [])

  // Assert
  await expect(found).rejects.toThrow('The scan stopped on wrong.ts')
})

test('fails at once when a request comes after the thread ended, so that a test never waits for a thread that is gone', async () => {
  // Arrange
  const ended = startScanThread(SCANS)
  await ended.end()

  // Act
  const found = ended.findings('linesOf', [['a.ts: first']])

  // Assert
  await expect(found).rejects.toThrow("The scan's thread exited with code")
})

test('answers a request with the findings, and names a scan that stops, gives no lines or is no function', async () => {
  // Arrange
  const loading = import(SCANS.href)

  // Act
  const answers = [
    await answerOf(loading, 'linesOf', [['a.ts: found']]),
    await answerOf(loading, 'stopsOnAFile', []),
    await answerOf(loading, 'countsInstead', []),
    await answerOf(loading, 'NOT_A_SCAN', []),
  ]

  // Assert
  expect(answers).toEqual([
    { found: ['a.ts: found'] },
    { error: 'The scan stopped on wrong.ts' },
    { error: 'countsInstead gave no list of findings' },
    { error: 'The module exports no function NOT_A_SCAN' },
  ])
})

test('the scans of the tests above give what they stand for when called in the test’s own thread', () => {
  // Arrange
  const texts = ['a.ts: found']

  // Act
  const lines = linesOf(texts)
  const count = countsInstead()

  // Assert
  expect(lines).toEqual(['a.ts: found'])
  expect(count).toBe(3)
  expect(NOT_A_SCAN).toBe('not a function')
  expect(stopsOnAFile).toThrow('The scan stopped on wrong.ts')
})
