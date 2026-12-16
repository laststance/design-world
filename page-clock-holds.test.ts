import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Why this file exists. A spec holds a page's clock with {@link holdThePageClock}, turns it with
 * {@link turnThePageClock} and walks it with {@link walkThePageClock}, all of `tests/site/page-clock.ts`, and this file
 * fails on a spec of `tests/site/` or `tests/walk/` that moves or holds a clock through Playwright itself (`pauseAt`,
 * `runFor`, `fastForward`, `setFixedTime`, `setSystemTime`, `resume`). Each helper first lets the page answer the
 * test's last action, which Playwright's calls do not: a turn made as soon as a step showed came before the effect that
 * armed the next timer (#1052), and a fast-forward made right after the pointer left a message came before React wrote
 * the leave (#1061). `pauseAt` also refuses a time in the page clock's past, which a time of the test's own process
 * gave it (#1051). Installing a clock (`install`) moves nothing and stays the spec's own.
 */

/** The folders of the Playwright specs: the five projects' and the walker's. */
const SPEC_FOLDERS = [
  new URL('./tests/site/', import.meta.url),
  new URL('./tests/walk/', import.meta.url),
]

/** The one module of the specs that may move or hold a page's clock. */
const HOLDING_MODULE = 'page-clock.ts'

/** A call of Playwright's that moves or holds a page's clock. */
const CLOCK_CALL =
  /\.(?:pauseAt|runFor|fastForward|setFixedTime|setSystemTime|resume)\(/u

/**
 * Names each line of a spec's text that moves or holds a page's clock itself.
 *
 * @param fileName - The spec's file name, for the line it reports.
 * @param text - The spec's text.
 * @returns `file:line` and the line, for each line that calls one of Playwright's clock moves.
 *
 * @example
 * ```ts
 * clockCalls('a.spec.ts', 'await page.clock.fastForward(9_000)') // => ['a.spec.ts:1 await page.clock.fastForward(9_000)']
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

test('no spec moves or holds a page clock but through the helpers of page-clock.ts, which let the page answer the last action first', () => {
  // Arrange
  const specFiles = SPEC_FOLDERS.flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => name.endsWith('.ts') && name !== HOLDING_MODULE)
      .map((name) => new URL(name, folder)),
  )

  // Act
  const calls = specFiles.flatMap((file) =>
    clockCalls(
      file.pathname.split('/').slice(-2).join('/'),
      readFileSync(file, 'utf8'),
    ),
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

test('the scan names a spec that fast-forwards the clock right after the pointer leaves, with its line', () => {
  // Arrange
  const wrongSpec = [
    "test('lets the message go', async ({ page }) => {",
    '  await page.mouse.move(5, 5)',
    '  await page.clock.fastForward(9_000)',
    '})',
  ].join('\n')

  // Act
  const calls = clockCalls('wrong.spec.ts', wrongSpec)

  // Assert
  expect(calls).toEqual(['wrong.spec.ts:3 await page.clock.fastForward(9_000)'])
})

test('the scan passes a spec that installs its clock, holds it, turns it and walks it through the helpers', () => {
  // Arrange
  const rightSpec = [
    "test('holds the toast', async ({ page }) => {",
    '  await page.clock.install()',
    '  await holdThePageClock(page)',
    '  await turnThePageClock(page, 200)',
    '  await walkThePageClock(page, 20_000)',
    '})',
  ].join('\n')

  // Act
  const calls = clockCalls('right.spec.ts', rightSpec)

  // Assert
  expect(calls).toEqual([])
})
