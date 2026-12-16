import { readFileSync } from 'node:fs'

import { afterAll, expect, test } from 'vitest'

import { startScanThread } from '../lib/findings-without-coverage.ts'

import { countsKeptPluralIn, nonCountWordsUnmet } from './count-nouns-scan.ts'
import type { SpecimenText } from './count-nouns-scan.ts'
import { shownFiles } from './shown-words.ts'

/**
 * A count in a sentence takes its noun in the singular at one (`DESIGN.md`, "Specimens"): "1 item", never "1 items".
 * The rule and the scan are `count-nouns-scan.ts`, which this test runs over every specimen in a worker thread, where
 * V8's coverage does not run (`lib/findings-without-coverage.ts`), and in its own thread over specimens built wrong in
 * one way each.
 */

/**
 * The thread that runs the scan of every specimen, started as the file loads: the scan of every specimen comes after the
 * tests that run in this thread, so that the thread loads TypeScript's parser while they run.
 */
const SCAN_THREAD = startScanThread(
  new URL('./count-nouns-scan.ts', import.meta.url),
)

afterAll(async () => {
  await SCAN_THREAD.end()
})

/** The files of every specimen's code and markup with their texts, read once for the two tests that read them all. */
let everySpecimenText: readonly SpecimenText[] | undefined

/**
 * Reads the files of every specimen's code and markup, once for the tests of this file.
 *
 * @returns Each file with its text.
 */
function specimenTextsOnce(): readonly SpecimenText[] {
  everySpecimenText ??= shownFiles()
    .filter((file) => !file.endsWith('.json'))
    .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
  return everySpecimenText
}

test('keeps every word of the list of non-count words, each still met after a value in a specimen', () => {
  // Arrange
  const specimens = specimenTextsOnce()

  // Act
  const unmet = nonCountWordsUnmet(specimens)

  // Assert
  expect(unmet).toEqual([])
})

test('names a count that a module writes before a plural noun: in a template, after "more", among JSX children, on the line after a space in braces or after "more" at the end of a line, after an `if` on it that does not return, and under a guard that leaves one with many (over 2, at least 1, under 1) or in the branch where it is one, and a sum of numbers alone', () => {
  // Arrange
  const module = [
    'export const loaded = (added: number) => `${String(added)} more items loaded.`',
    'export const End = ({ total }: { total: number }) => <p>You have reached the end: {total} items.</p>',
    'export const Meta = ({ post }: { post: { replies: number } }) => (',
    '  <p>',
    "    {post.replies}{' '}",
    '    replies',
    '  </p>',
    ')',
    'export const Unread = ({ count }: { count: number }) => (',
    '  <p>',
    '    You have {count} more',
    '    messages to read.',
    '  </p>',
    ')',
    'export function note(days: number): string {',
    "  if (days === 1) { console.info('one day') }",
    '  return `${String(days)} days`',
    '}',
    "export const many = (count: number) => count > 2 ? 'many' : `${String(count)} items`",
    'export const some = (count: number) => count >= 1 ? `${String(count)} items` : ""',
    'export const none = (count: number) => count < 1 ? "" : `${String(count)} items`',
    "export const one = (count: number) => count === 1 ? `${String(count)} items` : 'many'",
    'export const lone = (count: number) => count === 1 && `${String(count)} items`',
    'export function only(count: number): string {',
    '  if (count === 1) { return `${String(count)} items` }',
    "  return 'many'",
    '}',
    'export const sum = `${2 - 1} items`',
    'export const wrapped = `${(1)} items`',
    "export const Rows = ({ count }: { count: number }) => <p>{count}{' '}{/* the rows */}rows</p>",
  ].join('\n')

  // Act
  const found = countsKeptPluralIn([
    { file: 'specimens/x/List.tsx', text: module },
  ])

  // Assert
  expect(found).toEqual([
    'specimens/x/List.tsx:1 {String(added)} more items loaded',
    'specimens/x/List.tsx:2 {total} items',
    'specimens/x/List.tsx:5 {post.replies} replies',
    'specimens/x/List.tsx:11 {count} more messages to read',
    'specimens/x/List.tsx:17 {String(days)} days',
    'specimens/x/List.tsx:19 {String(count)} items',
    'specimens/x/List.tsx:20 {String(count)} items',
    'specimens/x/List.tsx:21 {String(count)} items',
    'specimens/x/List.tsx:22 {String(count)} items',
    'specimens/x/List.tsx:23 {String(count)} items',
    'specimens/x/List.tsx:25 {String(count)} items',
    'specimens/x/List.tsx:28 {2 - 1} items',
    'specimens/x/List.tsx:29 {(1)} items',
    'specimens/x/List.tsx:30 {count} rows',
  ])
})

test('leaves a count alone under a guard that parts one from many (equal to 1, over 1, at most 1, under 2, at least 2) or after an `if` on it that returns, when the value is fixed or a decimal, and when a verb follows a name', () => {
  // Arrange
  const module = [
    "export const matches = (total: number) => total === 1 ? '1 item matches' : `${String(total)} items match`",
    'export const Unseen = ({ unseen }: { unseen: number }) => <p>{unseen} new {unseen === 1 ? "line" : "lines"}</p>',
    'export const loading = `Loading ${String(BATCH_SIZE)} more items.`',
    'export const listed = `${String(ITEMS.length)} items`',
    'export const held = `${HOLD_MS / 1000} seconds`',
    'export const bits = (value: number) => `${value.toFixed(1)} bits`',
    'export const Stays = ({ title }: { title: string }) => <p>{title} stays where it was.</p>',
    'export const Waits = ({ column }: { column: { title: string } }) => <p>Pin waits until {column.title} fits beside Item.</p>',
    'export const Tag = ({ tag }: { tag: string }) => <span>#{tag}</span>',
    'export function edited(days: number): string {',
    "  if (days === 1) { return 'edited 1 day ago' }",
    '  return `edited ${String(days)} days ago`',
    '}',
    "export const presses = (count: number) => count < 2 ? '' : `${String(count)} presses`",
    "export const tries = (count: number) => 2 > count ? 'one try' : `${String(count)} tries`",
    "export const lines = (count: number) => count > 1 ? `${String(count)} lines` : 'one line'",
    "export const rows = (count: number) => 1 >= count ? 'one row' : `${String(count)} rows`",
    'export const notOne = (count: number) => count !== 1 && `${String(count)} notes`',
    "export const either = (cell?: { count: number }) => cell === undefined || cell.count < 2 ? '' : `${String(cell.count)} presses`",
    "export const turned = (count: number) => !(count === 1) ? `${String(count)} tasks` : 'one task'",
  ].join('\n')

  // Act
  const found = countsKeptPluralIn([
    { file: 'specimens/x/Fine.tsx', text: module },
  ])

  // Assert
  expect(found).toEqual([])
})

test('names a counter that a static specimen\'s style sheet writes as digits before a plural noun (with `decimal`, and across a run of strings), and not one in a counter style or before "of 5 blocks"', () => {
  // Arrange
  const markup = [
    '<style>',
    "  .sp .count::after { content: counter(shown) ' items'; }",
    "  .sp .decimal::after { content: counter(shown, decimal) ' items'; }",
    "  .sp .split::after { content: counter(shown) ' ' 'items'; }",
    "  .sp .noun::after { content: counter(shown) ' ' counter(shown, sp-noun) ' on this page'; }",
    "  .sp .read::after { content: counter(read) ' of 5 blocks read.'; }",
    "  .sp .step::before { content: counter(step) '. '; }",
    '</style>',
    '<p class="count"></p>',
  ].join('\n')

  // Act
  const found = countsKeptPluralIn([
    { file: 'specimens/x/list.html', text: markup },
  ])

  // Assert
  expect(found).toEqual([
    'specimens/x/list.html:2 {counter(shown)} items',
    'specimens/x/list.html:3 {counter(shown)} items',
    'specimens/x/list.html:4 {counter(shown)} items',
  ])
})

test('writes every count of a specimen with its noun in the singular at one, so that no specimen says "1 items"', async () => {
  // Arrange
  const specimens = specimenTextsOnce()

  // Act
  const found = await SCAN_THREAD.findings('countsKeptPluralIn', [specimens])

  // Assert
  expect(specimens.length).toBeGreaterThan(900)
  expect(found).toEqual([])
})

test("finds the same counts in the worker thread as in the test's own thread, so that the scan of every specimen is the scan the proofs hold", async () => {
  // Arrange
  const specimens = [
    {
      file: 'specimens/x/End.tsx',
      text: 'export const End = ({ total }: { total: number }) => <p>{total} items</p>',
    },
    {
      file: 'specimens/x/list.html',
      text: "<style>.n::after { content: counter(n) ' tasks'; }</style>",
    },
  ]

  // Act
  const foundInTheWorker = await SCAN_THREAD.findings('countsKeptPluralIn', [
    specimens,
  ])
  const foundInTheTestsThread = countsKeptPluralIn(specimens)

  // Assert
  expect(foundInTheWorker).toEqual([
    'specimens/x/End.tsx:1 {total} items',
    'specimens/x/list.html:1 {counter(n)} tasks',
  ])
  expect(foundInTheTestsThread).toEqual(foundInTheWorker)
})
