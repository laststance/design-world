import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import {
  holdThePageClock,
  pageHasAnswered,
  turnThePageClock,
} from './page-clock.ts'
import { pressTab } from './tab-key.ts'
import { touchDrag } from './touch-gesture.ts'

/** The page of the data grid specimen, which the tests open on its own. */
const GRID_PAGE = '/specimens/data-grid--editable-records'

/**
 * Opens the specimen and waits until its island has run and the grid is drawn.
 *
 * @param page - The page.
 */
async function openGrid(page: Page): Promise<void> {
  await page.goto(GRID_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(gridOf(page)).toBeVisible()
}

/**
 * Finds the grid.
 *
 * @param page - The page.
 * @returns The element with the role of grid.
 */
function gridOf(page: Page): Locator {
  return page.getByRole('grid', { name: 'Stockroom records' })
}

/**
 * Finds a cell of a record by the record's id and the column's id.
 *
 * @param page - The page.
 * @param rowId - The record's id, such as `PT-0001`.
 * @param columnId - The column's id, such as `quantity`.
 * @returns The cell.
 */
function cellOf(page: Page, rowId: string, columnId: string): Locator {
  return page.locator(
    `[data-cell][data-row-id="${rowId}"][data-column-id="${columnId}"]`,
  )
}

/**
 * Finds the header cell of a column.
 *
 * @param page - The page.
 * @param columnId - The column's id.
 * @returns The header cell.
 */
function headerOf(page: Page, columnId: string): Locator {
  return page.locator(`[role="columnheader"][data-column-id="${columnId}"]`)
}

/**
 * Finds the live region's sentence.
 *
 * @param page - The page.
 * @returns The status.
 */
function statusOf(page: Page): Locator {
  return page.getByRole('status')
}

/**
 * Names the cell that holds the keyboard focus as `record/column`, with `header` for the header row.
 *
 * @param page - The page.
 * @returns The name, or an empty string when the focus is not in a cell.
 */
async function focusedCell(page: Page): Promise<string> {
  return page.evaluate(() => {
    const cell = document.activeElement?.closest('[data-cell]')
    return cell instanceof HTMLElement
      ? `${cell.dataset.rowId ?? 'header'}/${cell.dataset.columnId ?? ''}`
      : ''
  })
}

/**
 * Puts the focus on the grid's one Tab stop, as a reader who has tabbed to it has it.
 *
 * @param page - The page.
 */
async function enterGrid(page: Page): Promise<void> {
  await page.locator('[data-cell][tabindex="0"]').focus()
}

/**
 * Lists the ids of the rows of records that are drawn, top to bottom.
 *
 * @param page - The page.
 * @returns The ids.
 */
async function drawnRowIds(page: Page): Promise<string[]> {
  return page
    .locator('[role="row"][data-row-id]')
    .evaluateAll((rows) =>
      rows.map(
        (row) => (row instanceof HTMLElement ? row.dataset.rowId : '') ?? '',
      ),
    )
}

/**
 * Reads the first row of records in the order the grid shows them: the one at the top of the body.
 *
 * @param page - The page.
 * @returns The id of the record with the smallest row index drawn.
 */
async function firstRowId(page: Page): Promise<string> {
  return page.evaluate(() => {
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>('[role="row"][data-row-id]'),
    )
    const sorted = rows.toSorted(
      (first, second) =>
        Number(first.getAttribute('aria-rowindex')) -
        Number(second.getAttribute('aria-rowindex')),
    )
    return sorted[0]?.dataset.rowId ?? ''
  })
}

/**
 * Reads the paint of an element: the computed look the state key and the real thing must share.
 *
 * @param locator - The element.
 * @returns The computed colours, outline and border.
 */
async function paintOf(locator: Locator): Promise<Record<string, string>> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      color: style.color,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineStyle === 'none' ? '0px' : style.outlineWidth,
      outlineColor: style.outlineColor,
    }
  })
}

/** The ids of the data columns, left to right. */
const COLUMN_IDS = [
  'item',
  'sku',
  'category',
  'quantity',
  'price',
  'inStock',
  'shelf',
  'note',
]

/**
 * Scrolls the grid so that a column's resize handle stands in the room beside the pinned columns, where a finger can
 * reach it, and tells whether every point of the handle's 44 by 44 px box lands on the handle.
 *
 * The scan of `hit-area.ts` centres each target on the screen, which on a phone puts a handle under the pinned columns,
 * so it cannot judge a handle there; a reader scrolls the handle out from under them first, as this does.
 *
 * @param page - The page.
 * @param columnId - The column whose handle is judged.
 * @returns Whether the box is 44 by 44 px and each probed point of it lands on the handle.
 */
async function handleIsAllPressable(
  page: Page,
  columnId: string,
): Promise<boolean> {
  return page.evaluate((id) => {
    const grid = document.querySelector('[role="grid"]')
    const handle = document.querySelector(`[data-resize-handle="${id}"]`)
    // The header cells that stick at the left edge: the select box's, and Item's where the grid has room to pin it
    const pinned = Array.from(
      document.querySelectorAll('[role="columnheader"]'),
    ).filter((header) => getComputedStyle(header).position === 'sticky')
    // The page draws the grid and the handle
    if (grid === null || handle === null) {
      return false
    }
    const pinnedRight = Math.max(
      grid.getBoundingClientRect().left,
      ...pinned.map((header) => header.getBoundingClientRect().right),
    )
    const roomCentre = (pinnedRight + grid.getBoundingClientRect().right) / 2
    const before = handle.getBoundingClientRect()
    const isPinnedHandle = pinned.some((header) => header.contains(handle))
    // A pinned column's own handle stays where it is; the others scroll into the middle of the room beside them
    if (!isPinnedHandle) {
      grid.scrollLeft += before.left + before.width / 2 - roomCentre
    }
    const box = handle.getBoundingClientRect()
    let isAllPressable = box.width >= 44 && box.height >= 44
    // Every second pixel of the box
    for (let x = box.left + 1; x < box.right; x += 2) {
      // Each point down the column of the box
      for (let y = box.top + 1; y < box.bottom; y += 2) {
        isAllPressable =
          isAllPressable && handle.contains(document.elementFromPoint(x, y))
      }
    }
    return isAllPressable
  }, columnId)
}

/**
 * Reads where an element stands in the viewport.
 *
 * @param locator - The element.
 * @returns Its box.
 * @throws When the element is not drawn.
 */
async function boxOf(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  // An element that is not drawn has no box, which a test cannot go on from
  if (box === null) {
    throw new Error('The element is not drawn.')
  }
  return box
}

test('one Tab goes from the toolbar into the grid, lands on a single cell, and the next Tab leaves the grid', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  // Clear selection, the toolbar's last stop, stays on the Tab path with nothing to do (#1042)
  await page.getByRole('button', { name: 'Clear selection' }).focus()

  // Act
  await pressTab(page)
  const first = await focusedCell(page)
  await pressTab(page)
  const afterLeaving = await focusedCell(page)
  const tabStops = await page.locator('[data-cell][tabindex="0"]').count()

  // Assert
  expect(first).toBe('header/select')
  expect(afterLeaving).toBe('')
  expect(tabStops).toBe(1)
})

test('Shift and Tab leaves the grid and Tab comes back to the cell the arrow keys left the focus on, not to the first cell', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'select').focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')

  // Act
  await pressTab(page, 'back')
  const outside = await focusedCell(page)
  await expect(
    page.getByRole('button', { name: 'Clear selection' }),
  ).toBeFocused()
  await pressTab(page)
  const afterReturn = await focusedCell(page)

  // Assert
  expect(outside).toBe('')
  expect(afterReturn).toBe('PT-0002/sku')
})

test('the arrow keys move the focus one cell at a time, from the header down into the records, and stop at the edges instead of wrapping', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await enterGrid(page)

  // Act
  await page.keyboard.press('ArrowRight')
  const header = await focusedCell(page)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  const down = await focusedCell(page)
  await page.keyboard.press('ArrowLeft')
  const left = await focusedCell(page)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  const leftEdge = await focusedCell(page)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  const topEdge = await focusedCell(page)

  // Assert
  expect(header).toBe('header/item')
  expect(down).toBe('PT-0002/item')
  expect(left).toBe('PT-0002/select')
  expect(leftEdge).toBe('PT-0002/select')
  expect(topEdge).toBe('header/select')
})

test('Home and End go to the first and the last cell of the row, and Control with them to the first and the last cell of the whole grid, which scrolls to show it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0003', 'price').focus()

  // Act
  await page.keyboard.press('End')
  const end = await focusedCell(page)
  await page.keyboard.press('Home')
  const home = await focusedCell(page)
  await page.keyboard.press('ControlOrMeta+End')
  const last = await focusedCell(page)
  await expect(cellOf(page, 'PT-0240', 'note')).toBeFocused()
  const gridBox = await boxOf(gridOf(page))
  const lastBox = await boxOf(cellOf(page, 'PT-0240', 'note'))
  await page.keyboard.press('ControlOrMeta+Home')
  const first = await focusedCell(page)

  // Assert
  expect(end).toBe('PT-0003/note')
  expect(home).toBe('PT-0003/select')
  expect(last).toBe('PT-0240/note')
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(
    gridBox.y + gridBox.height,
  )
  expect(lastBox.x + lastBox.width).toBeLessThanOrEqual(
    gridBox.x + gridBox.width + 1,
  )
  expect(first).toBe('header/select')
})

test('Page Down and Page Up jump a screenful of rows, keep the focused cell on screen under the sticky header, and stop at the first and last rows', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'quantity').focus()

  // Act
  await page.keyboard.press('PageDown')
  const once = await focusedCell(page)
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  const thrice = await focusedCell(page)
  const gridBox = await boxOf(gridOf(page))
  const headerBox = await boxOf(headerOf(page, 'quantity'))
  const cellBox = await boxOf(cellOf(page, 'PT-0025', 'quantity'))
  await page.keyboard.press('PageUp')
  const back = await focusedCell(page)
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.press('PageDown')
  const bottom = await focusedCell(page)

  // Assert
  expect(once).toBe('PT-0009/quantity')
  expect(thrice).toBe('PT-0025/quantity')
  expect(cellBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1)
  expect(cellBox.y + cellBox.height).toBeLessThanOrEqual(
    gridBox.y + gridBox.height + 1,
  )
  expect(back).toBe('PT-0017/quantity')
  expect(bottom).toBe('PT-0240/note')
})

test('Enter opens the editor of a quantity with its value selected, typing replaces it, and Enter saves it, says what was saved and puts the focus back on the cell', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'quantity').focus()

  // Act
  await page.keyboard.press('Enter')
  const editor = page.getByRole('textbox', {
    name: 'Quantity of Brass hinge',
  })
  const opened = await editor.inputValue()
  const phaseWhileEditing = await page
    .locator('[data-grid-phase]')
    .textContent()
  await expect(editor).toBeFocused()
  await page.keyboard.type('42')
  await page.keyboard.press('Enter')

  // Assert
  expect(opened).toBe('17')
  expect(phaseWhileEditing).toBe('Editing')
  await expect(editor).toHaveCount(0)
  await expect(cellOf(page, 'PT-0001', 'quantity')).toHaveText('42')
  await expect(cellOf(page, 'PT-0001', 'quantity')).toBeFocused()
  await expect(statusOf(page)).toHaveText('Saved Quantity of Brass hinge: 42.')
  await expect(page.locator('[data-grid-phase]')).toHaveText('Idle')
})

test('F2 opens the editor too, and Escape cancels it: the old value stays and the status says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0002', 'item').focus()

  // Act
  await page.keyboard.press('F2')
  await page.keyboard.type('Something else')
  await page.keyboard.press('Escape')

  // Assert
  await expect(cellOf(page, 'PT-0002', 'item')).toHaveText('Brass latch')
  await expect(cellOf(page, 'PT-0002', 'item')).toBeFocused()
  await expect(statusOf(page)).toHaveText(
    'Cancelled. Item of Brass latch is still Brass latch.',
  )
})

test('a letter typed on a text cell opens its editor with that letter, and the next letters follow it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'note').focus()

  // Act
  await page.keyboard.type('Dented')
  const editor = page.getByRole('textbox', { name: 'Note of Brass hinge' })
  await page.keyboard.press('Enter')

  // Assert
  await expect(editor).toHaveCount(0)
  await expect(cellOf(page, 'PT-0001', 'note')).toHaveText('Dented')
})

test('a price is edited with two decimals shown, and saving 2 writes it as 2.00', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'price').focus()

  // Act
  await page.keyboard.press('Enter')
  const opened = await page
    .getByRole('textbox', { name: 'Unit price of Brass hinge' })
    .inputValue()
  await page.keyboard.type('2')
  await page.keyboard.press('Enter')

  // Assert
  expect(opened).toBe('1.50')
  await expect(cellOf(page, 'PT-0001', 'price')).toHaveText('2.00')
})

test('the Category cell opens a list of the six categories that takes a choice and Enter saves it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'category').focus()

  // Act
  await page.keyboard.press('Enter')
  const list = page.getByRole('combobox', { name: 'Category of Brass hinge' })
  await expect(list).toBeFocused()
  await expect(list).toHaveValue('Hardware')
  await list.selectOption('Fasteners')
  await page.keyboard.press('Enter')

  // Assert
  await expect(list).toHaveCount(0)
  await expect(cellOf(page, 'PT-0001', 'category')).toHaveText('Fasteners')
  await expect(statusOf(page)).toHaveText(
    'Saved Category of Brass hinge: Fasteners.',
  )
})

test('the In stock cell opens a check box that Space turns over and Enter saves, and Space on the cell turns it over with no editor', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'inStock').focus()

  // Act
  await page.keyboard.press('Enter')
  const box = page.getByRole('checkbox', { name: 'In stock of Brass hinge' })
  await expect(box).toBeFocused()
  await expect(box).toBeChecked()
  await page.keyboard.press('Space')
  await expect(box).not.toBeChecked()
  await page.keyboard.press('Enter')
  await expect(cellOf(page, 'PT-0001', 'inStock')).toHaveText('No')
  await cellOf(page, 'PT-0002', 'inStock').focus()
  await page.keyboard.press('Space')

  // Assert
  await expect(cellOf(page, 'PT-0002', 'inStock')).toHaveText('No')
  await expect(statusOf(page)).toHaveText('Brass latch is out of stock.')
})

test('a quantity that is not allowed stays open with the cell in its error state, an error word, the reason in the status, and the old value comes back on Escape', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'quantity').focus()

  // Act
  await page.keyboard.press('Enter')
  await page.keyboard.type('1000')
  await page.keyboard.press('Enter')
  const editor = page.getByRole('textbox', { name: 'Quantity of Brass hinge' })

  // Assert
  await expect(editor).toBeFocused()
  await expect(editor).toHaveAttribute('aria-invalid', 'true')
  await expect(cellOf(page, 'PT-0001', 'quantity')).toHaveAttribute(
    'data-invalid',
    '',
  )
  await expect(cellOf(page, 'PT-0001', 'quantity')).toContainText('Not allowed')
  await expect(page.locator('[data-grid-phase]')).toHaveText('Cell error')
  await expect(statusOf(page)).toHaveText(
    'Not saved. Quantity is a whole number from 0 to 999.',
  )
  await expect(editor).toHaveAccessibleDescription(
    'Not saved. Quantity is a whole number from 0 to 999.',
  )
  await page.keyboard.press('Escape')
  await expect(cellOf(page, 'PT-0001', 'quantity')).toHaveText('17')
  await expect(page.locator('[data-grid-phase]')).toHaveText('Idle')
})

test('typing after a refusal takes the error back, and a correct value then saves', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'shelf').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.type('Z-99')
  await page.keyboard.press('Enter')
  const editor = page.getByRole('textbox', { name: 'Shelf of Brass hinge' })
  await expect(editor).toHaveAttribute('aria-invalid', 'true')

  // Act
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('c-07')

  // Assert
  await expect(editor).not.toHaveAttribute('aria-invalid', 'true')
  await page.keyboard.press('Enter')
  await expect(cellOf(page, 'PT-0001', 'shelf')).toHaveText('C-07')
})

test('clicking another cell while a value that is not allowed is open drops the edit and says why it was not saved', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'quantity').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.type('abc')

  // Act
  await cellOf(page, 'PT-0003', 'item').click()

  // Assert
  await expect(cellOf(page, 'PT-0001', 'quantity')).toHaveText('17')
  await expect(cellOf(page, 'PT-0003', 'item')).toBeFocused()
  await expect(statusOf(page)).toHaveText(
    'Not saved. Quantity is a whole number from 0 to 999.',
  )
})

test('Enter on the read-only Code cell opens no editor and says the column is read-only', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'sku').focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(cellOf(page, 'PT-0001', 'sku')).toHaveAttribute(
    'aria-readonly',
    'true',
  )
  await expect(page.locator('[data-editor]')).toHaveCount(0)
  await expect(statusOf(page)).toHaveText('Code is read-only.')
})

test('a double click opens the editor of a cell', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)

  // Act
  await cellOf(page, 'PT-0004', 'item').dblclick()

  // Assert
  await expect(
    page.getByRole('textbox', { name: 'Item of Brass shelf bracket' }),
  ).toBeFocused()
})

test('pressing a header sorts its column ascending, descending and back to the order the records came in, and the header says so in aria-sort', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const header = headerOf(page, 'quantity')

  // Act
  await header.click()
  await expect(header).toHaveAttribute('aria-sort', 'ascending')
  const ascending = await firstRowId(page)
  await expect(statusOf(page)).toHaveText('Sorted by Quantity, ascending.')
  await header.click()
  await expect(header).toHaveAttribute('aria-sort', 'descending')
  const descending = await firstRowId(page)
  await header.click()

  // Assert
  expect(ascending).toBe('PT-0007')
  expect(descending).toBe('PT-0055')
  await expect(header).toHaveAttribute('aria-sort', 'none')
  expect(await firstRowId(page)).toBe('PT-0001')
  await expect(headerOf(page, 'item')).toHaveAttribute('aria-sort', 'none')
})

test('Enter and Space on a focused header sort its column from the keyboard, and sorting another column clears the first', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await headerOf(page, 'item').focus()

  // Act
  await page.keyboard.press('Enter')
  const byItem = await headerOf(page, 'item').getAttribute('aria-sort')
  await page.keyboard.press('Space')
  const descending = await headerOf(page, 'item').getAttribute('aria-sort')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')

  // Assert
  expect(byItem).toBe('ascending')
  expect(descending).toBe('descending')
  await expect(headerOf(page, 'category')).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(headerOf(page, 'item')).toHaveAttribute('aria-sort', 'none')
})

test('editing the value of the sorted column moves the record to its new place and the focus goes with it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await headerOf(page, 'quantity').click()
  await cellOf(page, 'PT-0007', 'quantity').focus()

  // Act
  await page.keyboard.press('Enter')
  await page.keyboard.type('999')
  await page.keyboard.press('Enter')

  await expect(cellOf(page, 'PT-0007', 'quantity')).toHaveText('999')
  const rowIndex = await page
    .locator('[role="row"][data-row-id="PT-0007"]')
    .getAttribute('aria-rowindex')
  const focus = await focusedCell(page)
  await gridOf(page).evaluate((element) => {
    element.scrollTop = 0
  })
  await expect(cellOf(page, 'PT-0018', 'quantity')).toBeVisible()

  // Assert
  expect(rowIndex).toBe('241')
  expect(focus).toBe('PT-0007/quantity')
  expect(await firstRowId(page)).toBe('PT-0018')
})

test('dragging the edge of a header with the mouse makes the column wider while the grid says Resizing, and the status says the width at the end', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const header = headerOf(page, 'item')
  const handle = page.locator('[data-resize-handle="item"]')
  const before = await boxOf(header)
  const handleBox = await boxOf(handle)
  const x = handleBox.x + handleBox.width / 2
  const y = handleBox.y + handleBox.height / 2

  // Act
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 30, y, { steps: 4 })
  await page.mouse.move(x + 60, y, { steps: 4 })
  // The reads wait for the page's answer to the last move: the grid's phase and the column's width (#1081)
  await pageHasAnswered(page)
  const phaseWhileDragging = await page
    .locator('[data-grid-phase]')
    .textContent()
  const during = await boxOf(header)
  await page.mouse.up()

  // Assert
  expect(before.width).toBe(168)
  expect(phaseWhileDragging).toBe('Resizing')
  expect(during.width).toBe(228)
  await expect(page.locator('[data-grid-phase]')).toHaveText('Idle')
  await expect(statusOf(page)).toHaveText('Item column is 228 px wide.')
  expect((await boxOf(header)).width).toBe(228)
  expect((await boxOf(cellOf(page, 'PT-0001', 'item'))).width).toBe(228)
})

test('a column cannot be dragged narrower than 96 px, and the sort does not change by a drag that began on the handle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const handleBox = await boxOf(page.locator('[data-resize-handle="quantity"]'))
  const x = handleBox.x + handleBox.width / 2
  const y = handleBox.y + handleBox.height / 2

  // Act
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 400, y, { steps: 6 })
  await page.mouse.up()

  // Assert
  expect((await boxOf(headerOf(page, 'quantity'))).width).toBe(96)
  await expect(headerOf(page, 'quantity')).toHaveAttribute('aria-sort', 'none')
})

test('Shift with the side arrows on a header resizes its column by 16 px and says the width, down to 96 px and no further', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await headerOf(page, 'item').focus()

  // Act
  await page.keyboard.press('Shift+ArrowRight')
  const wider = (await boxOf(headerOf(page, 'item'))).width
  await expect(statusOf(page)).toHaveText('Item column is 184 px wide.')
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('Shift+ArrowLeft')
  const narrower = (await boxOf(headerOf(page, 'item'))).width
  // Twelve more presses are more than the 56 px the column has left to give
  for (let press = 0; press < 12; press++) {
    await page.keyboard.press('Shift+ArrowLeft')
  }
  const narrowest = (await boxOf(headerOf(page, 'item'))).width

  // Assert
  expect(wider).toBe(184)
  expect(narrower).toBe(152)
  expect(narrowest).toBe(96)
  expect(await focusedCell(page)).toBe('header/item')
})

test('the Columns list hides a column with its check box, the arrow keys skip it, and showing it brings it back; Escape closes the list and gives the button the focus', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const button = page.getByRole('button', { name: /^Columns/u })

  // Act
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('checkbox', { name: 'Code', exact: true }).uncheck()
  await expect(headerOf(page, 'sku')).toHaveCount(0)
  await expect(button).toHaveText('Columns (7 of 8)')
  await expect(statusOf(page)).toHaveText(
    'Code column hidden. 7 of 8 columns shown.',
  )
  await cellOf(page, 'PT-0001', 'item').focus()
  await page.keyboard.press('ArrowRight')
  const skipped = await focusedCell(page)
  const colindex = await headerOf(page, 'category').getAttribute(
    'aria-colindex',
  )
  await page.getByRole('checkbox', { name: 'Code', exact: true }).focus()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('group', { name: 'Show columns' })).toHaveCount(0)
  await expect(button).toBeFocused()
  await button.click()
  await page.getByRole('checkbox', { name: 'Code', exact: true }).check()

  // Assert
  expect(skipped).toBe('PT-0001/category')
  expect(colindex).toBe('4')
  await expect(headerOf(page, 'sku')).toBeVisible()
  await expect(button).toHaveText('Columns (8 of 8)')
})

test('the last shown column cannot be hidden: its check box is disabled', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await page.getByRole('button', { name: /^Columns/u }).click()
  const names = [
    'Code',
    'Category',
    'Quantity',
    'Unit price',
    'In stock',
    'Shelf',
    'Note',
  ]

  // Act
  // Every column but Item is hidden in turn
  for (const name of names) {
    await page.getByRole('checkbox', { name, exact: true }).uncheck()
  }

  // Assert
  await expect(
    page.getByRole('checkbox', { name: 'Item', exact: true }),
  ).toBeDisabled()
  await expect(page.locator('[role="columnheader"]')).toHaveCount(2)
})

test('the first column stays in place while the rest scroll sideways, and scrolls away with the rest once the pin is off', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 800 })
  await openGrid(page)
  const grid = gridOf(page)
  const item = headerOf(page, 'item')
  const code = headerOf(page, 'sku')
  const pinnedBefore = (await boxOf(item)).x
  const codeBefore = (await boxOf(code)).x

  // Act
  await grid.evaluate((element) => {
    element.scrollLeft = 150
  })
  const pinnedAfter = (await boxOf(item)).x
  const codeAfter = (await boxOf(code)).x
  await page.getByRole('button', { name: 'Pin first column' }).click()
  const unpinned = (await boxOf(item)).x

  // Assert
  expect(pinnedAfter).toBe(pinnedBefore)
  expect(codeAfter).toBe(codeBefore - 150)
  expect(unpinned).toBe(pinnedBefore - 150)
  await expect(
    page.getByRole('button', { name: 'Pin first column' }),
  ).toHaveAttribute('aria-pressed', 'false')
})

test('a cell in a column that lies past the right edge is scrolled into view when the keyboard reaches it, and one under the pinned columns is scrolled out from under them', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'item').focus()

  // Act
  await page.keyboard.press('End')
  await expect(cellOf(page, 'PT-0001', 'note')).toBeFocused()
  const gridBox = await boxOf(gridOf(page))
  const noteBox = await boxOf(cellOf(page, 'PT-0001', 'note'))
  // Six steps to the left, from Note to Code, with the pinned Item column beside it
  for (let press = 0; press < 6; press++) {
    await page.keyboard.press('ArrowLeft')
  }
  await expect(cellOf(page, 'PT-0001', 'sku')).toBeFocused()
  const itemBox = await boxOf(cellOf(page, 'PT-0001', 'item'))
  const codeBox = await boxOf(cellOf(page, 'PT-0001', 'sku'))

  // Assert
  expect(noteBox.x + noteBox.width).toBeLessThanOrEqual(
    gridBox.x + gridBox.width,
  )
  expect(codeBox.x).toBeGreaterThanOrEqual(itemBox.x + itemBox.width - 1)
})

test('a check box selects its row, Shift and a check box selects the range from the last one chosen, and the count says how many rows are selected', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const count = page.locator('[data-selection-count]')

  // Act
  await page.getByRole('checkbox', { name: 'Select Brass hinge' }).click()
  await expect(count).toHaveText('1 of 240 rows selected.')
  await page
    .getByRole('checkbox', { name: 'Select Brass wood screw' })
    .click({ modifiers: ['Shift'] })

  // Assert
  await expect(count).toHaveText('5 of 240 rows selected.')
  // Each of the five rows of the range says it is selected
  for (const rowId of ['PT-0001', 'PT-0002', 'PT-0003', 'PT-0004', 'PT-0005']) {
    await expect(
      page.locator(`[role="row"][data-row-id="${rowId}"]`),
    ).toHaveAttribute('aria-selected', 'true')
  }
  await expect(
    page.locator('[role="row"][data-row-id="PT-0006"]'),
  ).toHaveAttribute('aria-selected', 'false')
  await expect(statusOf(page)).toHaveText('5 of 240 rows selected.')
  await expect(
    page.getByRole('button', { name: 'Clear selection' }),
  ).toBeEnabled()
})

test('Enter on Clear selection clears the rows and leaves the focus on the button, which stays on the Tab path with the reason beside it', async ({
  page,
}) => {
  // protects=#1042: the button turned disabled under its own keyboard press and the focus fell to the page body, in three engines; fails_when=the focus is anywhere but the button after Enter
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'select').locator('input').click()
  const clear = page.getByRole('button', { name: 'Clear selection' })
  await clear.focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.locator('[data-selection-count]')).toHaveText(
    'No rows selected.',
  )
  await expect(clear).toBeFocused()
  await expect(clear).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('[data-selection-count]')).toBeVisible()
})

test('a click on a check box keeps the grid one Tab stop and leaves the arrow keys working from that row', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)

  // Act
  await page.getByRole('checkbox', { name: 'Select Brass drawer pull' }).click()
  const focus = await focusedCell(page)
  await page.keyboard.press('ArrowDown')

  // Assert
  expect(focus).toBe('PT-0003/select')
  expect(await focusedCell(page)).toBe('PT-0004/select')
  expect(await page.locator('[data-cell][tabindex="0"]').count()).toBe(1)
})

test('the header check box selects every row, shows a mixed mark when only some are selected, and clears them all when pressed again', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const all = page.getByRole('checkbox', { name: 'Select all rows' })
  const count = page.locator('[data-selection-count]')

  // Act
  await page.getByRole('checkbox', { name: 'Select Brass hinge' }).click()
  const mixed = await all.evaluate((input) =>
    input instanceof HTMLInputElement ? input.indeterminate : false,
  )
  await all.click()
  await expect(count).toHaveText('240 of 240 rows selected.')
  await expect(all).toBeChecked()
  await all.click()

  // Assert
  expect(mixed).toBe(true)
  await expect(count).toHaveText('No rows selected.')
  await expect(all).not.toBeChecked()
})

test('Space on the selection cell, Shift and Space on any cell, Shift and Down, and Control and A select rows from the keyboard', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const count = page.locator('[data-selection-count]')
  await cellOf(page, 'PT-0001', 'select').focus()

  // Act
  await page.keyboard.press('Space')
  await expect(count).toHaveText('1 of 240 rows selected.')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')
  await expect(count).toHaveText('3 of 240 rows selected.')
  await cellOf(page, 'PT-0010', 'price').focus()
  await page.keyboard.press('Shift+Space')
  await expect(count).toHaveText('4 of 240 rows selected.')
  await page.keyboard.press('ControlOrMeta+a')

  // Assert
  await expect(count).toHaveText('240 of 240 rows selected.')
  await expect(
    page.locator('[role="row"][data-row-id="PT-0002"]'),
  ).toHaveAttribute('aria-selected', 'true')
})

test('the grid holds 240 records but draws only the rows near the screen, at any scroll position, and says the real count in aria-rowcount', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const grid = gridOf(page)
  const drawnAtTop = (await drawnRowIds(page)).length
  const counts: number[] = []

  // Act
  // From the top to far past the bottom, the rows drawn are counted at each stop
  for (const top of [0, 1200, 3000, 6000, 10_000]) {
    await grid.evaluate((element, scrollTop) => {
      element.scrollTop = scrollTop
    }, top)
    await page.waitForTimeout(50)
    counts.push((await drawnRowIds(page)).length)
  }
  await expect(cellOf(page, 'PT-0240', 'item')).toBeVisible()

  // Assert
  await expect(grid).toHaveAttribute('aria-rowcount', '241')
  await expect(grid).toHaveAttribute('aria-colcount', '9')
  expect(drawnAtTop).toBeGreaterThanOrEqual(9)
  expect(Math.max(...counts)).toBeLessThan(30)
  expect(await drawnRowIds(page)).not.toContain('PT-0001')
})

test('the header stays in place while the rows scroll under it, and each drawn row says its place among the 241 in aria-rowindex', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const header = headerOf(page, 'item')
  const before = await boxOf(header)

  // Act
  await gridOf(page).evaluate((element) => {
    element.scrollTop = 2000
  })
  await expect(cellOf(page, 'PT-0046', 'item')).toBeVisible()
  const after = await boxOf(header)
  const rowIndex = await page
    .locator('[role="row"][data-row-id="PT-0046"]')
    .getAttribute('aria-rowindex')

  // Assert
  expect(after.y).toBe(before.y)
  expect(rowIndex).toBe('47')
})

test('Reload shows the loading state: the grid is busy and shows placeholder bars, then the records come back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  // A load is a timer of the page (900 ms): held, the clock stands in the loading state while it is read, however slow
  // the machine between the four reads (#1113)
  await page.clock.install()
  await openGrid(page)
  await holdThePageClock(page)

  // Act
  await page.getByRole('button', { name: 'Reload' }).click()

  // Assert
  await expect(gridOf(page)).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('[data-grid-phase]')).toHaveText('Loading')
  await expect(gridOf(page).locator('[data-skeleton]')).toBeVisible()
  await expect(statusOf(page)).toHaveText('Loading records.')
  // The load's 900 ms of the page's clock, and a little more
  await turnThePageClock(page, 950)
  await expect(gridOf(page)).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('[data-grid-phase]')).toHaveText('Idle')
  await expect(statusOf(page)).toHaveText('Loaded 240 records.')
  await expect(cellOf(page, 'PT-0001', 'item')).toBeVisible()
})

test('a filter that matches nothing shows the empty state with a sentence, and clearing the filter brings every record back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const filter = page.getByRole('searchbox', { name: 'Filter records' })

  // Act
  await filter.fill('zzz')

  // Assert
  await expect(page.locator('[data-grid-phase]')).toHaveText('Empty')
  await expect(
    page.getByText(
      'No record matches "zzz". Clear the filter to see every record again.',
    ),
  ).toBeVisible()
  await expect(gridOf(page)).toHaveAttribute('aria-rowcount', '1')
  await expect(statusOf(page)).toHaveText('0 of 240 records match.')
  await filter.fill('')
  await expect(page.locator('[data-grid-phase]')).toHaveText('Idle')
  await expect(gridOf(page)).toHaveAttribute('aria-rowcount', '241')
})

test('a filter keeps the records that hold its words, and the arrow keys then move over those rows only', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  await page
    .getByRole('searchbox', { name: 'Filter records' })
    .fill('brass hinge')

  // Act
  await cellOf(page, 'PT-0001', 'item').focus()
  await page.keyboard.press('ArrowDown')

  // Assert
  expect(await drawnRowIds(page)).toEqual(['PT-0001'])
  expect(await focusedCell(page)).toBe('PT-0001/item')
  await expect(statusOf(page)).toHaveText('1 of 240 records match.')
})

test('the page loads the script of its own specimen and of no other specimen', async ({
  page,
}) => {
  // Arrange
  const scripts: string[] = []
  page.on('request', (request) => {
    // Only the page's scripts say which specimens it loads
    if (request.resourceType() === 'script') {
      scripts.push(new URL(request.url()).pathname)
    }
  })

  // Act
  await openGrid(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen|Columns|DropAndPaste)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(
    scripts.some((path) => /\/EditableRecords\.[\w-]+\.js$/u.test(path)),
  ).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the page names all thirteen states under the grid, each as a heading', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)

  // Act
  const names = await page.getByRole('heading', { level: 3 }).allTextContents()

  // Assert
  expect(names).toEqual([
    'Idle',
    'Hover',
    'Focused cell',
    'Editing',
    'Cell error',
    'Selected row',
    'Sorted ascending',
    'Sorted descending',
    'Resizing',
    'Loading',
    'Empty',
    'Read-only cell',
    'Pinned column',
  ])
})

test(
  'the pinned sample of hover looks like the real row under the mouse pointer, and not like the idle row',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openGrid(page)
    const row = page.locator('[role="row"][data-row-id="PT-0003"]')
    await page.mouse.move(0, 0)
    const idleReal = await paintOf(row)

    // Act
    await row.hover()
    const hoverReal = await paintOf(row)
    const hoverSample = await paintOf(page.locator('[data-sample="hover"]'))

    // Assert
    expect(hoverSample.background).toBe(hoverReal.background)
    expect(hoverReal.background).not.toBe(idleReal.background)
  },
)

test('the pinned samples of idle and selected look like the real rows in the same state, and the three samples of a row look different from each other', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGrid(page)
  const row = page.locator('[role="row"][data-row-id="PT-0003"]')
  const selectedRow = page.locator('[role="row"][data-row-id="PT-0005"]')
  await page.getByRole('checkbox', { name: 'Select Brass wood screw' }).click()
  await page.mouse.move(0, 0)
  const idleReal = await paintOf(row)

  // Act
  const selectedReal = await paintOf(selectedRow)
  const idleSample = await paintOf(page.locator('[data-sample="idle"]'))
  const hoverSample = await paintOf(page.locator('[data-sample="hover"]'))
  const selectedSample = await paintOf(
    page.locator('[data-sample="selected-row"]'),
  )

  // Assert
  expect(idleSample.background).toBe(idleReal.background)
  expect(selectedSample.background).toBe(selectedReal.background)
  expect(
    new Set([
      idleSample.background,
      hoverSample.background,
      selectedSample.background,
    ]).size,
  ).toBe(3)
})

test('the pinned sample of the focused cell draws the outline the real focused cell draws', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'item').focus()

  // Act
  const real = await paintOf(cellOf(page, 'PT-0001', 'item'))
  const sample = await paintOf(
    page.locator('[data-sample="focused-cell"] > div').first(),
  )
  const resting = await paintOf(cellOf(page, 'PT-0001', 'sku'))

  // Assert
  expect(real.outlineStyle).toBe('solid')
  expect(real.outlineWidth).toBe('2px')
  expect(sample.outlineStyle).toBe(real.outlineStyle)
  expect(sample.outlineWidth).toBe(real.outlineWidth)
  expect(sample.outlineColor).toBe(real.outlineColor)
  expect(resting.outlineWidth).toBe('0px')
})

test('the pinned samples of the editor and of a refused value draw the lines the real editor draws', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGrid(page)
  await cellOf(page, 'PT-0001', 'quantity').focus()
  await page.keyboard.press('Enter')
  const editor = page.getByRole('textbox', { name: 'Quantity of Brass hinge' })

  // Act
  const editing = await paintOf(editor)
  await page.keyboard.type('x')
  await page.keyboard.press('Enter')
  const refused = await paintOf(editor)
  const editingSample = await paintOf(
    page.locator('[data-sample="editing"] > div'),
  )
  const refusedSample = await paintOf(
    page.locator('[data-sample="cell-error"] > div').first(),
  )

  // Assert
  expect(editingSample).toEqual(editing)
  expect(refusedSample).toEqual(refused)
  expect(refused.outlineStyle).toBe('dashed')
  expect(editing.outlineStyle).toBe('solid')
})

test('the pinned samples of a sorted header, of the read-only cell and of the dragged handle look like the real ones', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGrid(page)
  await headerOf(page, 'quantity').click()
  const handleBox = await boxOf(page.locator('[data-resize-handle="quantity"]'))
  const x = handleBox.x + handleBox.width / 2
  const y = handleBox.y + handleBox.height / 2

  // Act
  await page.mouse.move(0, 0)
  const sortedReal = await paintOf(headerOf(page, 'quantity'))
  const unsortedReal = await paintOf(headerOf(page, 'category'))
  const sortedSample = await paintOf(
    page.locator('[data-sample="sorted-ascending"]'),
  )
  const readOnlyReal = await paintOf(cellOf(page, 'PT-0007', 'sku'))
  const readOnlySample = await paintOf(
    page.locator('[data-sample="read-only"] > div').first(),
  )
  await page.mouse.move(x, y)
  await page.mouse.down()
  const handleLineReal = await paintOf(
    page.locator('[data-resize-handle="quantity"] > span'),
  )
  await page.mouse.up()
  const handleLineSample = await paintOf(
    page.locator('[data-sample="resizing"] [data-resizing] > span'),
  )

  // Assert
  expect(sortedSample.color).toBe(sortedReal.color)
  expect(sortedReal.color).not.toBe(unsortedReal.color)
  expect(readOnlySample.color).toBe(readOnlyReal.color)
  expect(handleLineSample.background).toBe(handleLineReal.background)
})

test('the rows, the header cells and the handle change with a transition for a reader who allows motion, and at once for one who asked for less', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openGrid(page)
  const durationOf = async (locator: Locator): Promise<string> =>
    locator.evaluate((element) => getComputedStyle(element).transitionDuration)
  const row = page.locator('[role="row"][data-row-id="PT-0001"]')
  const header = headerOf(page, 'item')
  const handleLine = page.locator('[data-resize-handle="item"] > span')

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = [
    await durationOf(row),
    await durationOf(header),
    await durationOf(handleLine),
  ]
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = [
    await durationOf(row),
    await durationOf(header),
    await durationOf(handleLine),
  ]

  // Assert
  expect(withMotion).toEqual(['0.15s', '0.15s', '0.15s'])
  expect(withReducedMotion).toEqual(['0s', '0s', '0s'])
})

// One test for each width the specimen has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, the grid stays inside the screen and scrolls inside itself, and the state samples stay inside the screen too`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openGrid(page)

    // Act
    const layout = await page.evaluate(() => {
      const grid = document.querySelector('[role="grid"]')
      const box = grid?.getBoundingClientRect()
      const insideOf = (selector: string): boolean[] =>
        Array.from(document.querySelectorAll(selector), (element) => {
          const rect = element.getBoundingClientRect()
          return rect.left >= 0 && rect.right <= innerWidth
        })
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        gridLeft: box?.left ?? -1,
        gridRight: box?.right ?? -1,
        gridScrollsSideways:
          grid === null || grid === undefined
            ? false
            : grid.scrollWidth > grid.clientWidth,
        samplesInside: insideOf('[data-sample]'),
        toolbarInside: insideOf('input[type="search"], button'),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.gridLeft).toBeGreaterThanOrEqual(0)
    expect(layout.gridRight).toBeLessThanOrEqual(width)
    expect(layout.samplesInside.every(Boolean)).toBe(true)
    expect(layout.toolbarInside.every(Boolean)).toBe(true)
    // The columns add up to 1,206 px, wider than the grid has room for at each of the three screens
    expect(layout.gridScrollsSideways).toBe(true)
  })
}

test('the right edge of the grid fades while columns lie past it, in the stage window of 1024 px and at 390 px, a column the keyboard brings in stops clear of the fade, and the fade is gone at the end of the grid', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1024, height: 576 })
  await openGrid(page)
  const fade = page.locator('[data-edge-fade]')
  const placeOfTheFade = async (): Promise<Record<string, number> | null> =>
    page.evaluate(() => {
      const grid = document.querySelector('[role="grid"]')
      const edgeFade = document.querySelector('[data-edge-fade]')
      // Both are in the page once the specimen runs: a missing one fails the comparison below
      if (grid === null || edgeFade === null) {
        return null
      }
      const gridBox = grid.getBoundingClientRect()
      const fadeBox = edgeFade.getBoundingClientRect()
      return {
        width: Math.round(fadeBox.width),
        fromTheRightEdge: Math.round(
          gridBox.left + grid.clientLeft + grid.clientWidth - fadeBox.right,
        ),
        fromTheTop: Math.round(fadeBox.top - gridBox.top - grid.clientTop),
        shorterThanTheGrid: Math.round(grid.clientHeight - fadeBox.height),
      }
    })
  const shelfFromTheRightEdge = async (): Promise<number> =>
    page.evaluate(() => {
      const grid = document.querySelector('[role="grid"]')
      const shelf = document.querySelector(
        '[data-cell][data-row-id="PT-0001"][data-column-id="shelf"]',
      )
      // Both are in the page once the specimen runs
      if (grid === null || shelf === null) {
        return -1
      }
      const gridBox = grid.getBoundingClientRect()
      return Math.round(
        gridBox.left +
          grid.clientLeft +
          grid.clientWidth -
          shelf.getBoundingClientRect().right,
      )
    })

  // Act
  await expect(fade).toHaveCSS('opacity', '1')
  const atRest = await placeOfTheFade()
  await cellOf(page, 'PT-0001', 'item').focus()
  // Six steps to the right, from the pinned Item to Shelf, the last column before Note
  for (let press = 0; press < 6; press++) {
    await page.keyboard.press('ArrowRight')
  }
  await expect(cellOf(page, 'PT-0001', 'shelf')).toBeFocused()
  const shelfGap = await shelfFromTheRightEdge()
  const isShownBesideShelf = await fade.evaluate(
    (element) => getComputedStyle(element).opacity === '1',
  )
  await page.keyboard.press('ArrowRight')
  await expect(cellOf(page, 'PT-0001', 'note')).toBeFocused()
  await expect(fade).toHaveCSS('opacity', '0')
  await page.setViewportSize({ width: 390, height: 844 })
  await gridOf(page).evaluate((element) => {
    element.scrollLeft = 0
  })

  // Assert
  expect(atRest).toEqual({
    width: 40,
    fromTheRightEdge: 0,
    fromTheTop: 0,
    shorterThanTheGrid: 0,
  })
  expect(shelfGap).toBe(40)
  expect(isShownBesideShelf).toBe(true)
  await expect(fade).toHaveCSS('opacity', '1')
})

test('a window widened from a phone to a laptop draws the columns at their own widths and fades the right edge again, where more lies past it', async ({
  page,
}) => {
  // protects=the CLI review of #1047: the edge was read before the wider columns were drawn, and the fade stayed off
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openGrid(page)
  const fade = page.locator('[data-edge-fade]')
  await expect(fade).toHaveAttribute('data-shown', '')

  // Act
  await page.setViewportSize({ width: 1280, height: 800 })

  // Assert
  await expect(headerOf(page, 'item')).toHaveCSS('width', '168px')
  await expect(fade).toHaveAttribute('data-shown', '')
})

// The stage's phone window and a phone, where the grid narrows its columns so that each stands whole beside the pinned Item
for (const width of [342, 390]) {
  test(`at ${String(width)} px each cell the arrow keys bring in from the right is whole on screen, clear of the pinned columns and of the fade, and the last one at the end of the grid`, async ({
    page,
  }) => {
    // protects=the focused cell is whole on a phone (#783: the pinned Item and the select box took 216px of a scroller of 308 or 356px, so no column fitted between them and the 40px fade, and a cell the keys brought in lay half under Item; #684: before, half under the fade); fails_when=a cell brought in by the keyboard starts under the pinned columns or ends past the fade's left edge while the fade is drawn; no_claim=a cell wider than the whole scroller, which no column of the grid is
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 844 })
    await openGrid(page)
    await cellOf(page, 'PT-0001', 'item').focus()
    const cells: string[] = []

    // Act
    // Seven steps to the right, from Item to Note, the last column
    for (let press = 0; press < 7; press++) {
      await page.keyboard.press('ArrowRight')
      cells.push(
        await page.evaluate(() => {
          const cell = document.activeElement
          const grid = document.querySelector('[role="grid"]')
          const fade = document.querySelector('[data-edge-fade]')
          // The three are in the page once the specimen runs
          if (
            !(cell instanceof HTMLElement) ||
            grid === null ||
            fade === null
          ) {
            return 'no cell'
          }
          const box = cell.getBoundingClientRect()
          const gridLeft = grid.getBoundingClientRect().left + grid.clientLeft
          // The pinned cells of the focused cell's row stick at the scroller's left edge: the last one's right side
          const pinnedRight = Math.max(
            gridLeft,
            ...Array.from(
              cell.parentElement?.querySelectorAll('[data-cell]') ?? [],
            )
              .filter(
                (sibling) =>
                  sibling !== cell &&
                  getComputedStyle(sibling).position === 'sticky',
              )
              .map((sibling) => sibling.getBoundingClientRect().right),
          )
          const isFadeShown = getComputedStyle(fade).opacity === '1'
          // The fade's left side where it is drawn, else, at the end of the grid, the scroller's right edge
          const stop = isFadeShown
            ? fade.getBoundingClientRect().left
            : gridLeft + grid.clientWidth
          const where = (pastPinned: number, pastStop: number): string => {
            // A cell starts under the pinned cells when its left side stands before their right side
            if (pastPinned > 0.5) {
              return `${String(Math.round(pastPinned))}px under the pinned columns`
            }
            return pastStop <= 0.5
              ? 'whole'
              : `${String(Math.round(pastStop))}px under the ${isFadeShown ? 'fade' : 'edge'}`
          }
          return `${cell.dataset.columnId ?? ''}: ${where(pinnedRight - box.left, box.right - stop)}`
        }),
      )
    }

    // Assert
    expect(cells).toEqual([
      'sku: whole',
      'category: whole',
      'quantity: whole',
      'price: whole',
      'inStock: whole',
      'shelf: whole',
      'note: whole',
    ])
  })
}

// The stage's phone window and a phone, each as a touch screen: check 5 of the entry says the first column stays there
for (const { width, height } of [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
]) {
  test(`at ${String(width)} px a sideways scroll of the grid leaves its header and its first column in place, the pin pressed and pressable, and the page does not move`, async ({
    browser,
  }) => {
    // protects=#1021: on a phone Item scrolled from x 77 to x -183 with the rest and "Pin first column" stood disabled with no word, against the entry's check 5; fails_when=the first column or the header moves with a sideways scroll at 342 or 390 px, or the switch is disabled; no_claim=a column the reader widened past the room, where the pin waits and says why
    // Arrange
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
    })
    const page = await context.newPage()
    await openGrid(page)
    const grid = gridOf(page)
    const selectBefore = await boxOf(headerOf(page, 'select'))
    const itemBefore = await boxOf(headerOf(page, 'item'))
    const itemCellBefore = await boxOf(cellOf(page, 'PT-0001', 'item'))
    const skuBefore = await boxOf(headerOf(page, 'sku'))

    // Act
    await grid.evaluate((element) => {
      element.scrollLeft = 260
    })
    const scrollLeft = await grid.evaluate((element) => element.scrollLeft)
    const selectAfter = await boxOf(headerOf(page, 'select'))
    const itemAfter = await boxOf(headerOf(page, 'item'))
    const itemCellAfter = await boxOf(cellOf(page, 'PT-0001', 'item'))
    const skuAfter = await boxOf(headerOf(page, 'sku'))
    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    )

    // Assert
    expect(scrollLeft).toBe(260)
    expect(selectAfter).toEqual(selectBefore)
    expect(itemAfter).toEqual(itemBefore)
    expect(itemCellAfter.x).toBe(itemCellBefore.x)
    expect(skuAfter.x).toBe(skuBefore.x - 260)
    expect(pageOverflow).toBeLessThanOrEqual(0)
    const pin = page.getByRole('button', { name: 'Pin first column' })
    await expect(pin).toBeEnabled()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    await context.close()
  })
}

test('in the 342 px stage a column widened past the room beside the pinned first column lets the pin wait, the status panel says why while the grid stays where it was, and narrowing it back brings the pin back pressed', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({
    viewport: { width: 342, height: 576 },
    hasTouch: true,
  })
  const page = await context.newPage()
  await openGrid(page)
  const pin = page.getByRole('button', { name: 'Pin first column' })
  const gridTop = async (): Promise<number> => (await boxOf(gridOf(page))).y
  const topBefore = await gridTop()
  await headerOf(page, 'category').focus()

  // Act
  // The grid draws Category at 124 px beside the pinned Item in the stage's window: one step of 16 px is too wide
  await page.keyboard.press('Shift+ArrowRight')
  await expect(statusOf(page)).toHaveText('Category column is 140 px wide.')
  const topWhileWaiting = await gridTop()
  const reason = page.getByText(
    'Pin first column waits until Category fits beside Item.',
  )
  await expect(reason).toBeVisible()
  await expect(pin).toBeDisabled()
  await page.keyboard.press('Shift+ArrowLeft')

  // Assert
  expect(topWhileWaiting).toBe(topBefore)
  await expect(statusOf(page)).toHaveText('Category column is 124 px wide.')
  await expect(pin).toBeEnabled()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await expect(reason).toHaveCount(0)
  await expect(headerOf(page, 'item')).toHaveCSS('position', 'sticky')
  await context.close()
})

test('at 390 px the Columns list says from the start that one column always stays shown, and keeps its height when the last box turns disabled', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openGrid(page)
  await page.getByRole('button', { name: /^Columns/u }).click()
  const list = page.locator('#data-grid-columns')
  const rule = list.getByText('One column always stays shown.')
  await expect(rule).toBeVisible()
  const heightBefore = (await boxOf(list)).height
  const boxes = list.getByRole('checkbox')

  // Act
  // Every column but Item hidden: Item's box turns disabled
  for (const index of [1, 2, 3, 4, 5, 6, 7]) {
    await boxes.nth(index).uncheck()
  }

  // Assert
  await expect(boxes.nth(0)).toBeDisabled()
  await expect(rule).toBeVisible()
  expect((await boxOf(list)).height).toBe(heightBefore)
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on a cell puts the focus on it, and two quick taps on a cell open its editor', async ({
    page,
  }) => {
    // Arrange
    await openGrid(page)
    const cell = cellOf(page, 'PT-0002', 'item')

    // Act
    await cell.tap()
    const focusedAfterOneTap = await focusedCell(page)
    const editorsAfterOneTap = await page.locator('[data-editor]').count()
    await cell.tap()

    // Assert
    expect(focusedAfterOneTap).toBe('PT-0002/item')
    expect(editorsAfterOneTap).toBe(0)
    await expect(
      page.getByRole('textbox', { name: 'Item of Brass latch' }),
    ).toBeFocused()
  })

  test('a tap on a row check box selects the row, and a tap on a header sorts the column', async ({
    page,
  }) => {
    // Arrange
    await openGrid(page)

    // Act
    await page.getByRole('checkbox', { name: 'Select Brass latch' }).tap()
    await headerOf(page, 'item').tap()

    // Assert
    await expect(page.locator('[data-selection-count]')).toHaveText(
      '1 of 240 rows selected.',
    )
    await expect(headerOf(page, 'item')).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
  })

  test('a finger resizes a column by its handle, which has a hit area of 44 by 44 px or more', async ({
    page,
  }) => {
    // Arrange
    await openGrid(page)
    const handle = page.locator('[data-resize-handle="item"]')
    const area = await hitAreaOf(handle)
    const before = (await boxOf(headerOf(page, 'item'))).width
    const handleBox = await boxOf(handle)
    const x = handleBox.x + handleBox.width / 2
    const y = handleBox.y + handleBox.height / 2

    // Act
    await touchDrag(page, { x, y }, { x: x + 60, y }, 3)

    // Assert
    expect(area?.hit.width).toBeGreaterThanOrEqual(44)
    expect(area?.hit.height).toBeGreaterThanOrEqual(44)
    // At 390 px the grid draws the pinned Item at 118 px, narrowed so that each other column stands whole beside it, and
    // a drag starts from the width drawn
    expect(before).toBe(118)
    await expect(statusOf(page)).toHaveText('Item column is 178 px wide.')
    expect((await boxOf(headerOf(page, 'item'))).width).toBe(178)
    // 178 px of Item leave 90 px beside it, under the narrowest column: the pin waits and says that Item is the cause
    await expect(
      page.getByText('Pin first column waits until Item is narrower.'),
    ).toBeVisible()
  })
})

// One test for each screen the touch rule walks: a phone, a tablet and a small laptop
for (const { width, height, isPhone } of [
  { width: 390, height: 844, isPhone: true },
  { width: 768, height: 1024, isPhone: false },
  { width: 1024, height: 768, isPhone: false },
]) {
  test.describe(`at ${String(width)} px with a touch screen`, () => {
    test.use({ hasTouch: true, isMobile: isPhone, viewport: { width, height } })

    test('every target of the grid, the toolbar and the Columns list has a hit area of 44 by 44 px or more, and so has each resize handle', async ({
      page,
    }) => {
      // Arrange
      await openGrid(page)
      await page.getByRole('button', { name: /^Columns/u }).tap()
      await page.getByRole('checkbox', { name: 'Select Brass hinge' }).tap()

      // Act
      const areas = await measureHitAreas(page.locator('html'))
      const handles = []
      // Each handle in turn, in the room the pinned column leaves, where a finger can reach it
      for (const columnId of COLUMN_IDS) {
        handles.push(await handleIsAllPressable(page, columnId))
      }

      // Assert
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      expect(areas.length).toBeGreaterThan(20)
      expect(handles).toEqual(Array.from({ length: 8 }, () => true))
    })
  })
}
