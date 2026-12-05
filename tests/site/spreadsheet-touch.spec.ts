import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

// A browser is launched once for the file with a touch screen as its one pointer, as a phone's or a tablet's is: a cell
// is 44 px tall there, and nothing answers to hover. A describe group cannot launch its own browser.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  launchOptions: TOUCH_SCREEN,
})

/** The page of the spreadsheet specimen. */
const SHEET_PAGE = '/specimens/spreadsheet--cells-and-formulas'

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSheet(page: Page): Promise<void> {
  await page.goto(SHEET_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds a cell by its address.
 *
 * @param page - The page.
 * @param address - The address, such as `B2`.
 * @returns The cell.
 */
function cellOf(page: Page, address: string): Locator {
  return page.locator(`[data-cell="${address}"]`)
}

/**
 * Reads what a cell shows.
 *
 * @param page - The page.
 * @param address - The address, such as `B2`.
 * @returns The cell's text.
 */
async function shownAt(page: Page, address: string): Promise<string> {
  return (
    (await cellOf(page, address).locator('[data-cell-text]').textContent()) ??
    ''
  )
}

/**
 * Finds the middle of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its middle in the page's pixels.
 * @throws When the element has no box on the screen.
 */
async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no middle to press
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/**
 * Starts a finger on the page through the browser's own touch input, which a Playwright tap cannot hold down and move.
 * The browser turns the touches into pointer events of type touch, and into a scroll where the page allows one.
 *
 * @param page - The page.
 * @returns The finger: put it down, move it, lift it.
 */
async function finger(page: Page): Promise<{
  down: (x: number, y: number) => Promise<void>
  move: (x: number, y: number) => Promise<void>
  up: () => Promise<void>
}> {
  const session = await page.context().newCDPSession(page)
  return {
    down: async (x, y): Promise<void> => {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      })
    },
    move: async (x, y): Promise<void> => {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y }],
      })
    },
    up: async (): Promise<void> => {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    },
  }
}

test('a tap selects a cell, and the name box and the formula bar show its address and what it holds', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await cellOf(page, 'D3').tap()

  // Assert
  await expect(page.getByLabel('Name box')).toHaveValue('D3')
  await expect(page.getByLabel('Formula bar')).toHaveValue('451')
  await expect(cellOf(page, 'D3')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Selected cell')
})

test('a double tap edits the cell in place, and Enter commits what was typed', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await cellOf(page, 'B3').tap()
  await cellOf(page, 'B3').tap()
  const editor = page.getByLabel('Edit B3')
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('420')
  await editor.fill('77')
  await editor.press('Enter')

  // Assert
  expect(await shownAt(page, 'B3')).toBe('77')
  await expect(page.getByRole('status')).toHaveText(
    'B3 is now 77. 5 cells that depend on it were recalculated.',
  )
})

test('two taps on different cells are two selections and edit nothing', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await cellOf(page, 'B2').tap()
  await cellOf(page, 'C2').tap()

  // Assert
  await expect(page.getByLabel('Name box')).toHaveValue('C2')
  await expect(page.getByLabel('Edit C2')).toHaveCount(0)
  await expect(page.getByLabel('Edit B2')).toHaveCount(0)
})

test('Select range turns a tap into an extension of the selection from the active cell, says it is on, and turned off a tap selects one cell again', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  const toggle = page.getByRole('button', { name: 'Select range' })
  await cellOf(page, 'B2').tap()

  // Act
  await toggle.tap()
  const isOn = await toggle.getAttribute('aria-pressed')
  await cellOf(page, 'D4').tap()
  const block = await page.getByLabel('Name box').inputValue()
  await toggle.tap()
  const isOff = await toggle.getAttribute('aria-pressed')
  await cellOf(page, 'F8').tap()

  // Assert
  expect([isOn, isOff]).toEqual(['true', 'false'])
  expect(block).toBe('B2:D4')
  await expect(page.getByLabel('Name box')).toHaveValue('F8')
})

test('with Select range on, a finger dragged across cells selects the block between them, and the grid does not scroll under it', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await page.getByRole('button', { name: 'Select range' }).tap()
  const touch = await finger(page)
  const start = await centerOf(cellOf(page, 'A2'))
  const end = await centerOf(cellOf(page, 'C4'))
  const scrollBefore = await page
    .locator('[data-specimen-overlay]')
    .evaluate((strip) => strip.scrollLeft)

  // Act
  await touch.down(start.x, start.y)
  // The finger travels in eight small steps, as a hand does
  for (let step = 1; step <= 8; step += 1) {
    await touch.move(
      start.x + ((end.x - start.x) * step) / 8,
      start.y + ((end.y - start.y) * step) / 8,
    )
  }
  await touch.up()

  // Assert
  await expect(page.getByLabel('Name box')).toHaveValue('A2:C4')
  expect(
    await page
      .locator('[data-specimen-overlay]')
      .evaluate((strip) => strip.scrollLeft),
  ).toBe(scrollBefore)
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Selected range')
})

test('a swipe along the grid scrolls it sideways and selects nothing', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  const session = await page.context().newCDPSession(page)
  const start = await centerOf(cellOf(page, 'B5'))

  // Act
  await session.send('Input.synthesizeScrollGesture', {
    x: start.x,
    y: start.y,
    xDistance: -160,
    yDistance: 0,
    gestureSourceType: 'touch',
  })

  // Assert
  await expect
    .poll(async () =>
      page
        .locator('[data-specimen-overlay]')
        .evaluate((strip) => strip.scrollLeft),
    )
    .toBeGreaterThan(40)
  await expect(page.getByLabel('Name box')).toHaveValue('A1')
})

test('a tap on a column letter selects the column, and on a row number the row', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await page.getByRole('columnheader', { name: 'B', exact: true }).tap()
  const column = await page.getByLabel('Name box').inputValue()
  await page.getByRole('rowheader', { name: '3', exact: true }).tap()
  const row = await page.getByLabel('Name box').inputValue()

  // Assert
  expect([column, row]).toEqual(['B1:B12', 'A3:F3'])
})

test('Copy and Paste by tap move a block of cells, the pasted block is named, and the formulas come across', async ({
  page,
  context,
}) => {
  // Arrange
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openSheet(page)
  await cellOf(page, 'E2').tap()
  await page.getByRole('button', { name: 'Select range' }).tap()
  await cellOf(page, 'E3').tap()
  await page.getByRole('button', { name: 'Select range' }).tap()

  // Act
  await page.getByRole('button', { name: 'Copy' }).tap()
  await expect(page.getByRole('status')).toHaveText(
    'Copied E2:E3: 2 rows by 1 column.',
  )
  await cellOf(page, 'E9').tap()
  await page.getByRole('button', { name: 'Paste' }).tap()

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Pasted 2 rows by 1 column at E9:E10.',
  )
  await expect(page.locator('[data-sheet-phase]')).toHaveText('After paste')
  await cellOf(page, 'E10').tap()
  await expect(page.getByLabel('Formula bar')).toHaveValue('=SUM(B10:D10)')
})

// One test for each screen that a finger is the pointer of: a phone and two widths of a tablet
for (const { width, height, isPhone } of [
  { width: 390, height: 844, isPhone: true },
  { width: 768, height: 1024, isPhone: false },
  { width: 1024, height: 768, isPhone: false },
]) {
  test.describe(`at ${String(width)} px with a touch screen`, () => {
    test.use({ hasTouch: true, isMobile: isPhone, viewport: { width, height } })

    test('every button and text field has a hit area of 44 by 44 px or more, and every cell and header is 44 px tall', async ({
      page,
    }) => {
      // Arrange
      await openSheet(page)

      // Act
      const areas = await measureHitAreas(page.locator('html'))
      const sizes = await page.evaluate(() => {
        const boxes = Array.from(
          document.querySelectorAll(
            '[role="gridcell"], [role="columnheader"], [role="rowheader"]',
          ),
          (element) => element.getBoundingClientRect(),
        )
        return {
          count: boxes.length,
          shortest: Math.min(...boxes.map((box) => box.height)),
          narrowest: Math.min(...boxes.map((box) => box.width)),
        }
      })

      // Assert
      expect(areas.map((area) => area.target.split(/[#. ]/u)[0])).toEqual([
        'button',
        'button',
        'button',
        'input',
        'input',
      ])
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      expect(sizes.count).toBe(72 + 7 + 12)
      expect(sizes.shortest).toBeGreaterThanOrEqual(44)
      expect(sizes.narrowest).toBeGreaterThanOrEqual(44)
    })
  })
}
