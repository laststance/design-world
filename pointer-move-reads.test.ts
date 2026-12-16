import { readdirSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/**
 * Why this file exists. React draws what a pointer's move brings (a continuous event: a move, a hover, a wheel, or one
 * a spec dispatches) in a task of its scheduler after the event, so a read made in the statement right after the move
 * can come before the page has drawn it: the node graph's status line was read 4.8 ms after a move in WebKit, a red of
 * the daily runs (#1053), and of the kinds of read that the reds name, this is the one a scan of the specs can find
 * (#1081). This file fails on a spec of `tests/site/` or `tests/walk/` whose statement right after `hover()`,
 * `mouse.move()`, `mouse.wheel()` or `dispatchEvent()` reads the page: such a read first waits for the page's answer
 * with `pageHasAnswered` of `tests/site/page-clock.ts`, or is an `expect` that retries. A press and a release
 * (`mouse.down()`, `mouse.up()`, `click()`) are discrete events, which React draws before their dispatch returns, and a
 * statement two or more after the move is past this scan's reach.
 */

/** The folders of the Playwright specs: the five projects' and the walker's. */
const SPEC_FOLDERS = [
  new URL('./tests/site/', import.meta.url),
  new URL('./tests/walk/', import.meta.url),
]

/** A statement that moves the pointer, or dispatches an event, whose answer React draws in a task of its own. */
const POINTER_MOVE =
  /await [^;]*(?:\.hover\(|\.mouse\.(?:move|wheel)\(|\.dispatchEvent\()/u

/** A statement that reads the page once, and does not retry. */
const ONE_READ =
  /await [^;]*\.(?:evaluate|evaluateAll|getAttribute|innerText|textContent|inputValue|isVisible|isChecked|isEnabled|isHidden|boundingBox|count|screenshot|allTextContents|allInnerTexts)\(/u

/** A statement that waits for the page: an `expect` that retries, or the wait for the page's answer. */
const WAITS_FOR_THE_PAGE =
  /expect\.poll|\.toPass\(|await expect\(|pageHasAnswered\(|waitFor/u

/**
 * Tells whether a line of a spec is code: no blank line, and no line of a comment.
 *
 * @param line - A line of a spec, trimmed.
 * @returns Whether the line is code.
 *
 * @example
 * ```ts
 * isCode('// a note') // => false
 * ```
 */
function isCode(line: string): boolean {
  return line !== '' && !/^(?:\/\/|\/\*|\*)/u.test(line)
}

/**
 * Names each line of a spec that reads the page in the statement right after a pointer's move, with no wait for the
 * page's answer.
 *
 * @param fileName - The spec's file name, for the line it reports.
 * @param text - The spec's text.
 * @returns `file:line` and the line, for each read right after a move.
 *
 * @example
 * ```ts
 * readsRightAfterAMove('a.spec.ts', 'await row.hover()\nconst text = await panel.innerText()')
 * // => ['a.spec.ts:2 const text = await panel.innerText()']
 * ```
 */
function readsRightAfterAMove(fileName: string, text: string): string[] {
  const code = text
    .split('\n')
    .map((line, index) => ({ line: line.trim(), number: index + 1 }))
    .filter(({ line }) => isCode(line))
  return code.flatMap(({ line, number }, index) => {
    const before = code[index - 1]?.line ?? ''
    const isRead = ONE_READ.test(line) && !WAITS_FOR_THE_PAGE.test(line)
    // A read that stands right after a move, with no wait of its own
    return POINTER_MOVE.test(before) && isRead
      ? [`${fileName}:${String(number)} ${line}`]
      : []
  })
}

test('no spec reads the page in the statement right after a pointer move, a hover or a dispatched event before the page has answered it', () => {
  // Arrange
  const specFiles = SPEC_FOLDERS.flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => name.endsWith('.ts'))
      .map((name) => new URL(name, folder)),
  )

  // Act
  const reads = specFiles.flatMap((file) =>
    readsRightAfterAMove(
      file.pathname.split('/').slice(-2).join('/'),
      readFileSync(file, 'utf8'),
    ),
  )

  // Assert
  // A scan that read no spec would pass on nothing
  expect(specFiles.length).toBeGreaterThan(100)
  expect(reads).toEqual([])
})

test('the scan names a read right after a hover, a move, a wheel and a dispatched event, a comment between them too, with its line', () => {
  // Arrange
  const wrongSpec = [
    "test('reads at once', async ({ page }) => {",
    '  await option.hover()',
    '  const preview = await panel.innerText()',
    '  await page.mouse.move(10, 10)',
    '  // the phase while over',
    "  const phase = await page.locator('[data-phase]').textContent()",
    '  await page.mouse.wheel(0, 200)',
    '  const top = await list.evaluate((element) => element.scrollTop)',
    "  await row.dispatchEvent('pointerenter')",
    "  const shown = await page.getByRole('menu').count()",
    '})',
  ].join('\n')

  // Act
  const reads = readsRightAfterAMove('wrong.spec.ts', wrongSpec)

  // Assert
  expect(reads).toEqual([
    'wrong.spec.ts:3 const preview = await panel.innerText()',
    "wrong.spec.ts:6 const phase = await page.locator('[data-phase]').textContent()",
    'wrong.spec.ts:8 const top = await list.evaluate((element) => element.scrollTop)',
    "wrong.spec.ts:10 const shown = await page.getByRole('menu').count()",
  ])
})

test('the scan passes a read after the wait for the page, an expect that retries after a move, and a read after a press or a release', () => {
  // Arrange
  const rightSpec = [
    "test('reads once the page answered', async ({ page }) => {",
    '  await option.hover()',
    '  await pageHasAnswered(page)',
    '  const preview = await panel.innerText()',
    '  await page.mouse.move(10, 10)',
    "  await expect(page.locator('[data-phase]')).toHaveText('over')",
    '  await page.mouse.down()',
    '  const pressed = await face.evaluate((element) => element.className)',
    '  await page.mouse.up()',
    "  const status = await page.locator('[role=status]').textContent()",
    '})',
  ].join('\n')

  // Act
  const reads = readsRightAfterAMove('right.spec.ts', rightSpec)

  // Assert
  expect(reads).toEqual([])
})
