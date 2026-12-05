import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/** The page of the spreadsheet specimen, which the tests open on its own. */
const SHEET_PAGE = '/specimens/spreadsheet--cells-and-formulas'

/** The twelve states the page names under the grid, in the order it lists them. */
const STATE_NAMES = [
  'Idle',
  'Hover',
  'Focus',
  'Selected cell',
  'Selected range',
  'Editing',
  'Formula',
  'Error: wrong formula',
  'Error: circular reference',
  'After paste',
  'Copied',
  'Recalculated',
]

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param size - The window's size; a laptop's by default.
 */
async function openSheet(
  page: Page,
  size: { width: number; height: number } = { width: 1280, height: 900 },
): Promise<void> {
  await page.setViewportSize(size)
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
 * Types into a cell the way a reader does: select it with a click, type, and finish with Enter.
 *
 * @param page - The page.
 * @param address - The cell's address.
 * @param text - What to type.
 */
async function typeInto(
  page: Page,
  address: string,
  text: string,
): Promise<void> {
  await cellOf(page, address).click()
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
}

/**
 * Reads what the name box shows.
 *
 * @param page - The page.
 * @returns The address of the selection.
 */
async function nameBoxOf(page: Page): Promise<string> {
  return page.getByLabel('Name box').inputValue()
}

/**
 * Reads the address of the cell that holds the focus.
 *
 * @param page - The page.
 * @returns The address, or an empty string when no cell has it.
 */
async function focusedCell(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      document.activeElement
        ?.closest('[data-cell]')
        ?.getAttribute('data-cell') ?? '',
  )
}

/**
 * Reads the addresses of the cells that are selected, row by row.
 *
 * @param page - The page.
 * @returns The addresses.
 */
async function selectedCells(page: Page): Promise<string[]> {
  return page
    .locator('[role="gridcell"][aria-selected="true"]')
    .evaluateAll((cells) =>
      cells.map((cell) => cell.getAttribute('data-cell') ?? ''),
    )
}

/**
 * Makes the data a copy or a paste carries, in the page, and fires the event on the element that has the focus, as a
 * browser does for the key of a copy or a paste.
 *
 * @param page - The page.
 * @param type - The event: `copy`, `cut` or `paste`.
 * @param text - For a paste, the text on the clipboard.
 * @returns The text the page put on the clipboard (for a copy) and whether it cancelled the event.
 */
async function fireClipboardEvent(
  page: Page,
  type: 'copy' | 'cut' | 'paste',
  text = '',
): Promise<{ text: string; wasCancelled: boolean }> {
  return page.evaluate(
    ([eventType, pasted]) => {
      const data = new DataTransfer()
      // A paste carries the text that is on the clipboard
      if (eventType === 'paste') {
        data.setData('text/plain', pasted ?? '')
      }
      const event = new ClipboardEvent(eventType ?? 'copy', {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      })
      // Firefox's constructor copies nothing of the data it is given (its event holds none), so the event answers with
      // the test's own data, as the browser's own copy and paste do with the clipboard
      Object.defineProperty(event, 'clipboardData', { value: data })
      ;(document.activeElement ?? document.body).dispatchEvent(event)
      return {
        text: data.getData('text/plain'),
        wasCancelled: event.defaultPrevented,
      }
    },
    [type, text],
  )
}

/**
 * Reads the paint of an element and of its tint layer: the computed look that the state key and the real cell must share.
 *
 * @param locator - The element.
 * @returns The surface, the tint laid over it, the text colour, the right border, the outline, the inset ring and the underline.
 */
async function paintOf(locator: Locator): Promise<string[]> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    const tint = getComputedStyle(element, '::before')
    return [
      style.backgroundColor,
      tint.backgroundColor,
      style.color,
      `${style.borderRightStyle} ${style.borderRightColor}`,
      style.outlineStyle === 'none'
        ? 'no outline'
        : `${style.outlineWidth} ${style.outlineColor}`,
      style.boxShadow,
      `${style.textDecorationLine} ${style.textDecorationStyle}`,
    ]
  })
}

test('a click selects a cell: the name box shows its address, the formula bar shows what it holds as typed, and the cell is the one that has the focus', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await cellOf(page, 'E2').click()

  // Assert
  expect(await nameBoxOf(page)).toBe('E2')
  await expect(page.getByLabel('Formula bar')).toHaveValue('=SUM(B2:D2)')
  await expect(cellOf(page, 'E2')).toBeFocused()
  await expect(cellOf(page, 'E2')).toHaveAttribute('aria-selected', 'true')
  expect(await shownAt(page, 'E2')).toBe('3,600')
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Formula')
})

test('the grid is a WAI-ARIA grid with 13 rows, 7 column headers, 12 row headers and 72 cells, and the active cell is its one Tab stop', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  const counts = await page.evaluate(() => ({
    grids: document.querySelectorAll('[role="grid"]').length,
    rows: document.querySelectorAll('[role="row"]').length,
    columnHeaders: document.querySelectorAll('[role="columnheader"]').length,
    rowHeaders: document.querySelectorAll('[role="rowheader"]').length,
    cells: document.querySelectorAll('[role="gridcell"]').length,
    tabStops: document.querySelectorAll('[role="gridcell"][tabindex="0"]')
      .length,
    multiselectable: document
      .querySelector('[role="grid"]')
      ?.getAttribute('aria-multiselectable'),
  }))

  // Assert
  expect(counts).toEqual({
    grids: 1,
    rows: 13,
    columnHeaders: 7,
    rowHeaders: 12,
    cells: 72,
    tabStops: 1,
    multiselectable: 'true',
  })
  await expect(
    page.getByRole('grid', { name: 'Quarterly budget' }),
  ).toBeVisible()
  await expect(
    page.getByRole('columnheader', { name: 'C', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('rowheader', { name: '7', exact: true }),
  ).toBeVisible()
})

test('Tab reaches the grid as one stop, and the next Tab leaves it, because the reader has not started to work in it', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await page.getByLabel('Formula bar').focus()

  // Act
  await pressTab(page)
  const first = await focusedCell(page)
  await pressTab(page)
  const second = await focusedCell(page)

  // Assert
  expect(first).toBe('A1')
  expect(second).toBe('')
})

test('the arrow keys move the focus one cell at a time and stop at the edges of the sheet', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'A1').click()

  // Act
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  const afterThreeMoves = await focusedCell(page)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')

  // Assert
  expect(afterThreeMoves).toBe('B3')
  expect(await focusedCell(page)).toBe('A1')
  expect(await nameBoxOf(page)).toBe('A1')
})

test('Home and End go to the ends of the row, Control Home and Control End to the corners, and Page Down and Page Up move five rows', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'C4').click()

  // Act
  await page.keyboard.press('Home')
  const home = await focusedCell(page)
  await page.keyboard.press('End')
  const end = await focusedCell(page)
  await page.keyboard.press('Control+End')
  const lastCell = await focusedCell(page)
  await page.keyboard.press('Control+Home')
  const firstCell = await focusedCell(page)
  await page.keyboard.press('PageDown')
  const pageDown = await focusedCell(page)
  await page.keyboard.press('PageUp')
  const pageUp = await focusedCell(page)

  // Assert
  expect([home, end, lastCell, firstCell, pageDown, pageUp]).toEqual([
    'A4',
    'F4',
    'F12',
    'A1',
    'A6',
    'A1',
  ])
})

test('Tab and Shift and Tab move between cells once the reader has started, and Enter and Shift and Enter move down and up', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()

  // Act
  // The grid's own key handler walks the cells, and it leaves a key held with Alt to the browser: Tab is pressed as it is
  // (WebKit's Option and Tab, which `pressTab` presses to reach buttons, is the browser's)
  await page.keyboard.press('Tab')
  const afterTab = await focusedCell(page)
  await page.keyboard.press('Tab')
  const afterSecondTab = await focusedCell(page)
  await page.keyboard.press('Shift+Tab')
  const afterShiftTab = await focusedCell(page)
  await page.keyboard.press('Enter')
  const afterEnter = await focusedCell(page)
  await page.keyboard.press('Shift+Enter')
  const afterShiftEnter = await focusedCell(page)

  // Assert
  expect([
    afterTab,
    afterSecondTab,
    afterShiftTab,
    afterEnter,
    afterShiftEnter,
  ]).toEqual(['C2', 'D2', 'C2', 'C3', 'C2'])
})

test('Tab at the last cell leaves the grid, so that the grid is never a trap', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'A1').click()
  await page.keyboard.press('Control+End')

  // Act
  await pressTab(page)

  // Assert
  expect(await focusedCell(page)).toBe('')
})

test('Shift with the arrow keys selects a block from the active cell, every cell of it is aria-selected, and the name box and the status say the block', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()

  // Act
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Shift+ArrowDown')

  // Assert
  expect(await nameBoxOf(page)).toBe('B2:D4')
  expect(await selectedCells(page)).toEqual([
    'B2',
    'C2',
    'D2',
    'B3',
    'C3',
    'D3',
    'B4',
    'C4',
    'D4',
  ])
  await expect(page.getByRole('status')).toHaveText(
    'Selected B2 to D4, 9 cells.',
  )
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Selected range')
  expect(await focusedCell(page)).toBe('B2')
})

test('dragging the mouse across cells selects the block between them, and a Shift click extends it', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  const start = await cellOf(page, 'B2').boundingBox()
  const end = await cellOf(page, 'C4').boundingBox()
  // A cell that has no box on the screen cannot be pressed
  if (start === null || end === null) {
    throw new Error('A cell has no box on the screen.')
  }

  // Act
  await page.mouse.move(start.x + 10, start.y + 10)
  await page.mouse.down()
  await page.mouse.move(end.x + 10, end.y + 10, { steps: 8 })
  await page.mouse.up()
  const afterDrag = await nameBoxOf(page)
  await cellOf(page, 'E5').click({ modifiers: ['Shift'] })

  // Assert
  expect(afterDrag).toBe('B2:C4')
  expect(await nameBoxOf(page)).toBe('B2:E5')
  expect(await selectedCells(page)).toHaveLength(16)
})

test('clicking a column letter selects the column, a row number the row, and the corner every cell', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await page.getByRole('columnheader', { name: 'C', exact: true }).click()
  const column = await nameBoxOf(page)
  await page.getByRole('rowheader', { name: '4', exact: true }).click()
  const row = await nameBoxOf(page)
  await page.getByRole('columnheader', { name: 'All cells' }).click()
  const all = await nameBoxOf(page)

  // Assert
  expect([column, row, all]).toEqual(['C1:C12', 'A4:F4', 'A1:F12'])
})

test('Control and A select every cell, Control and Space the column, and Shift and Space the row of the active cell', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'C4').click()

  // Act
  await page.keyboard.press('Control+Space')
  const column = await nameBoxOf(page)
  await page.keyboard.press('Shift+Space')
  const row = await nameBoxOf(page)
  await page.keyboard.press('Control+a')
  const all = await nameBoxOf(page)

  // Assert
  expect([column, row, all]).toEqual(['C1:C12', 'A1:F1', 'A1:F12'])
})

test('typing over a cell replaces its content, Enter commits it and moves down, and the status says what the cell holds', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B8').click()

  // Act
  await page.keyboard.type('45')
  await expect(page.getByLabel('Edit B8')).toHaveValue('45')
  await expect(page.getByLabel('Formula bar')).toHaveValue('45')
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Editing')
  await page.keyboard.press('Enter')

  // Assert
  expect(await shownAt(page, 'B8')).toBe('45')
  expect(await focusedCell(page)).toBe('B9')
  await expect(page.getByRole('status')).toHaveText('B8 is now 45.')
})

test('Escape drops what was typed, the cell keeps what it held, and the focus is back on the cell', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()
  await page.keyboard.type('999')

  // Act
  await page.keyboard.press('Escape')

  // Assert
  expect(await shownAt(page, 'B2')).toBe('1,200')
  await expect(page.getByRole('status')).toHaveText(
    'Editing cancelled. B2 keeps 1200.',
  )
  await expect(cellOf(page, 'B2')).toBeFocused()
  await expect(page.getByLabel('Edit B2')).toHaveCount(0)
})

test('F2 edits the cell in place with what it holds, the arrow keys then move the caret and not the cell, and Enter commits the new text', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B3').click()

  // Act
  await page.keyboard.press('F2')
  const editor = page.getByLabel('Edit B3')
  await expect(editor).toHaveValue('420')
  await expect(editor).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('9')
  await page.keyboard.press('ArrowDown')
  const stillEditing = await editor.inputValue()
  await page.keyboard.press('Enter')

  // Assert
  expect(stillEditing).toBe('4290')
  expect(await shownAt(page, 'B3')).toBe('4,290')
  expect(await focusedCell(page)).toBe('B4')
})

test('a double click edits the cell in place, and clicking another cell commits the edit', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await cellOf(page, 'C3').dblclick()
  const editor = page.getByLabel('Edit C3')
  await expect(editor).toHaveValue('388')
  await editor.fill('400')
  await cellOf(page, 'F8').click()

  // Assert
  expect(await shownAt(page, 'C3')).toBe('400')
  await expect(page.getByLabel('Edit C3')).toHaveCount(0)
  expect(await nameBoxOf(page)).toBe('F8')
})

test('after typing over a cell an arrow key commits and moves on, and Tab commits and moves right', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B8').click()

  // Act
  await page.keyboard.type('1')
  await page.keyboard.press('ArrowRight')
  const afterArrow = await focusedCell(page)
  await page.keyboard.type('2')
  await pressTab(page)
  const afterTab = await focusedCell(page)

  // Assert
  expect(afterArrow).toBe('C8')
  expect(afterTab).toBe('D8')
  expect([await shownAt(page, 'B8'), await shownAt(page, 'C8')]).toEqual([
    '1',
    '2',
  ])
})

test('a value that starts with = is a formula: it shows its result, the formula bar shows the formula as typed, and a change to a cell it refers to updates it', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await typeInto(page, 'B8', '=SUM(B2:B5)')
  const before = await shownAt(page, 'B8')
  await cellOf(page, 'B8').click()
  await expect(page.getByLabel('Formula bar')).toHaveValue('=SUM(B2:B5)')

  // Act
  await typeInto(page, 'B2', '900')

  // Assert
  expect(before).toBe('2,016')
  expect(await shownAt(page, 'B8')).toBe('1,716')
  expect(await shownAt(page, 'B6')).toBe('1,716')
  expect(await shownAt(page, 'E2')).toBe('3,300')
  expect(await shownAt(page, 'E6')).toBe('5,802')
  await expect(page.getByRole('status')).toHaveText(
    'B2 is now 900. 6 cells that depend on it were recalculated.',
  )
})

test('the cells that depend on a changed cell are marked as recalculated until the next move', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await typeInto(page, 'B2', '900')
  const marked = await page
    .locator('[data-recalculated]')
    .evaluateAll((cells) =>
      cells.map((cell) => cell.getAttribute('data-cell') ?? ''),
    )
  await page.keyboard.press('ArrowDown')

  // Assert
  expect(marked).toEqual(['E2', 'B6', 'E6', 'B7', 'E7'])
  await expect(page.locator('[data-recalculated]')).toHaveCount(0)
})

test('formulas take cells, blocks, the four operators and brackets, and SUM, AVERAGE, MIN, MAX and COUNT', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await typeInto(page, 'B8', '=(B2+B3)*2-B4/4')
  await typeInto(page, 'B9', '=AVERAGE(B2:D2)')
  await typeInto(page, 'B10', '=MIN(B3:D3)')
  await typeInto(page, 'B11', '=MAX(B3:D3)')
  await typeInto(page, 'B12', '=COUNT(A1:E2)')

  // Assert
  expect([
    await shownAt(page, 'B8'),
    await shownAt(page, 'B9'),
    await shownAt(page, 'B10'),
    await shownAt(page, 'B11'),
    await shownAt(page, 'B12'),
  ]).toEqual(['3,216', '1,200', '388', '451', '4'])
})

test('a wrong formula shows #ERROR! in its cell, and the status says in words where it went wrong', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await typeInto(page, 'B8', '=SUM(B2:')
  await cellOf(page, 'B8').click()

  // Assert
  expect(await shownAt(page, 'B8')).toBe('#ERROR!')
  await expect(cellOf(page, 'B8')).toHaveAttribute('data-error', '')
  await expect(cellOf(page, 'B8')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('[data-sheet-phase]')).toHaveText(
    'Error: wrong formula',
  )
  await expect(cellOf(page, 'B8')).toHaveAccessibleName(
    '#ERROR!, Wrong formula. The formula ends too early.',
  )
})

test('a division by zero, an unknown function, a cell off the sheet and arithmetic on text each show their own error', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await typeInto(page, 'B8', '=B2/0')
  await typeInto(page, 'B9', '=TOTAL(B2:B5)')
  await typeInto(page, 'B10', '=Z99')
  await typeInto(page, 'B11', '=A2+1')

  // Assert
  expect([
    await shownAt(page, 'B8'),
    await shownAt(page, 'B9'),
    await shownAt(page, 'B10'),
    await shownAt(page, 'B11'),
  ]).toEqual(['#DIV/0!', '#NAME?', '#REF!', '#VALUE!'])
  await expect(page.getByRole('status')).toHaveText(
    'B11 holds =A2+1 and shows #VALUE!, Wrong kind of value. "Rent" is text, not a number.',
  )
})

test('a formula that refers to itself, and two formulas that refer to each other, show #CIRCULAR! and the status names the loop', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  await typeInto(page, 'B8', '=B8+1')
  const selfMessage = await page.getByRole('status').textContent()
  await typeInto(page, 'C8', '=C9')
  await typeInto(page, 'C9', '=C8+1')
  await cellOf(page, 'C8').click()

  // Assert
  expect(selfMessage).toBe(
    'B8 holds =B8+1 and shows #CIRCULAR!, Circular reference. The formula depends on its own result. The loop is B8 to B8.',
  )
  expect([await shownAt(page, 'C8'), await shownAt(page, 'C9')]).toEqual([
    '#CIRCULAR!',
    '#CIRCULAR!',
  ])
  await expect(page.locator('[data-sheet-phase]')).toHaveText(
    'Error: circular reference',
  )
  await expect(cellOf(page, 'C8')).toHaveAccessibleName(
    '#CIRCULAR!, Circular reference. The loop is C8 to C9 to C8.',
  )
})

test('breaking a circular reference brings the values back', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await typeInto(page, 'C8', '=C9')
  await typeInto(page, 'C9', '=C8+1')

  // Act
  await typeInto(page, 'C9', '5')

  // Assert
  expect([await shownAt(page, 'C8'), await shownAt(page, 'C9')]).toEqual([
    '5',
    '5',
  ])
})

test('typing in the formula bar edits the active cell, Enter commits it and moves down with the focus on the grid, and Escape drops it', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()
  const bar = page.getByLabel('Formula bar')

  // Act
  await bar.fill('=B3+1')
  const whileTyping = await shownAt(page, 'B2')
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Editing')
  await bar.press('Enter')
  const committed = await shownAt(page, 'B2')
  await cellOf(page, 'C2').click()
  await bar.fill('zzz')
  await bar.press('Escape')

  // Assert
  expect(whileTyping).toBe('=B3+1')
  expect(committed).toBe('421')
  expect(await shownAt(page, 'C2')).toBe('1,200')
  await expect(cellOf(page, 'C2')).toBeFocused()
  await expect(bar).toHaveValue('1200')
})

test('a cell or a block typed into the name box is selected, and text that is no cell is refused in words', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  const nameBox = page.getByLabel('Name box')

  // Act
  await nameBox.fill('d5:b3')
  await nameBox.press('Enter')
  const selected = await nameBoxOf(page)
  const cells = await selectedCells(page)
  await nameBox.fill('ZZ9')
  await nameBox.press('Enter')

  // Assert
  expect(selected).toBe('B3:D5')
  expect(cells).toHaveLength(9)
  await expect(page.getByRole('status')).toHaveText(
    '"ZZ9" is not a cell of this sheet. Type a cell such as C5 or a block such as B2:D4.',
  )
  expect(await nameBoxOf(page)).toBe('B3:D5')
})

test('Delete empties every selected cell, and the cells that depend on them are recalculated', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowRight')

  // Act
  await page.keyboard.press('Delete')

  // Assert
  expect([
    await shownAt(page, 'B2'),
    await shownAt(page, 'C2'),
    await shownAt(page, 'D2'),
    await shownAt(page, 'E2'),
  ]).toEqual(['', '', '', '0'])
  await expect(page.getByRole('status')).toHaveText(
    'Cleared B2:D2. 9 cells that depend on it were recalculated.',
  )
})

test('copying a block puts what its cells show on the clipboard as tab-separated text, marks the block as copied and says its shape', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'D2').click()
  await page.keyboard.press('Shift+ArrowRight')
  await page.keyboard.press('Shift+ArrowDown')

  // Act
  const copy = await fireClipboardEvent(page, 'copy')

  // Assert
  expect(copy).toEqual({ text: '1200\t3600\n451\t1259', wasCancelled: true })
  await expect(page.getByRole('status')).toHaveText(
    'Copied D2:E3: 2 rows by 2 columns.',
  )
  await expect(page.locator('[data-copied]')).toHaveCount(4)
})

test('pasting a copied block puts its cells where the selection starts, moves each formula by as far as it moved, and names the state after paste', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'E2').click()
  await page.keyboard.press('Shift+ArrowDown')
  const copy = await fireClipboardEvent(page, 'copy')
  await cellOf(page, 'E9').click()

  // Act
  const paste = await fireClipboardEvent(page, 'paste', copy.text)
  await cellOf(page, 'E10').click()
  const formulaOfSecond = await page.getByLabel('Formula bar').inputValue()
  await cellOf(page, 'E9').click()

  // Assert
  expect(paste.wasCancelled).toBe(true)
  expect(await page.getByLabel('Formula bar').inputValue()).toBe('=SUM(B9:D9)')
  expect(formulaOfSecond).toBe('=SUM(B10:D10)')
})

test('pasting tab-separated text from elsewhere fills a block from the selected cell, and the pasted cells and the state are named', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B9').click()

  // Act
  const paste = await fireClipboardEvent(
    page,
    'paste',
    'Gym\t45\t30\r\nBooks\t12\t8\r\n',
  )

  // Assert
  expect(paste.wasCancelled).toBe(true)
  expect([
    await shownAt(page, 'B9'),
    await shownAt(page, 'C9'),
    await shownAt(page, 'D9'),
    await shownAt(page, 'B10'),
    await shownAt(page, 'C10'),
    await shownAt(page, 'D10'),
  ]).toEqual(['Gym', '45', '30', 'Books', '12', '8'])
  await expect(page.getByRole('status')).toHaveText(
    'Pasted 2 rows by 3 columns at B9:D10.',
  )
  await expect(page.locator('[data-sheet-phase]')).toHaveText('After paste')
  await expect(page.locator('[data-pasted]')).toHaveCount(6)
  expect(await nameBoxOf(page)).toBe('B9:D10')
})

test('one value pasted over a selected block fills every cell of the block, and a paste that runs past the edge is cut off and says so', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await page.getByLabel('Name box').fill('B9:C10')
  await page.getByLabel('Name box').press('Enter')

  // Act
  await fireClipboardEvent(page, 'paste', '7')
  const filled = [
    await shownAt(page, 'B9'),
    await shownAt(page, 'C9'),
    await shownAt(page, 'B10'),
    await shownAt(page, 'C10'),
  ]
  await cellOf(page, 'F12').click()
  await fireClipboardEvent(page, 'paste', 'a\tb\nc\td')

  // Assert
  expect(filled).toEqual(['7', '7', '7', '7'])
  expect(await shownAt(page, 'F12')).toBe('a')
  await expect(page.getByRole('status')).toHaveText(
    'Pasted 1 row by 1 column at F12. Cells past the edge of the sheet were left out.',
  )
})

test('a paste of nothing changes no cell and says that the clipboard holds no text', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B9').click()

  // Act
  await fireClipboardEvent(page, 'paste', '')

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Nothing was pasted. The clipboard holds no text.',
  )
  expect(await shownAt(page, 'B9')).toBe('')
})

test('Control or Command with C, X and V copy, cut and paste through the browser\u2019s own clipboard, in every browser', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('ControlOrMeta+c')
  await expect(page.getByRole('status')).toHaveText(
    'Copied B2:B3: 2 rows by 1 column.',
  )
  await cellOf(page, 'B8').click()

  // Act
  await page.keyboard.press('ControlOrMeta+v')
  await expect(page.getByRole('status')).toHaveText(
    'Pasted 2 rows by 1 column at B8:B9.',
  )
  await cellOf(page, 'D2').click()
  await page.keyboard.press('ControlOrMeta+x')
  await expect(page.getByRole('status')).toContainText('Cut D2.')
  await cellOf(page, 'D8').click()
  await page.keyboard.press('ControlOrMeta+v')

  // Assert
  expect([
    await shownAt(page, 'B8'),
    await shownAt(page, 'B9'),
    await shownAt(page, 'D2'),
    await shownAt(page, 'D8'),
  ]).toEqual(['1,200', '420', '', '1,200'])
  await expect(page.locator('[data-sheet-phase]')).toHaveText('After paste')
  await expect(cellOf(page, 'D8')).toBeFocused()
})

test('the Copy and Paste buttons do what the keys do, through the system clipboard', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'C2').click()
  await page.keyboard.press('Shift+ArrowDown')

  // Act
  await page.getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByRole('status')).toHaveText(
    'Copied C2:C3: 2 rows by 1 column.',
  )
  const onClipboard = await page.evaluate(async () =>
    navigator.clipboard.readText(),
  )
  await cellOf(page, 'D8').click()
  await page.getByRole('button', { name: 'Paste' }).click()

  // Assert
  expect(onClipboard).toBe('1200\n388')
  await expect(page.getByRole('status')).toHaveText(
    'Pasted 2 rows by 1 column at D8:D9.',
  )
  expect([await shownAt(page, 'D8'), await shownAt(page, 'D9')]).toEqual([
    '1,200',
    '388',
  ])
})

test('cutting a block copies it and empties it', async ({ page }) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()

  // Act
  const cut = await fireClipboardEvent(page, 'cut')

  // Assert
  expect(cut).toEqual({ text: '1200', wasCancelled: true })
  expect(await shownAt(page, 'B2')).toBe('')
  await expect(page.getByRole('status')).toHaveText(
    'Cut B2. 5 cells that depend on it were recalculated.',
  )
})

test('Escape takes the copied mark off and collapses a block, and with nothing to put away it is left to the page', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await fireClipboardEvent(page, 'copy')

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.locator('[data-copied]')).toHaveCount(0)
  expect(await nameBoxOf(page)).toBe('B2')
  await expect(page.locator('[data-specimen-overlay]')).not.toHaveAttribute(
    'data-open',
  )
})

test('the entry page keeps Escape for the sheet while a block is selected or a cell is edited, and the next Escape leaves the specimen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/atlas/patterns/spreadsheet')
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready')
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(view).toHaveAttribute('data-entered', '')
  const specimen = page.locator('iframe.stage-frame').contentFrame()
  await expect(specimen.locator('[data-cell="A1"]')).toBeFocused()
  await page.keyboard.press('Shift+ArrowDown')
  await expect(specimen.getByRole('status')).toHaveText(
    'Selected A1 to A2, 2 cells.',
  )

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(view).toHaveAttribute('data-entered', '')
  await page.keyboard.type('x')
  await expect(specimen.getByLabel('Edit A1')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(view).toHaveAttribute('data-entered', '')
  await expect(specimen.getByRole('status')).toHaveText(
    'Editing cancelled. A1 keeps Item.',
  )
  await page.keyboard.press('Escape')
  await expect(view).not.toHaveAttribute('data-entered')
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
  await openSheet(page)
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Overlay|Push|Inline|Confirmation|StaticSpecimen|Columns|DropAndPaste)\.[\w-]+\.js$/u.test(
      path,
    ),
  )

  // Assert
  expect(
    scripts.some((path) => /\/CellsAndFormulas\.[\w-]+\.js$/u.test(path)),
  ).toBe(true)
  expect(otherSpecimens).toEqual([])
})

test('the page names all twelve states under the grid, each as a heading', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  const names = await page
    .locator('#states-heading ~ ul h3')
    .evaluateAll((headings) => headings.map((heading) => heading.textContent))

  // Assert
  expect(names).toEqual(STATE_NAMES)
})

test(
  'each pinned sample of the key looks like a real cell in the same state: idle, hover, focus, selected cell, selected range, error, after paste, copied and recalculated',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openSheet(page)
    const sample = (name: string): Locator =>
      page.locator(`[data-sample="${name}"]`)

    // Act
    await page.mouse.move(2, 2)
    const idle = await paintOf(cellOf(page, 'A9'))
    await cellOf(page, 'A10').hover()
    const hover = await paintOf(cellOf(page, 'A10'))
    await cellOf(page, 'A11').click()
    await page.mouse.move(2, 2)
    const focus = await paintOf(cellOf(page, 'A11'))
    await page.getByLabel('Formula bar').focus()
    const selectedCell = await paintOf(cellOf(page, 'A11'))
    await typeInto(page, 'B8', '=B2/0')
    await page.mouse.move(2, 2)
    const error = await paintOf(cellOf(page, 'B8'))
    await cellOf(page, 'B9').click()
    await fireClipboardEvent(page, 'paste', 'a\tb')
    await page.mouse.move(2, 2)
    const pasted = await paintOf(cellOf(page, 'C9'))
    await cellOf(page, 'B2').click()
    await page.keyboard.press('Shift+ArrowRight')
    await page.keyboard.press('Shift+ArrowDown')
    await page.mouse.move(2, 2)
    const selectedRange = await paintOf(cellOf(page, 'C3'))
    await fireClipboardEvent(page, 'copy')
    await cellOf(page, 'A12').click()
    await page.getByLabel('Formula bar').focus()
    const copied = await paintOf(cellOf(page, 'C3'))
    await typeInto(page, 'B3', '421')
    await page.mouse.move(2, 2)
    const recalculated = await paintOf(cellOf(page, 'B6'))

    // Assert
    expect(await paintOf(sample('idle'))).toEqual(idle)
    expect(await paintOf(sample('hover'))).toEqual(hover)
    expect(await paintOf(sample('focus'))).toEqual(focus)
    expect(await paintOf(sample('selected-cell'))).toEqual(selectedCell)
    expect(await paintOf(sample('selected-range'))).toEqual(selectedRange)
    expect(await paintOf(sample('wrong-formula'))).toEqual(error)
    expect(await paintOf(sample('after-paste'))).toEqual(pasted)
    expect(await paintOf(sample('copied'))).toEqual(copied)
    expect(await paintOf(sample('recalculated'))).toEqual(recalculated)
  },
)

test('no two pinned samples of the key look alike, apart from the formula that only adds its mark and the two errors that share a look', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  const ids = [
    'idle',
    'hover',
    'focus',
    'selected-cell',
    'selected-range',
    'wrong-formula',
    'after-paste',
    'copied',
    'recalculated',
  ]

  // Act
  const paints = await Promise.all(
    ids.map(async (id) =>
      (await paintOf(page.locator(`[data-sample="${id}"]`))).join('|'),
    ),
  )

  // Assert
  expect(new Set(paints).size).toBe(ids.length)
})

test('the editing sample shows an editor with the focus outline, and a real editor has the same surface and outline', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B8').click()
  await page.keyboard.type('=B2*1.1')

  // Act
  const real = await paintOf(page.getByLabel('Edit B8'))
  const sample = await paintOf(page.locator('[data-sample="editing"]'))

  // Assert
  expect([sample[0], sample[2], sample[4]]).toEqual([real[0], real[2], real[4]])
})

test('every formula cell and the formula sample carry the fx mark, which stands in the style sheet and so is no text a reader of the cell hears twice', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  const marks = await page
    .locator('[data-formula], [data-sample="formula"]')
    .evaluateAll((cells) =>
      cells.map((cell) => getComputedStyle(cell, '::after').content),
    )
  const markedTexts = await page
    .locator('[data-formula] [data-cell-text]')
    .allTextContents()

  // Assert
  expect(marks).toHaveLength(13)
  expect(new Set(marks)).toEqual(new Set(['"fx"']))
  expect(markedTexts).not.toContain('fx')
})

// One test for each width the sheet has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, every cell is at least 96 px wide, and the grid ${width < 768 ? 'scrolls sideways inside its strip' : 'fits its strip'}`, async ({
    page,
  }) => {
    // Arrange
    await openSheet(page, { width, height })

    // Act
    const layout = await page.evaluate(() => {
      const strip = document.querySelector('[data-specimen-overlay]')
      const cells = Array.from(document.querySelectorAll('[data-cell]'))
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        stripScrolls: strip !== null && strip.scrollWidth > strip.clientWidth,
        narrowestCell: Math.min(
          ...cells.map((cell) => cell.getBoundingClientRect().width),
        ),
        shortestCell: Math.min(
          ...cells.map((cell) => cell.getBoundingClientRect().height),
        ),
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.narrowestCell).toBeGreaterThanOrEqual(96)
    expect(layout.shortestCell).toBeGreaterThanOrEqual(36)
    expect(layout.stripScrolls).toBe(width < 768)
  })
}

test('at 390 px a cell far to the right is scrolled into view by the arrow keys, clear of the row numbers', async ({
  page,
}) => {
  // Arrange
  await openSheet(page, { width: 390, height: 844 })
  await cellOf(page, 'A1').click()

  // Act
  await page.keyboard.press('End')
  const edges = await page.evaluate(() => {
    const boxOf = (selector: string): DOMRect =>
      (
        document.querySelector(selector) ?? document.body
      ).getBoundingClientRect()
    return {
      cellLeft: boxOf('[data-cell="F1"]').left,
      cellRight: boxOf('[data-cell="F1"]').right,
      numbersRight: boxOf('[role="rowheader"]').right,
    }
  })

  // Assert
  expect(edges.cellLeft).toBeGreaterThanOrEqual(edges.numbersRight - 1)
  expect(edges.cellRight).toBeLessThanOrEqual(391)
})

test('the sheet makes no motion of its own, so a reader who asked for less motion sees the same sheet', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSheet(page)

  // Act
  const durations = await page
    .locator('[data-cell]')
    .evaluateAll((cells) =>
      Array.from(
        new Set(cells.map((cell) => getComputedStyle(cell).transitionDuration)),
      ),
    )

  // Assert
  expect(durations).toEqual(['0s'])
})

test('the page has no accessibility violations that axe finds, at rest', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the page has no accessibility violations that axe finds, with a block selected, a cell being edited and an error shown', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await typeInto(page, 'B8', '=B2/0')
  await typeInto(page, 'C8', '=C8')
  await cellOf(page, 'B2').click()
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('F2')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('the page has no accessibility violations that axe finds, right after a paste', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B9').click()
  await fireClipboardEvent(page, 'paste', 'Gym\t45\nBooks\t12')

  // Act
  const results = await axeResultsOf(page)

  // Assert
  expect(results.violations).toEqual([])
})

test('after the reader has worked in the grid and left it, Tab passes through the grid as one stop again', async ({
  page,
}) => {
  // Arrange
  await openSheet(page)
  await cellOf(page, 'B2').click()
  // The grid's own key handler walks the cell on, and leaves a key held with Alt to the browser
  await page.keyboard.press('Tab')
  await expect(cellOf(page, 'C2')).toBeFocused()
  await page.getByLabel('Formula bar').focus()
  await expect(page.locator('[data-sheet-phase]')).toHaveText('Idle')

  // Act
  await pressTab(page)
  const arrived = await focusedCell(page)
  await pressTab(page)
  const afterSecondTab = await focusedCell(page)

  // Assert
  expect(arrived).toBe('C2')
  expect(afterSecondTab).toBe('')
})
