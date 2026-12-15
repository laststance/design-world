import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Why this file exists. `page.clock.pauseAt` takes a time of the page's clock and refuses one in that clock's past, and
 * its call reaches the page only after a round trip to the browser: a spec that held the clock at 50 ms past a time
 * of its own process failed on an iPhone in the daily run of 2026-12-15, the call taking 55 ms (#1051). A spec holds a
 * page's clock with {@link holdThePageClock} of `tests/site/page-clock.ts`, a second past a time the page's own clock
 * gives, and this file fails on a spec that calls `pauseAt` itself.
 */

/** The folder of the Playwright specs of the five projects. */
const SPEC_FOLDER = new URL('./tests/site/', import.meta.url)

/** The one module of the specs that may pause a page's clock. */
const HOLDING_MODULE = 'page-clock.ts'

/** A call of Playwright's pause of a page's clock. */
const PAUSE_CALL = /\.pauseAt\(/u

/**
 * Names each line of a spec's text that pauses a page's clock itself.
 *
 * @param fileName - The spec's file name, for the line it reports.
 * @param text - The spec's text.
 * @returns `file:line` and the line, for each line that calls `pauseAt`.
 *
 * @example
 * ```ts
 * clockPauses('a.spec.ts', 'await page.clock.pauseAt(Date.now() + 1_000)') // => ['a.spec.ts:1 await page.clock.pauseAt(Date.now() + 1_000)']
 * ```
 */
function clockPauses(fileName: string, text: string): string[] {
  return text
    .split('\n')
    .flatMap((line, index) =>
      PAUSE_CALL.test(line)
        ? [`${fileName}:${String(index + 1)} ${line.trim()}`]
        : [],
    )
}

test('no spec holds a page clock but through holdThePageClock, which pauses it at a time the page clock gives', () => {
  // Arrange
  const specFiles = readdirSync(SPEC_FOLDER).filter(
    (name) => name.endsWith('.ts') && name !== HOLDING_MODULE,
  )

  // Act
  const pauses = specFiles.flatMap((name) =>
    clockPauses(name, readFileSync(new URL(name, SPEC_FOLDER), 'utf8')),
  )

  // Assert
  // A scan that read no spec would pass on nothing
  expect(specFiles.length).toBeGreaterThan(100)
  expect(pauses).toEqual([])
})

test('the scan names a spec that holds the clock at a time of its own process, with its line', () => {
  // Arrange
  const wrongSpec = [
    "test('holds the toast', async ({ page }) => {",
    '  await page.clock.pauseAt(Date.now() + 50)',
    '})',
  ].join('\n')

  // Act
  const pauses = clockPauses('wrong.spec.ts', wrongSpec)

  // Assert
  expect(pauses).toEqual([
    'wrong.spec.ts:2 await page.clock.pauseAt(Date.now() + 50)',
  ])
})

test('the scan passes a spec that holds the clock through holdThePageClock and turns it with runFor', () => {
  // Arrange
  const rightSpec = [
    "test('holds the toast', async ({ page }) => {",
    '  await holdThePageClock(page)',
    '  await page.clock.runFor(200)',
    '})',
  ].join('\n')

  // Act
  const pauses = clockPauses('right.spec.ts', rightSpec)

  // Assert
  expect(pauses).toEqual([])
})
