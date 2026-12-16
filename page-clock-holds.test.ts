import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Why this file exists. A spec holds a page's clock with {@link holdThePageClock} and turns it with
 * {@link turnThePageClock}, both of `tests/site/page-clock.ts`, and this file fails on a spec that calls Playwright's
 * `pauseAt` or `runFor` itself. `pauseAt` refuses a time in the page clock's past, and its call reaches the page only
 * after a round trip: a spec that held the clock 50 ms past a time of its own process failed on an iPhone, the call
 * taking 55 ms (#1051). A turn made as soon as a step shows can come before the effect that arms the next timer, which
 * React runs in a later task: the reconnect overlay stayed Disconnected in WebKit after a turn that reached nothing
 * (#1052). The helper holds a second past the page's own time and turns once the page has run what it queued.
 */

/** The folder of the Playwright specs of the five projects. */
const SPEC_FOLDER = new URL('./tests/site/', import.meta.url)

/** The one module of the specs that may pause or turn a page's clock. */
const HOLDING_MODULE = 'page-clock.ts'

/** A call of Playwright's pause or turn of a page's clock. */
const CLOCK_CALL = /\.(?:pauseAt|runFor)\(/u

/**
 * Names each line of a spec's text that pauses or turns a page's clock itself.
 *
 * @param fileName - The spec's file name, for the line it reports.
 * @param text - The spec's text.
 * @returns `file:line` and the line, for each line that calls `pauseAt` or `runFor`.
 *
 * @example
 * ```ts
 * clockCalls('a.spec.ts', 'await page.clock.pauseAt(Date.now() + 1_000)') // => ['a.spec.ts:1 await page.clock.pauseAt(Date.now() + 1_000)']
 * ```
 */
function clockCalls(fileName: string, text: string): string[] {
  return text
    .split('\n')
    .flatMap((line, index) =>
      CLOCK_CALL.test(line)
        ? [`${fileName}:${String(index + 1)} ${line.trim()}`]
        : [],
    )
}

test('no spec holds or turns a page clock but through holdThePageClock and turnThePageClock, which hold it at a time the page clock gives and turn it once the page has run what it queued', () => {
  // Arrange
  const specFiles = readdirSync(SPEC_FOLDER).filter(
    (name) => name.endsWith('.ts') && name !== HOLDING_MODULE,
  )

  // Act
  const calls = specFiles.flatMap((name) =>
    clockCalls(name, readFileSync(new URL(name, SPEC_FOLDER), 'utf8')),
  )

  // Assert
  // A scan that read no spec would pass on nothing
  expect(specFiles.length).toBeGreaterThan(100)
  expect(calls).toEqual([])
})

test('the scan names a spec that holds the clock at a time of its own process, with its line', () => {
  // Arrange
  const wrongSpec = [
    "test('holds the toast', async ({ page }) => {",
    '  await page.clock.pauseAt(Date.now() + 50)',
    '})',
  ].join('\n')

  // Act
  const calls = clockCalls('wrong.spec.ts', wrongSpec)

  // Assert
  expect(calls).toEqual([
    'wrong.spec.ts:2 await page.clock.pauseAt(Date.now() + 50)',
  ])
})

test('the scan names a spec that turns the clock as soon as a step shows, with its line', () => {
  // Arrange
  const wrongSpec = [
    "test('steps the overlay', async ({ page }) => {",
    "  await expect(overlay).toHaveAttribute('data-phase', 'disconnected')",
    '  await page.clock.runFor(1_500)',
    '})',
  ].join('\n')

  // Act
  const calls = clockCalls('wrong.spec.ts', wrongSpec)

  // Assert
  expect(calls).toEqual(['wrong.spec.ts:3 await page.clock.runFor(1_500)'])
})

test('the scan passes a spec that holds the clock through holdThePageClock and turns it through turnThePageClock', () => {
  // Arrange
  const rightSpec = [
    "test('holds the toast', async ({ page }) => {",
    '  await holdThePageClock(page)',
    '  await turnThePageClock(page, 200)',
    '})',
  ].join('\n')

  // Act
  const calls = clockCalls('right.spec.ts', rightSpec)

  // Assert
  expect(calls).toEqual([])
})
