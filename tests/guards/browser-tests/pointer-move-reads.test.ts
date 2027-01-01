import { readdirSync, readFileSync } from 'node:fs'

import { afterAll, expect, test } from 'vitest'

import { startScanThread } from '../../../lib/findings-without-coverage.ts'
import {
  MOVE_WORDS,
  readsRightAfterAMoveIn,
  readsRightAfterAMoveInSpecs,
} from '../../../lib/pointer-move-reads-scan.ts'
import { mayHold } from '../code/text-words.ts'

/**
 * Why this file exists. React draws what a pointer's move brings (a continuous event: a move, a hover, a wheel, or one
 * a spec dispatches) in a task of its scheduler after the event, so a read of the page made right after the move can
 * come before the drawing: the node graph's status line was read 4.8 ms after a move in WebKit, a red of the daily runs
 * (#1053). Of the kinds of read that the reds name, this is the one a scan of the specs can find (#1081). This file
 * fails on a spec of `tests/site/` or `tests/walk/` that reads the page right after such a move: the read first waits
 * for the page's answer ({@link pageHasAnswered} of `tests/site/page-clock.ts`), or is an `expect` that retries.
 *
 * The scan reads statements with TypeScript's parser (`lib/pointer-move-reads-scan.ts`), so that a call written over
 * several lines, a comment, a statement that awaits nothing and a wait on the wall's clock (`waitForTimeout()`) between
 * the move and the read hide nothing, and a call of a function of the spec that may end on a move counts as the move:
 * the red itself was a read right after `dragLine(…)`, written over six lines, which a scan of lines passed. A press
 * and a release (`mouse.down()`, `mouse.up()`, `click()`, `tap()`) are discrete events, which React draws before their
 * dispatch returns: a read after one is no read of this kind.
 */

/** The folders of the Playwright specs: the five projects' and the walker's. */
const SPEC_FOLDERS = [
  new URL('../../site/', import.meta.url),
  new URL('../../walk/', import.meta.url),
]

/**
 * The worker thread of the scan, where V8's coverage does not run: started with the file, so that it loads TypeScript
 * while the file's other tests run, and ended after the file's tests.
 */
const SCAN_THREAD = startScanThread(
  new URL('../../../lib/pointer-move-reads-scan.ts', import.meta.url),
)

afterAll(async () => {
  await SCAN_THREAD.end()
})

test('the scan names the red of #1053: a read right after a call, written over six lines, of a function of the spec whose path ends on a move with the button held', () => {
  // Arrange
  const redSpec = [
    'async function dragLine(page, from, to, holdAtEnd = false) {',
    '  await page.mouse.move(from.x, from.y)',
    '  await page.mouse.down()',
    '  await page.mouse.move(to.x, to.y, { steps: 12 })',
    '  // The button stays down for a test that reads the states on the way',
    '  if (!holdAtEnd) {',
    '    await page.mouse.up()',
    '  }',
    '}',
    "test('over an input that has a line the target is refused', async ({ page }) => {",
    '  await dragLine(',
    '    page,',
    "    portOf(page, 'tone-2:out'),",
    "    portOf(page, 'mix-1:a'),",
    '    true,',
    '  )',
    '  const phaseWhileOver = await phaseOf(page).textContent()',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('node-graph.spec.ts', redSpec)

  // Assert
  expect(found).toEqual([
    'node-graph.spec.ts:17 reads the page with textContent() right after dragLine() of line 11',
  ])
})

test("the scan names a read right after a move written over several lines, a read written over several lines, and a read with a comment, a wait on the wall's clock or a statement that awaits nothing between it and the move", () => {
  // Arrange
  const wrongSpec = [
    "test('reads while the pointer moves', async ({ page }) => {",
    '  await page.mouse.move(',
    '    box.x + box.width / 2,',
    '    box.y + box.height / 2,',
    '  )',
    '  const phaseWhileDragging = await page',
    "    .locator('[data-grid-phase]')",
    '    .textContent()',
    '  await row.hover()',
    '  // The preview of the row under the pointer',
    '  const preview = await panel.innerText()',
    '  await page.mouse.move(2, 2)',
    '  await page.waitForTimeout(400)',
    '  const rest = await control.screenshot()',
    '  await page.mouse.wheel(0, 200)',
    '  const scrolled = box.y + 200',
    '  expect(await list.evaluate((element) => element.scrollTop)).toBe(scrolled)',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('shapes.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'shapes.spec.ts:6 reads the page with textContent() right after mouse.move() of line 2',
    'shapes.spec.ts:11 reads the page with innerText() right after hover() of line 9',
    'shapes.spec.ts:14 reads the page with screenshot() right after mouse.move() of line 12',
    'shapes.spec.ts:17 reads the page with evaluate() right after mouse.wheel() of line 15',
  ])
})

test('the scan names a read right after an event that a locator dispatches or that the page dispatches in an evaluate, a read inside a branch, and a read inside a loop of hovers', () => {
  // Arrange
  const wrongSpec = [
    "test('reads after dispatched events', async ({ page }) => {",
    "  await zone.dispatchEvent('dragenter', { dataTransfer })",
    "  const lit = await zone.getAttribute('data-over')",
    '  await page.evaluate(() => {',
    "    document.querySelector('canvas')?.dispatchEvent(new WheelEvent('wheel'))",
    '  })',
    "  if (lit === 'true') {",
    "    const zoom = await page.getByRole('status').textContent()",
    '  }',
    '  for (const row of rows) {',
    '    await row.hover()',
    "    names.push(await row.getAttribute('aria-label'))",
    '  }',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('dispatches.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'dispatches.spec.ts:3 reads the page with getAttribute() right after dispatchEvent() of line 2',
    'dispatches.spec.ts:8 reads the page with textContent() right after dispatchEvent() in evaluate() of line 4',
    'dispatches.spec.ts:12 reads the page with getAttribute() right after hover() of line 11',
  ])
})

test('the scan follows a move into a try, its catch and its finally, a case of a switch, the next turn of a loop, a labelled loop, the branches of an if, and through a function of the spec that the page runs or that returns on a move', () => {
  // Arrange
  const wrongSpec = [
    'function dispatchWheel(canvas) {',
    "  canvas.dispatchEvent(new WheelEvent('wheel'))",
    '}',
    'async function pointAt(page, box) {',
    '  await page.mouse.move(box.x, box.y)',
    '  // A box at the corner is held where it is',
    '  if (box.x === 0) {',
    '    return',
    '  }',
    '  await page.mouse.up()',
    '}',
    "test('reads after moves on every way through the code', async ({ page }) => {",
    '  await (row.hover())',
    '  try {',
    '    const inTry = await panel.textContent()',
    '  } catch {',
    '    await page.mouse.move(0, 0)',
    '  } finally {',
    '    const inFinally = await panel.innerText()',
    '  }',
    '  await canvas.evaluate(dispatchWheel)',
    '  switch (kind) {',
    "    case 'list': {",
    '      function noteKind() {}',
    '      const counted = await list.count()',
    '      break',
    '    }',
    '    default:',
    '      await page.mouse.up()',
    '  }',
    '  for (let turn = 0; turn < 3; turn += 1) {',
    '    const top = await list.evaluate((element) => element.scrollTop)',
    '    await page.mouse.wheel(0, 90)',
    '  }',
    '  rows: while (rows.length > 0) {',
    '    await rows.shift().hover()',
    '    do {',
    '      const shown = await row.isVisible()',
    '    } while (await row.isEnabled())',
    '  }',
    '  await pointAt(page, box)',
    '  if (box.x === 0) {',
    "    const held = await page.locator('[data-phase]').textContent()",
    '  } else {',
    '    await page.mouse.up()',
    '  }',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('ways.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'ways.spec.ts:15 reads the page with textContent() right after hover() of line 13',
    'ways.spec.ts:19 reads the page with innerText() right after mouse.move() of line 17',
    'ways.spec.ts:25 reads the page with count() right after dispatchEvent() in evaluate() of line 21',
    'ways.spec.ts:32 reads the page with evaluate() right after mouse.wheel() of line 33',
    'ways.spec.ts:38 reads the page with isVisible() right after hover() of line 36',
    'ways.spec.ts:43 reads the page with textContent() right after pointAt() of line 41',
  ])
})

test('the scan names every read of a Promise.all, a Promise.race and a Promise.allSettled right after a move, since they start together, a read after a function that returns a Promise.all of a hover, and a read in a finally that runs after the try returned on a move', () => {
  // Arrange
  const wrongSpec = [
    'const hoverAll = () => Promise.all([row.hover()])',
    "test('reads at once after moves', async ({ page }) => {",
    '  await row.hover()',
    '  const [text, box] = await Promise.all([panel.innerText(), panel.boundingBox()])',
    '  await page.mouse.move(10, 10)',
    "  await Promise.race([list.count(), page.locator('[data-phase]').textContent()])",
    '  await page.mouse.wheel(0, 90)',
    '  await Promise.allSettled([list.evaluate((element) => element.scrollTop)])',
    '  await hoverAll()',
    '  const after = await panel.innerText()',
    '})',
    'async function leaveOnAMove(page) {',
    '  try {',
    '    await page.mouse.move(0, 0)',
    '    return',
    '  } finally {',
    '    const shown = await menu.isVisible()',
    '  }',
    '}',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('combined.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'combined.spec.ts:4 reads the page with innerText() right after hover() of line 3',
    'combined.spec.ts:4 reads the page with boundingBox() right after hover() of line 3',
    'combined.spec.ts:6 reads the page with count() right after mouse.move() of line 5',
    'combined.spec.ts:6 reads the page with textContent() right after mouse.move() of line 5',
    'combined.spec.ts:8 reads the page with evaluate() right after mouse.wheel() of line 7',
    'combined.spec.ts:10 reads the page with innerText() right after hoverAll() of line 9',
    'combined.spec.ts:17 reads the page with isVisible() right after mouse.move() of line 14',
  ])
})

test('the scan follows a break to the end of its loop, its switch or its labelled block, a continue to the next turn of its loop or of the loop its label names, and a case that falls through to the next, and lets a do loop leave only after its body', () => {
  // Arrange
  const wrongSpec = [
    "test('reads after jumps', async ({ page }) => {",
    '  for (const row of rows) {',
    '    // A wide row is the last one hovered',
    '    if (row.isWide) {',
    '      await row.hover()',
    '      break',
    '    }',
    '    await pageHasAnswered(page)',
    '  }',
    '  const afterBreak = await panel.innerText()',
    '  for (const row of rows) {',
    '    // A wide row goes on to the next turn at once',
    '    if (row.isWide) {',
    '      await row.hover()',
    '      continue',
    '    }',
    '    await pageHasAnswered(page)',
    '  }',
    '  const afterContinue = await panel.innerText()',
    '  outer: for (const list of lists) {',
    '    for (const row of list) {',
    '      await row.hover()',
    '      continue outer',
    '    }',
    '    await pageHasAnswered(page)',
    '  }',
    '  const afterLabel = await panel.textContent()',
    '  done: {',
    '    await row.hover()',
    '    // A wide row leaves the block at once',
    '    if (row.isWide) {',
    '      break done',
    '    }',
    '    await pageHasAnswered(page)',
    '  }',
    '  const afterBlock = await panel.innerText()',
    '  switch (kind) {',
    "    case 'list':",
    '      await row.hover()',
    '    default:',
    '      await panel.innerText()',
    '  }',
    '  await row.hover()',
    '  do {',
    '    await pageHasAnswered(page)',
    '  } while (again)',
    '  const afterDo = await panel.innerText()',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('jumps.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'jumps.spec.ts:10 reads the page with innerText() right after hover() of line 5',
    'jumps.spec.ts:19 reads the page with innerText() right after hover() of line 14',
    'jumps.spec.ts:27 reads the page with textContent() right after hover() of line 22',
    'jumps.spec.ts:36 reads the page with innerText() right after hover() of line 29',
    'jumps.spec.ts:41 reads the page with innerText() right after hover() of line 39',
  ])
})

test('the scan names a read after a wait that a path may skip, on the right of && or in one branch of ?:, and a read in a catch that a throw after a move enters, but no read in a catch that a throw before the move enters', () => {
  // Arrange
  const wrongSpec = [
    "test('reads after ways and throws', async ({ page }) => {",
    '  await row.hover()',
    '  shouldWait && (await pageHasAnswered(page))',
    '  const afterMaybe = await panel.innerText()',
    '  await row.hover()',
    '  const answered = isSlow ? await pageHasAnswered(page) : undefined',
    '  const afterEither = await panel.textContent()',
    '  try {',
    "    await page.locator('li').hover()",
    "    throw new Error('the row moved')",
    '  } catch {',
    '    const caught = await panel.innerText()',
    '  }',
    '  try {',
    '    // A row that cannot be hovered is said at once',
    '    if (!row.isShown) {',
    "      throw new Error('no row')",
    '    }',
    '    await row.hover()',
    '  } catch {',
    '    const reason = await panel.innerText()',
    '  }',
    '  const afterTry = await panel.innerText()',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('paths.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'paths.spec.ts:4 reads the page with innerText() right after hover() of line 2',
    'paths.spec.ts:7 reads the page with textContent() right after hover() of line 5',
    'paths.spec.ts:12 reads the page with innerText() right after hover() of line 9',
    'paths.spec.ts:23 reads the page with innerText() right after hover() of line 19',
  ])
})

test("the scan reads a call of a function, or a function handed to the page, as the one its own test declares under the name, and not as another test's function of the same name", () => {
  // Arrange
  const wrongSpec = [
    "test('one', async ({ page }) => {",
    '  const prepare = async () => {',
    '    await row.hover()',
    '  }',
    '  await prepare()',
    '  const text = await panel.innerText()',
    '})',
    "test('two', async ({ page }) => {",
    '  const prepare = async () => {',
    '    await row.hover()',
    '    await pageHasAnswered(page)',
    '  }',
    '  await prepare()',
    '  const text = await panel.innerText()',
    '})',
    "test('three', async ({ page }) => {",
    '  function poke() {',
    "    document.body.dispatchEvent(new Event('pointermove'))",
    '  }',
    '  await page.evaluate(poke)',
    '  const text = await panel.innerText()',
    '})',
    "test('four', async ({ page }) => {",
    '  function poke() {',
    '    document.body.focus()',
    '  }',
    '  await page.evaluate(poke)',
    '  const text = await panel.innerText()',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('scopes.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'scopes.spec.ts:6 reads the page with innerText() right after prepare() of line 5',
    'scopes.spec.ts:21 reads the page with innerText() right after dispatchEvent() in evaluate() of line 20',
  ])
})

test('the scan goes on after a Promise.all of no calls, lets a loop with no test leave by its break alone, and names a read after a move that a function returns from one branch of ?: or that a parenthesis wraps', () => {
  // Arrange
  const wrongSpec = [
    'const hoverWhen = (enabled) => (enabled ? row.hover() : undefined)',
    "test('reads after the rest', async ({ page }) => {",
    '  await row.hover()',
    '  await Promise.all([])',
    '  const afterNothing = await panel.innerText()',
    '  await row.hover()',
    '  for (;;) {',
    '    await pageHasAnswered(page)',
    '    break',
    '  }',
    '  const afterLoop = await panel.innerText()',
    '  await row.hover()',
    '  while (true) {',
    '    await pageHasAnswered(page)',
    '    break',
    '  }',
    '  const afterWhile = await panel.textContent()',
    '  await hoverWhen(true)',
    '  const afterBranch = await panel.innerText()',
    '  await (page.mouse).move(2, 2)',
    '  const afterParenthesis = await panel.innerText()',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('rest.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'rest.spec.ts:5 reads the page with innerText() right after hover() of line 3',
    'rest.spec.ts:19 reads the page with innerText() right after hoverWhen() of line 18',
    'rest.spec.ts:21 reads the page with innerText() right after mouse.move() of line 20',
  ])
})

test('the scan names each read of Playwright that reads the page once, right after a hover', () => {
  // Arrange
  const reads = [
    'allInnerTexts',
    'allTextContents',
    'ariaSnapshot',
    'boundingBox',
    'count',
    'evaluate',
    'evaluateAll',
    'evaluateHandle',
    'getAttribute',
    'innerHTML',
    'innerText',
    'inputValue',
    'isChecked',
    'isDisabled',
    'isEditable',
    'isEnabled',
    'isHidden',
    'isVisible',
    'screenshot',
    'textContent',
    '$eval',
    '$$eval',
  ]
  const wrongSpec = [
    "test('reads each way', async ({ page }) => {",
    ...reads.flatMap((read) => [
      '  await row.hover()',
      `  const ${read}Value = await panel.${read}()`,
    ]),
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('each.spec.ts', wrongSpec)

  // Assert
  expect(found).toEqual([
    'each.spec.ts:3 reads the page with allInnerTexts() right after hover() of line 2',
    'each.spec.ts:5 reads the page with allTextContents() right after hover() of line 4',
    'each.spec.ts:7 reads the page with ariaSnapshot() right after hover() of line 6',
    'each.spec.ts:9 reads the page with boundingBox() right after hover() of line 8',
    'each.spec.ts:11 reads the page with count() right after hover() of line 10',
    'each.spec.ts:13 reads the page with evaluate() right after hover() of line 12',
    'each.spec.ts:15 reads the page with evaluateAll() right after hover() of line 14',
    'each.spec.ts:17 reads the page with evaluateHandle() right after hover() of line 16',
    'each.spec.ts:19 reads the page with getAttribute() right after hover() of line 18',
    'each.spec.ts:21 reads the page with innerHTML() right after hover() of line 20',
    'each.spec.ts:23 reads the page with innerText() right after hover() of line 22',
    'each.spec.ts:25 reads the page with inputValue() right after hover() of line 24',
    'each.spec.ts:27 reads the page with isChecked() right after hover() of line 26',
    'each.spec.ts:29 reads the page with isDisabled() right after hover() of line 28',
    'each.spec.ts:31 reads the page with isEditable() right after hover() of line 30',
    'each.spec.ts:33 reads the page with isEnabled() right after hover() of line 32',
    'each.spec.ts:35 reads the page with isHidden() right after hover() of line 34',
    'each.spec.ts:37 reads the page with isVisible() right after hover() of line 36',
    'each.spec.ts:39 reads the page with screenshot() right after hover() of line 38',
    'each.spec.ts:41 reads the page with textContent() right after hover() of line 40',
    'each.spec.ts:43 reads the page with $eval() right after hover() of line 42',
    'each.spec.ts:45 reads the page with $$eval() right after hover() of line 44',
  ])
})

test("the scan passes a read after the wait for the page's answer, after an expect that retries, inside an expect's block that retries, after a press, a release, a click and a tap, after a function that ends with a release or with the wait, and an evaluate whose value the test drops", () => {
  // Arrange
  const rightSpec = [
    'async function dragLine(page, from, to) {',
    '  await page.mouse.move(from.x, from.y)',
    '  await page.mouse.down()',
    '  await page.mouse.move(to.x, to.y, { steps: 12 })',
    '  await page.mouse.up()',
    '}',
    'const hoverRow = async (page, row) => {',
    '  await row.hover()',
    '  await pageHasAnswered(page)',
    '}',
    "test('reads once the page has answered', async ({ page }) => {",
    '  await option.hover()',
    '  await pageHasAnswered(page)',
    '  const preview = await panel.innerText()',
    '  await page.mouse.move(10, 10)',
    "  await expect(page.locator('[data-phase]')).toHaveText('over')",
    "  const phase = await page.locator('[data-phase]').textContent()",
    '  await page.mouse.wheel(0, 200)',
    '  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBe(200)',
    '  await expect(async () => {',
    '    await row.hover()',
    "    expect(await panel.textContent()).toBe('Row 2')",
    '  }).toPass()',
    '  await page.mouse.move(20, 20)',
    '  await page.mouse.down()',
    '  const pressed = await face.evaluate((element) => element.className)',
    '  await page.mouse.move(30, 30)',
    '  await page.mouse.up()',
    "  const status = await page.locator('[role=status]').textContent()",
    '  await button.hover()',
    '  await button.click()',
    '  const opened = await menu.isVisible()',
    '  await item.hover()',
    '  await item.tap()',
    '  const tapped = await menu.isVisible()',
    '  await dragLine(page, from, to)',
    '  const joined = await statusOf(page).textContent()',
    '  await hoverRow(page, row)',
    "  const name = await row.getAttribute('aria-label')",
    '  await page.mouse.move(0, 0)',
    '  await box.evaluate((element) => {',
    '    element.focus()',
    '  })',
    '})',
  ].join('\n')

  // Act
  const found = readsRightAfterAMoveIn('right.spec.ts', rightSpec)

  // Assert
  expect(found).toEqual([])
})

test("the scan in its worker thread names the reads right after a move of each spec handed to it, as the scan in the test's own thread does", async () => {
  // Arrange
  const specs = [
    {
      file: 'hover.spec.ts',
      text: "test('t', async () => {\n  await row.hover()\n  const text = await panel.innerText()\n})",
    },
    {
      file: 'wait.spec.ts',
      text: "test('t', async ({ page }) => {\n  await row.hover()\n  await pageHasAnswered(page)\n  const text = await panel.innerText()\n})",
    },
    {
      file: 'wheel.spec.ts',
      text: "test('t', async ({ page }) => {\n  await page.mouse.wheel(0, 90)\n  const top = await list.evaluate((element) => element.scrollTop)\n})",
    },
  ]

  // Act
  const found = await SCAN_THREAD.findings('readsRightAfterAMoveInSpecs', [
    specs,
  ])
  const foundInTheTestsThread = readsRightAfterAMoveInSpecs(specs)

  // Assert
  expect(found).toEqual([
    'hover.spec.ts:3 reads the page with innerText() right after hover() of line 2',
    'wheel.spec.ts:3 reads the page with evaluate() right after mouse.wheel() of line 2',
  ])
  expect(foundInTheTestsThread).toEqual(found)
})

test('a spec whose text holds neither hover nor dispatchEvent as a word, nor mouse with move or wheel, is not parsed though it says that a mouse hovers, and one that writes a move in any way, across lines, through an optional chain or a parenthesis, with a comment between its words or through an escape, is, so the scan never misses a move and its cost follows the specs that can matter', () => {
  // Arrange
  const wordsAlone =
    "test('a mouse that hovers the row lights it', async ({ page }) => page.goto('/'))"
  const hover = "test('t', async () => row.hover())"
  const move = "test('t', async ({ page }) => page.mouse.move(2, 2))"
  const wheel = "test('t', async ({ page }) => page.mouse.wheel(0, 90))"
  const dispatch = "test('t', async () => zone.dispatchEvent('dragenter'))"
  const dispatchInThePage =
    "test('t', async ({ page }) => page.evaluate(() => canvas.dispatchEvent(event)))"
  const acrossLines =
    "test('t', async ({ page }) => page\n  .locator('li')\n  .hover())"
  const optionalChain = "test('t', async ({ page }) => page?.mouse?.move(2, 2))"
  const escape = "test('t', async () => row.ho\\u0076er())"
  const blockComment =
    "test('t', async ({ page }) => page.mouse /* the drag */ .move(2, 2))"
  const lineComment = "test('t', async () => row // the row\n  .hover())"
  const parenthesis = "test('t', async ({ page }) => (page.mouse).move(2, 2))"

  // Act
  const areParsed = [
    wordsAlone,
    hover,
    move,
    wheel,
    dispatch,
    dispatchInThePage,
    acrossLines,
    optionalChain,
    escape,
    blockComment,
    lineComment,
    parenthesis,
  ].map((text) => mayHold(text, MOVE_WORDS))

  // Assert
  expect(areParsed).toEqual([
    false,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    true,
  ])
})

test("no spec of tests/site/ or tests/walk/ reads the page right after a pointer's move, a hover, a wheel or a dispatched event before the page has answered it", async () => {
  // Arrange
  const specs = SPEC_FOLDERS.flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => name.endsWith('.ts'))
      .map((name) => ({
        file: new URL(name, folder).pathname.split('/').slice(-3).join('/'),
        text: readFileSync(new URL(name, folder), 'utf8'),
      })),
  )

  // Act
  // Only the specs that may move the pointer are parsed
  const parsed = specs.filter(({ text }) => mayHold(text, MOVE_WORDS))
  const found = await SCAN_THREAD.findings('readsRightAfterAMoveInSpecs', [
    parsed,
  ])

  // Assert
  // A scan that read no spec, or parsed none, would pass on nothing
  expect(specs.length).toBeGreaterThan(300)
  expect(parsed.length).toBeGreaterThan(80)
  expect(found).toEqual([])
})
