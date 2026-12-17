import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

const COLUMN_VIEW_PAGE = '/specimens/column-view--states'

/**
 * Opens the column view's specimen page and waits until its strip is on the page.
 *
 * @param page - The page.
 */
async function openColumnView(page: Page): Promise<void> {
  await page.goto(COLUMN_VIEW_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(stripOf(page)).toBeVisible()
}

/**
 * Finds the live strip of columns.
 *
 * @param page - The page.
 * @returns The strip.
 */
function stripOf(page: Page): Locator {
  return page.locator('[data-column-strip]')
}

/**
 * Finds a live row by its id.
 *
 * @param page - The page.
 * @param id - The row's id.
 * @returns The row.
 */
function rowOf(page: Page, id: string): Locator {
  return page.locator(`[data-column-strip] [data-row-id="${id}"]`)
}

/**
 * Names the live row that has the focus by its id.
 *
 * @param page - The page.
 * @returns The id, or an empty text.
 */
async function focusedRow(page: Page): Promise<string> {
  return page.evaluate(() => {
    const active = document.activeElement
    return active instanceof HTMLElement ? (active.dataset.rowId ?? '') : ''
  })
}

/**
 * Reads where the live strip's columns stand against its edges: the first column's start and the newest column's end,
 * each from the strip's left edge inside its border, and the width the strip shows.
 *
 * @param page - The page.
 * @returns The places, in CSS pixels.
 */
async function placesOfColumns(page: Page): Promise<{
  firstLeft: number
  newestRight: number
  shown: number
  widths: number[]
}> {
  return stripOf(page).evaluate((strip) => {
    const left = strip.getBoundingClientRect().left + strip.clientLeft
    const columns = Array.from(
      strip.querySelectorAll<HTMLElement>('[data-column-index]'),
    )
    return {
      firstLeft: Math.round(
        (columns[0]?.getBoundingClientRect().left ?? 0) - left,
      ),
      newestRight: Math.round(
        (columns.at(-1)?.getBoundingClientRect().right ?? 0) - left,
      ),
      shown: strip.clientWidth,
      widths: columns.map((column) =>
        Math.round(column.getBoundingClientRect().width),
      ),
    }
  })
}

test('Tab reaches the view on its deepest chosen row, Right moves the focus into the next column and Left back to the row it came from, and Up and Down move inside a column past the locked row', async ({
  page,
}) => {
  // protects=#1027 (v1-dr-801): ArrowRight chose the next row of the same column, against check 3 of the entry; fails_when=a side arrow moves inside a column, or an up or down arrow leaves it; no_claim=a screen reader's own keys
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openColumnView(page)

  // Act
  await pressTab(page)
  const onEntry = await focusedRow(page)
  await page.keyboard.press('ArrowUp')
  const afterUp = await focusedRow(page)
  await page.keyboard.press('ArrowRight')
  const afterRight = await focusedRow(page)
  await page.keyboard.press('ArrowLeft')
  const afterLeft = await focusedRow(page)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  const inFirstColumn = await focusedRow(page)
  await page.keyboard.press('ArrowDown')
  const afterDown = await focusedRow(page)
  await page.keyboard.press('ArrowDown')
  const pastTheLocked = await focusedRow(page)
  await page.keyboard.press('ArrowUp')

  // Assert
  expect(onEntry).toBe('task-list')
  expect(afterUp).toBe('specs')
  expect(afterRight).toBe('drafts')
  expect(afterLeft).toBe('specs')
  expect(inFirstColumn).toBe('projects')
  expect(afterDown).toBe('invoices')
  expect(pastTheLocked).toBe('workshop-notes')
  expect(await focusedRow(page)).toBe('invoices')
  await expect(rowOf(page, 'invoices')).toHaveAttribute('data-chosen', 'active')
})

// The stage's phone window and a phone, each as a touch screen
for (const { width, height } of [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
]) {
  test(`at ${String(width)} px the view keeps its columns' width, lets the earliest leave under a fade at the left, and a Tab lands on a row in sight without scrolling it`, async ({
    browser,
  }) => {
    // protects=#1027 (v1-wd-804, v1-mi-802): in the 342 px stage the Rest sample squeezed its columns and cut every name; fails_when=a column narrows with the window, the newest column is cut, or the Tab stop lies outside the view
    // Arrange
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
    })
    const page = await context.newPage()
    await openColumnView(page)
    const scrollBefore = await stripOf(page).evaluate(
      (strip) => strip.scrollLeft,
    )

    // Act
    await pressTab(page)
    const places = await placesOfColumns(page)
    const scrollAfter = await stripOf(page).evaluate(
      (strip) => strip.scrollLeft,
    )
    const stop = await rowOf(page, 'task-list').boundingBox()
    const strip = await stripOf(page).boundingBox()

    // Assert
    expect(places.widths).toEqual([144, 144, 144, 144])
    expect(places.firstLeft).toBeLessThan(0)
    expect(places.newestRight).toBe(places.shown)
    expect(scrollAfter).toBe(scrollBefore)
    expect(await focusedRow(page)).toBe('task-list')
    expect(stop?.x ?? 0).toBeGreaterThanOrEqual((strip?.x ?? 0) + 16)
    await expect(page.locator('[data-strip-fade="start"]')).toHaveAttribute(
      'data-shown',
      '',
    )
    await expect(page.locator('[data-strip-fade="end"]')).not.toHaveAttribute(
      'data-shown',
    )
    await context.close()
  })
}

test('at 390 px a tap on a folder opens its column in place of the preview and the view scrolls to keep the new newest column whole, with the tapped row chosen', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openColumnView(page)

  // Act
  await rowOf(page, 'specs').tap()
  await expect(rowOf(page, 'drafts')).toBeVisible()
  const places = await placesOfColumns(page)

  // Assert
  await expect(rowOf(page, 'specs')).toHaveAttribute('data-chosen', 'active')
  expect(places.widths).toEqual([144, 144, 144, 144])
  expect(places.newestRight).toBe(places.shown)
  await context.close()
})

test('in the 342 px stage a path four folders deep keeps the newest column whole in sight, the focused one beside it', async ({
  browser,
}) => {
  // protects=#1027: check 5 of the entry, the view scrolls sideways and keeps the newest column in sight
  // Arrange
  const context = await browser.newContext({
    viewport: { width: 342, height: 576 },
    hasTouch: true,
  })
  const page = await context.newPage()
  await openColumnView(page)
  await pressTab(page)

  // Act
  // Up to Specs, Right to Drafts: the empty folder opens the fifth column
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  await expect(stripOf(page).getByText('This folder is empty.')).toBeVisible()
  const places = await placesOfColumns(page)
  const drafts = await rowOf(page, 'drafts').boundingBox()
  const strip = await stripOf(page).boundingBox()

  // Assert
  expect(await focusedRow(page)).toBe('drafts')
  expect(places.widths).toEqual([144, 144, 144, 144, 144])
  expect(places.newestRight).toBe(places.shown)
  expect(drafts?.x ?? 0).toBeGreaterThanOrEqual((strip?.x ?? 0) + 16)
  await context.close()
})

test('in the 342 px stage, after Left the focused column stands whole between parts of the columns on each side, so the fade at each edge lies over a column cut through its words', async ({
  browser,
}) => {
  // protects=the design review of #1027 (pr-dr-2): after Left the view ended on whole columns and the right fade lay over blank ground, so the two columns past it showed no sign
  // Arrange
  const context = await browser.newContext({
    viewport: { width: 342, height: 576 },
    hasTouch: true,
  })
  const page = await context.newPage()
  await openColumnView(page)
  await pressTab(page)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  await expect(stripOf(page).getByText('This folder is empty.')).toBeVisible()

  // Act
  await page.keyboard.press('ArrowLeft')
  const shown = await stripOf(page).evaluate((strip) => {
    const left = strip.getBoundingClientRect().left + strip.clientLeft
    const right = left + strip.clientWidth
    const visibleOf = (index: number): number => {
      const box = strip
        .querySelector(`[data-column-index="${String(index)}"]`)
        ?.getBoundingClientRect()
      return box === undefined
        ? 0
        : Math.round(Math.min(box.right, right) - Math.max(box.left, left))
    }
    return { before: visibleOf(1), focused: visibleOf(2), after: visibleOf(3) }
  })

  // Assert
  expect(await focusedRow(page)).toBe('specs')
  expect(shown.focused).toBe(144)
  expect(shown.before).toBeGreaterThanOrEqual(40)
  expect(shown.after).toBeGreaterThanOrEqual(40)
  await expect(page.locator('[data-strip-fade="start"]')).toHaveAttribute(
    'data-shown',
    '',
  )
  await expect(page.locator('[data-strip-fade="end"]')).toHaveAttribute(
    'data-shown',
    '',
  )
  await context.close()
})

test('a press on the locked Payroll takes neither the focus nor the choice: the arrows go on from the row that had the focus', async ({
  page,
}) => {
  // protects=the design review of #1027 (pr-dr-3): a press on Payroll took the focus, and the next Down chose a row of another column
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openColumnView(page)
  await pressTab(page)

  // Act
  // A mouse press where the row stands: Playwright's own click waits for the row to stop being aria-disabled, which it never does
  const payroll = await rowOf(page, 'payroll').boundingBox()
  await page.mouse.click(
    (payroll?.x ?? 0) + (payroll?.width ?? 0) / 2,
    (payroll?.y ?? 0) + (payroll?.height ?? 0) / 2,
  )
  const afterPress = await focusedRow(page)
  await page.keyboard.press('ArrowUp')

  // Assert
  expect(afterPress).toBe('task-list')
  expect(await focusedRow(page)).toBe('specs')
  await expect(rowOf(page, 'projects')).toHaveAttribute('data-chosen', 'path')
})

test('a folder whose rows come slowly shows Loading with its spinner in its column, then its rows', async ({
  page,
}) => {
  // protects=the CLI review of #1047: the component tests read the words of the states and not what is on screen
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  // The slow folder loads for the 900 ms of a timer of the page, which the test holds and turns: an expect that retries
  // on the wall's clock can miss a state that short on a loaded runner (#1081)
  await page.clock.install()
  await openColumnView(page)
  await holdThePageClock(page)
  await rowOf(page, 'invoices').click()

  // Act
  await rowOf(page, 'year-2026').click()
  const loading = stripOf(page).getByText('Loading…')

  // Assert
  await expect(loading).toBeVisible()
  await turnThePageClock(page, 900)
  await expect(rowOf(page, 'march-2026')).toBeVisible()
  await expect(loading).toHaveCount(0)
})

// The four widths the reviews open
for (const { width, isPhone } of [
  { width: 342, isPhone: true },
  { width: 390, isPhone: true },
  { width: 768, isPhone: false },
  { width: 1280, isPhone: false },
]) {
  test(`at ${String(width)} px the key's Deep path sample keeps its newest column whole and in sight, and cuts the earliest at its start only where the strip has no room for all`, async ({
    browser,
  }) => {
    // protects=#1027 (v1-dr-802): the picture cut the newest column on a phone and the first column where it had room to spare
    // Arrange
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      hasTouch: isPhone,
    })
    const page = await context.newPage()
    await openColumnView(page)
    const sample = page
      .locator('li')
      .filter({ has: page.getByRole('heading', { name: 'Deep path' }) })
      .locator('[aria-hidden="true"] > div')

    // Act
    const places = await sample.evaluate((strip) => {
      const box = strip.getBoundingClientRect()
      const left = box.left + strip.clientLeft
      const right = left + strip.clientWidth
      const columns = Array.from(strip.children, (column) =>
        column.getBoundingClientRect(),
      )
      const needed = columns.reduce((sum, column) => sum + column.width, 0)
      return {
        newestStart: Math.round((columns.at(-1)?.left ?? 0) - left),
        newestEndGap: Math.round(right - (columns.at(-1)?.right ?? 0)),
        firstStart: Math.round((columns[0]?.left ?? 0) - left),
        hasRoomForAll: needed <= strip.clientWidth,
      }
    })

    // Assert
    expect(places.newestStart).toBeGreaterThanOrEqual(0)
    expect(places.newestEndGap).toBe(0)
    expect(places.firstStart < 0).toBe(!places.hasRoomForAll)
    await context.close()
  })
}
