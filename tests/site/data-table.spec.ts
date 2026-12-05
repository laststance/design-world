import AxeBuilder from '@axe-core/playwright'
import { chromium, expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The page of the data table specimen, which the tests open on its own. */
const TABLE_PAGE = '/specimens/data-table--sortable'

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = [
  '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
]

/**
 * Opens the table and waits until its island has run.
 *
 * @param page - The page.
 * @param size - The window, 1280 by 900 unless a test asks for another.
 */
async function openTable(
  page: Page,
  size: { width: number; height: number } = { width: 1280, height: 900 },
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(TABLE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the names of the rows on the page, top to bottom: the first word of each row header, without the word Locked.
 *
 * @param page - The specimen page.
 * @returns The names the reader sees.
 */
async function rowNames(page: Page): Promise<string[]> {
  return page
    .locator('tbody tr[data-row-id] th')
    .evaluateAll((cells) =>
      cells.map((cell) => cell.firstChild?.textContent ?? ''),
    )
}

/**
 * Finds the live region, the one place the table says what each change did.
 *
 * @param page - The specimen page.
 * @returns The region's locator.
 */
function liveRegion(page: Page): Locator {
  return page.getByRole('status')
}

/**
 * Finds a column's header cell, the element that holds `aria-sort`.
 *
 * @param page - The specimen page.
 * @param name - The column's name.
 * @returns The header cell's locator.
 */
function headerCell(page: Page, name: string): Locator {
  return page.getByRole('columnheader', { name })
}

/**
 * Names the element that has the focus the way a reader's tools do: its `aria-label`, else its label, else its words.
 *
 * @param page - The specimen page.
 * @returns The focused element's name, empty when nothing has the focus.
 */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement
    // Nothing but the page itself has the focus
    if (!(element instanceof HTMLElement) || element === document.body) {
      return ''
    }
    const label =
      element instanceof HTMLInputElement
        ? (element.labels?.[0]?.textContent ?? null)
        : null
    return (
      element.getAttribute('aria-label') ??
      label ??
      element.textContent.replace(/\s+/gu, ' ').trim()
    )
  })
}

/**
 * Presses Tab, or Shift+Tab, until the focus is on the control with a name: what a keyboard reader does to reach it.
 *
 * @param page - The specimen page.
 * @param name - The name of the control to reach.
 * @param direction - `'back'` goes against the page's order; the next stop without it.
 * @throws When forty presses do not reach the control.
 */
async function tabTo(
  page: Page,
  name: string,
  direction: 'on' | 'back' = 'on',
): Promise<void> {
  const fewestPressesPossible = 40
  // Each press goes one stop on, and the control is somewhere along the way
  for (let press = 0; press < fewestPressesPossible; press += 1) {
    await pressTab(page, direction)
    // The control is reached
    if ((await focusedName(page)) === name) {
      return
    }
  }
  throw new Error(`Forty presses of Tab did not reach ${name}.`)
}

test('a click on a column header sorts the rows ascending, then descending, then back to their first order, and aria-sort and the live region say each step', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const nameHeader = headerCell(page, 'Name')

  // Act
  await nameHeader.getByRole('button').click()
  const ascending = (await rowNames(page)).slice(0, 3)
  await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
  await expect(liveRegion(page)).toHaveText('Sorted by Name, ascending.')
  await nameHeader.getByRole('button').click()
  const descending = (await rowNames(page)).slice(0, 3)
  await expect(nameHeader).toHaveAttribute('aria-sort', 'descending')
  await expect(liveRegion(page)).toHaveText('Sorted by Name, descending.')
  await nameHeader.getByRole('button').click()

  // Assert
  expect(ascending).toEqual([
    'Annual budget',
    'Brand guidelines',
    'Campaign brief',
  ])
  expect(descending).toEqual(['Workshop plan', 'Weekly update', 'Vendor list'])
  expect((await rowNames(page)).slice(0, 3)).toEqual([
    'Sales forecast',
    'Launch checklist',
    'Pricing table',
  ])
  await expect(nameHeader).toHaveAttribute('aria-sort', 'none')
  await expect(liveRegion(page)).toHaveText(
    'Sort removed. Files are in their first order.',
  )
})

test('one header at a time is sorted: sorting a second column takes the sort off the first', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await headerCell(page, 'Name').getByRole('button').click()

  // Act
  await headerCell(page, 'Modified').getByRole('button').click()

  // Assert
  await expect(headerCell(page, 'Name')).toHaveAttribute('aria-sort', 'none')
  await expect(headerCell(page, 'Modified')).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  expect((await rowNames(page)).slice(0, 3)).toEqual([
    'Team handbook',
    'Safety checklist',
    'Brand guidelines',
  ])
})

test('sorting by Size compares the numbers, so that 640 KB comes before 2.3 MB, and the largest file leads the descending order', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const sizeButton = headerCell(page, 'Size').getByRole('button')

  // Act
  await sizeButton.click()
  const smallest = (await rowNames(page)).slice(0, 5)
  await sizeButton.click()
  const largest = (await rowNames(page)).slice(0, 3)

  // Assert
  expect(smallest).toEqual([
    'Meeting agenda',
    'Event checklist',
    'Safety checklist',
    'Launch checklist',
    'Workshop plan',
  ])
  expect(largest).toEqual(['Training deck', 'Design review', 'User interviews'])
  await expect(
    page.locator('tbody tr[data-row-id="training-deck"] td').nth(3),
  ).toHaveText('7.2 MB')
})

test('the keyboard sorts: Enter on a focused header sorts it ascending and Space turns it descending', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await tabTo(page, 'Kind')

  // Act
  await page.keyboard.press('Enter')
  const ascending = (await rowNames(page)).slice(0, 4)
  await expect(liveRegion(page)).toHaveText('Sorted by Kind, ascending.')
  await page.keyboard.press('Space')
  const descending = (await rowNames(page)).slice(0, 4)

  // Assert
  expect(ascending).toEqual([
    'Launch checklist',
    'Event checklist',
    'Safety checklist',
    'Workshop plan',
  ])
  expect(descending).toEqual([
    'Sales forecast',
    'Pricing table',
    'Monthly report',
    'Annual budget',
  ])
  await expect(headerCell(page, 'Kind')).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(liveRegion(page)).toHaveText('Sorted by Kind, descending.')
})

test('a sort runs over every file, not over the page on the screen: page 2 of the files sorted by Size starts at the eleventh smallest', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await headerCell(page, 'Size').getByRole('button').click()

  // Act
  await page.getByRole('button', { name: 'Page 2' }).click()

  // Assert
  expect((await rowNames(page)).slice(0, 3)).toEqual([
    'Quarterly plan',
    'Pricing table',
    'Expense report',
  ])
})

test('typing in the search box narrows the rows to the files whose name or kind holds the words, and says how many match', async ({
  page,
}) => {
  // Arrange
  await openTable(page)

  // Act
  await page.getByLabel('Search files').fill('plan')

  // Assert
  expect(await rowNames(page)).toEqual([
    'Hiring plan',
    'Quarterly plan',
    'Workshop plan',
  ])
  await expect(page.locator('[data-summary]')).toHaveText(
    '3 of 30 files match · Not sorted',
  )
  await expect(liveRegion(page)).toHaveText('3 files match “plan”.')
  await expect(page.locator('[data-page-range]')).toHaveText(
    'Showing 1 to 3 of 3 files',
  )
  await expect(page.getByRole('button', { name: /^Page \d$/u })).toHaveCount(1)
})

test('a status chip keeps one status, a second press on it takes the filter off, and the chips and the search box work together', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const draft = page.getByRole('button', { name: 'Draft', exact: true })

  // Act
  await draft.click()
  const drafts = await rowNames(page)
  await page.getByLabel('Search files').fill('plan')
  const draftPlans = await rowNames(page)
  await expect(liveRegion(page)).toHaveText(
    '2 files match “plan” with status Draft.',
  )
  await draft.click()

  // Assert
  expect(drafts).toHaveLength(9)
  expect(draftPlans).toEqual(['Hiring plan', 'Quarterly plan'])
  await expect(draft).toHaveAttribute('aria-pressed', 'false')
  await expect(
    page.getByRole('button', { name: 'All', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  expect(await rowNames(page)).toEqual([
    'Hiring plan',
    'Quarterly plan',
    'Workshop plan',
  ])
})

test('a search that matches nothing shows the empty state with a way to clear the filters, which gives the rows back and the focus to the search box', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await page.getByLabel('Search files').fill('zzz')

  // Act
  await expect(
    page.getByRole('heading', { name: 'No files match' }),
  ).toBeVisible()
  const rowsWhileEmpty = await rowNames(page)
  await expect(liveRegion(page)).toHaveText('No files match “zzz”.')
  await expect(page.locator('[data-table-states]')).toHaveText('Empty')
  await expect(page.locator('[data-page-range]')).toHaveText('No files to show')
  await page
    .getByRole('region', { name: 'Files table' })
    .getByRole('button', { name: 'Clear filters' })
    .click()

  // Assert
  expect(rowsWhileEmpty).toEqual([])
  expect(await rowNames(page)).toHaveLength(10)
  await expect(page.getByLabel('Search files')).toHaveValue('')
  await expect(page.getByLabel('Search files')).toBeFocused()
  await expect(liveRegion(page)).toHaveText('Showing all 30 files.')
})

test('ticking a row shows the bar of actions with the count, and the header checkbox turns indeterminate, then all selected, then empty again', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const header = page.getByRole('checkbox', {
    name: 'Select all files on this page',
  })
  const bar = page.getByRole('group', { name: 'Bulk actions' })

  // Act
  await expect(bar).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Select Annual budget' }).click()
  await expect(bar).toBeVisible()
  await expect(bar).toContainText('1 selected')
  await expect(header).toHaveAttribute('aria-checked', 'mixed')
  await expect(page.locator('[data-table-states]')).toHaveText(
    'Selected, Indeterminate',
  )
  await expect(liveRegion(page)).toHaveText(
    'Selected Annual budget. 1 file selected.',
  )
  await header.click()
  await expect(header).toBeChecked()
  await expect(bar).toContainText('9 selected')
  await expect(liveRegion(page)).toHaveText(
    'Selected 9 files on this page. 9 files selected.',
  )
  await header.click()

  // Assert
  await expect(header).not.toBeChecked()
  await expect(bar).toHaveCount(0)
  await expect(
    page.getByText('Select rows to see the bulk actions.'),
  ).toBeVisible()
  await expect(liveRegion(page)).toHaveText(
    'Deselected 9 files on this page. No files selected.',
  )
})

test('a locked row says Locked in words, its checkbox is disabled, and neither a click nor the header checkbox selects it', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const locked = page.getByRole('checkbox', { name: 'Select Brand guidelines' })

  // Act
  await locked.click({ force: true })
  await page
    .getByRole('checkbox', { name: 'Select all files on this page' })
    .click()

  // Assert
  await expect(
    page.locator('tr[data-row-id="brand-guidelines"]'),
  ).toContainText('Locked')
  await expect(locked).toHaveAttribute('aria-disabled', 'true')
  await expect(locked).not.toBeChecked()
  await expect(page.locator('tr[data-selected]')).toHaveCount(9)
})

test('the keyboard selects: Space ticks a focused row checkbox and unticks it, and Tab passes the locked one by', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await tabTo(page, 'Select Hiring plan')

  // Act
  await page.keyboard.press('Space')
  await expect(
    page.getByRole('checkbox', { name: 'Select Hiring plan' }),
  ).toBeChecked()
  await pressTab(page)
  const nextStop = await focusedName(page)
  await page.keyboard.press('Space')
  await pressTab(page, 'back')
  await page.keyboard.press('Space')

  // Assert
  expect(nextStop).toBe('Select Annual budget')
  await expect(
    page.getByRole('checkbox', { name: 'Select Hiring plan' }),
  ).not.toBeChecked()
  await expect(
    page.getByRole('checkbox', { name: 'Select Annual budget' }),
  ).toBeChecked()
})

test('the selection holds across pages and across a sort, while the header checkbox counts only the page on the screen', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const header = page.getByRole('checkbox', {
    name: 'Select all files on this page',
  })
  const bar = page.getByRole('group', { name: 'Bulk actions' })
  await header.click()

  // Act
  await page.getByRole('button', { name: 'Page 2' }).click()
  const headerOnPageTwo = await header.getAttribute('aria-checked')
  await expect(bar).toContainText('9 selected')
  await header.click()
  await expect(bar).toContainText('18 selected')
  await headerCell(page, 'Name').getByRole('button').click()

  // Assert
  expect(headerOnPageTwo).toBe('false')
  await expect(bar).toContainText('18 selected')
})

test('a filter deselects the selected rows it hides, and the live region counts them', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await page.getByRole('checkbox', { name: 'Select Annual budget' }).click()
  await page.getByRole('checkbox', { name: 'Select Sales forecast' }).click()
  await page.getByRole('checkbox', { name: 'Select Hiring plan' }).click()

  // Act
  await page.getByLabel('Search files').fill('plan')

  // Assert
  await expect(page.getByRole('group', { name: 'Bulk actions' })).toContainText(
    '1 selected',
  )
  await expect(liveRegion(page)).toHaveText(
    '3 files match “plan”. 2 files selected were hidden and deselected.',
  )
})

test('Publish marks the selected files as Published, takes the bar away and puts the focus on the table', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await page.getByRole('checkbox', { name: 'Select Hiring plan' }).click()
  const statusCell = page.locator('tr[data-row-id="hiring-plan"] td').nth(2)
  await expect(statusCell).toHaveText('Draft')

  // Act
  await page.getByRole('button', { name: 'Publish selected files' }).click()

  // Assert
  await expect(statusCell).toHaveText('Published')
  await expect(liveRegion(page)).toHaveText(
    'Marked 1 file as Published. Selection cleared.',
  )
  await expect(page.getByRole('group', { name: 'Bulk actions' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Files table' })).toBeFocused()
})

test('Clear empties the selection, takes the bar away and puts the focus on the table', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await page.getByRole('checkbox', { name: 'Select Annual budget' }).click()

  // Act
  await page.getByRole('button', { name: 'Clear selection' }).click()

  // Assert
  await expect(liveRegion(page)).toHaveText('Selection cleared.')
  await expect(page.locator('tr[data-selected]')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Files table' })).toBeFocused()
})

test('the page buttons move through the pages and mark the current one with aria-current, and Next on the last page leads nowhere and keeps the focus', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const next = page.getByRole('button', { name: 'Next', exact: true })
  const previous = page.getByRole('button', { name: 'Previous', exact: true })

  // Act
  await expect(previous).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Page 2' }).click()
  const secondPage = (await rowNames(page)).slice(0, 2)
  await expect(liveRegion(page)).toHaveText(
    'Page 2 of 3. Showing files 11 to 20 of 30.',
  )
  await next.click()
  // A press on the end button that leads nowhere does nothing, and Playwright's own click would wait for it to be enabled
  await next.click({ force: true })

  // Assert
  expect(secondPage).toEqual(['Meeting agenda', 'Interview notes'])
  await expect(page.getByRole('button', { name: 'Page 3' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.locator('[aria-current="page"]')).toHaveCount(1)
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(next).toBeFocused()
  await expect(liveRegion(page)).toHaveText(
    'Page 3 of 3. Showing files 21 to 30 of 30.',
  )
  await expect(page.locator('[data-page-range]')).toHaveText(
    'Showing 21 to 30 of 30 files',
  )
})

test('the page size changes how many rows a page holds and how many page buttons there are', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const size = page.getByLabel('Rows per page')

  // Act
  await size.selectOption('5')
  const fiveRows = await rowNames(page)
  const fiveButtons = await page
    .getByRole('button', { name: /^Page \d$/u })
    .count()
  await expect(liveRegion(page)).toHaveText(
    'Showing 5 files per page. Page 1 of 6.',
  )
  await size.selectOption('25')

  // Assert
  expect(fiveRows).toHaveLength(5)
  expect(fiveButtons).toBe(6)
  expect(await rowNames(page)).toHaveLength(25)
  await expect(page.getByRole('button', { name: /^Page \d$/u })).toHaveCount(2)
  await expect(page.locator('[data-page-range]')).toHaveText(
    'Showing 1 to 25 of 30 files',
  )
})

test('Tab goes through the controls in the order they stand, from the search box over the chips and the headers to the rows, and past the locked row', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const stops: string[] = []

  // Act
  // Twenty-four stops reach the last checkbox of the page, which is past the locked row
  for (let stop = 0; stop < 24; stop += 1) {
    await pressTab(page)
    stops.push(await focusedName(page))
  }

  // Assert
  expect(stops).toEqual([
    'Search files',
    'All',
    'Draft',
    'In review',
    'Published',
    'Clear filters',
    'Reload',
    'Next load fails',
    'Files table',
    'Select all files on this page',
    'Name',
    'Kind',
    'Status',
    'Size',
    'Modified',
    'Select Sales forecast',
    'Select Launch checklist',
    'Select Pricing table',
    'Select Onboarding guide',
    'Select Support playbook',
    'Select Monthly report',
    'Select Weekly update',
    'Select Hiring plan',
    'Select Annual budget',
  ])
})

test('a reader with the keyboard alone can sort, select, publish and page: every step is reached with Tab and done with Enter or Space', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const hiringStatus = page.locator('tr[data-row-id="hiring-plan"] td').nth(2)

  // Act
  await tabTo(page, 'Size')
  await page.keyboard.press('Enter')
  await tabTo(page, 'Select Hiring plan')
  await page.keyboard.press('Space')
  await tabTo(page, 'Publish selected files', 'back')
  await page.keyboard.press('Enter')
  await expect(hiringStatus).toHaveText('Published')
  await tabTo(page, 'Page 2')
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(liveRegion(page)).toHaveText(
    'Page 2 of 3. Showing files 11 to 20 of 30.',
  )
  await expect(headerCell(page, 'Size')).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
})

test('a reload shows the skeleton while the files load and says so, then the files come back; a load set to fail shows the error with Try again, which loads them with the focus on the table', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const table = page.getByRole('table')

  // Act
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(table).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('tr[data-skeleton]')).toHaveCount(5)
  await expect(liveRegion(page)).toHaveText('Loading files.')
  await expect(page.locator('[data-table-states]')).toHaveText('Loading')
  await expect(liveRegion(page)).toHaveText('Loaded 30 files.')
  await expect(table).toHaveAttribute('aria-busy', 'false')
  const loadedRows = await rowNames(page)
  await page.getByRole('button', { name: 'Next load fails' }).click()
  await expect(
    page.getByRole('button', { name: 'Next load fails' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(liveRegion(page)).toHaveText('The next load will fail.')
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(
    page.getByRole('heading', { name: 'Could not load the files' }),
  ).toBeVisible()
  await expect(liveRegion(page)).toHaveText(
    'Could not load the files. Use Try again to load them.',
  )
  await expect(page.locator('[data-table-states]')).toHaveText('Error')
  await page.getByRole('button', { name: 'Try again' }).click()

  // Assert
  expect(loadedRows).toHaveLength(10)
  await expect(liveRegion(page)).toHaveText('Loaded 30 files.')
  await expect(page.getByRole('region', { name: 'Files table' })).toBeFocused()
  expect(await rowNames(page)).toHaveLength(10)
})

test('the table page loads the script of its own specimen and of no other specimen', async ({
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
  await openTable(page)

  // Assert
  const otherSpecimens = scripts.filter((path) =>
    /\/(?:Columns|Overlay|Push|Inline|Confirmation)\.[\w-]+\.js$/u.test(path),
  )
  expect(otherSpecimens).toEqual([])
  expect(scripts.some((path) => /\/Sortable\.[\w-]+\.js$/u.test(path))).toBe(
    true,
  )
})

test('the key under the table names all twelve states, each as a heading', async ({
  page,
}) => {
  // Arrange
  await openTable(page)

  // Act
  const names = await page
    .locator('section[aria-labelledby="states-heading"] h3')
    .allTextContents()

  // Assert
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Sorted ascending',
    'Sorted descending',
    'Selected',
    'Indeterminate',
    'Disabled row',
    'Loading',
    'Empty',
    'Error',
  ])
})

/**
 * Reads the colours a row or a sample is drawn in: the surface of the row and the bar at its left edge.
 *
 * @param row - The row (`tr`) or the sample (`div`).
 * @param edge - The element that carries the bar: the row's first cell, or the sample itself.
 * @returns The surface, the bar's colour and the colour of the words.
 */
async function rowLook(
  row: Locator,
  edge: Locator,
): Promise<{ surface: string; bar: string; words: string }> {
  const surface = await row.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )
  const bar = await edge.evaluate(
    (element) => getComputedStyle(element).borderLeftColor,
  )
  const words = await row
    .locator('th, span.font-medium')
    .first()
    .evaluate((element) => getComputedStyle(element).color)
  return { surface, bar, words }
}

test('each pinned sample of the key looks like the real row in the same state: rest, hover, selected and locked', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openTable(page)
  const realRow = page.locator('tr[data-row-id="annual-budget"]')
  const realEdge = realRow.locator('td').first()
  const lockedRow = page.locator('tr[data-row-id="brand-guidelines"]')

  // Act
  const rest = await rowLook(realRow, realEdge)
  await realRow.hover()
  const hover = await rowLook(realRow, realEdge)
  await page.getByRole('checkbox', { name: 'Select Annual budget' }).click()
  await page.mouse.move(0, 0)
  const selected = await rowLook(realRow, realEdge)
  const locked = await rowLook(lockedRow, lockedRow.locator('td').first())

  // Assert
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)
  expect(await rowLook(sample('rest'), sample('rest'))).toEqual(rest)
  expect(await rowLook(sample('hover'), sample('hover'))).toEqual(hover)
  expect(await rowLook(sample('selected'), sample('selected'))).toEqual(
    selected,
  )
  expect(await rowLook(sample('disabled-row'), sample('disabled-row'))).toEqual(
    locked,
  )
  expect(new Set([rest.surface, hover.surface, selected.surface]).size).toBe(3)
  expect(selected.bar).toBe('rgb(255, 255, 255)')
})

test('each pinned sample of the key looks like the real column button in the same state: focus, press, sorted ascending and sorted descending', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openTable(page)
  const sizeButton = headerCell(page, 'Size').getByRole('button')
  const look = async (button: Locator): Promise<Record<string, string>> =>
    button.evaluate((element) => {
      const style = getComputedStyle(element)
      return {
        background: style.backgroundColor,
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
        outlineColor: style.outlineColor,
        outlineOffset: style.outlineOffset,
        decoration: style.textDecorationLine,
        arrow: element.querySelector('svg')?.getAttribute('data-arrow') ?? '',
      }
    })

  // Act
  await tabTo(page, 'Size')
  const focus = await look(sizeButton)
  await page.keyboard.press('Enter')
  const ascending = await look(sizeButton)
  await page.keyboard.press('Enter')
  const descending = await look(sizeButton)
  await page.keyboard.press('Enter')
  const box = await sizeButton.boundingBox()
  await page.mouse.move((box?.x ?? 0) + 8, (box?.y ?? 0) + 8)
  await page.mouse.down()
  const press = await look(sizeButton)
  await page.mouse.up()

  // Assert
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)
  const sampleFocus = await look(sample('focus'))
  const samplePress = await look(sample('press'))
  expect(sampleFocus.outlineStyle).toBe(focus.outlineStyle)
  expect(sampleFocus.outlineWidth).toBe(focus.outlineWidth)
  expect(sampleFocus.outlineColor).toBe(focus.outlineColor)
  expect(sampleFocus.outlineOffset).toBe(focus.outlineOffset)
  expect(samplePress.background).toBe(press.background)
  expect(await look(sample('sorted-ascending'))).toMatchObject({
    decoration: ascending.decoration,
    arrow: 'ascending',
  })
  expect(await look(sample('sorted-descending'))).toMatchObject({
    decoration: descending.decoration,
    arrow: 'descending',
  })
  expect(ascending.arrow).toBe('ascending')
  expect(descending.arrow).toBe('descending')
})

// Each window in turn: a phone, a tablet and a laptop
for (const size of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(size.width)} px the page does not scroll sideways and every control stands inside the window; below 768 px the table scrolls inside its own labelled region that takes focus`, async ({
    page,
  }) => {
    // Arrange
    await openTable(page, size)
    const region = page.getByRole('region', { name: 'Files table' })

    // Act
    const pageWidths = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
    const regionWidths = await region.evaluate((element) => ({
      scroll: element.scrollWidth,
      client: element.clientWidth,
    }))
    const controlsOutside = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          '#table-search, [role="group"] button, #table-page-size, nav button',
        ),
        (element) => ({
          name: element.getAttribute('aria-label') ?? element.textContent,
          right: element.getBoundingClientRect().right,
        }),
      ).filter(
        (control) => control.right > document.documentElement.clientWidth,
      ),
    )

    // Assert
    expect(pageWidths.scroll).toBeLessThanOrEqual(pageWidths.client)
    expect(controlsOutside).toEqual([])
    await expect(region).toHaveAttribute('tabindex', '0')
    // A phone's window cannot hold the table's width, so the region scrolls and the page does not
    if (size.width < 768) {
      expect(regionWidths.scroll).toBeGreaterThan(regionWidths.client)
      await region.evaluate((element) => {
        element.scrollLeft = element.scrollWidth
      })
      await expect(
        headerCell(page, 'Modified').getByRole('button'),
      ).toBeInViewport()
    } else {
      expect(regionWidths.scroll).toBeLessThanOrEqual(regionWidths.client)
    }
  })
}

test('at rest nothing on the page animates, since the samples of the key are held still and only the loading table pulses', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openTable(page)

  // Act
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.target?.checkVisibility() === true,
      )
      .map((animation) => animation.playState),
  )

  // Assert
  expect(running).toEqual([])
})

test('the table moves with a transition for a reader who allows motion, and at once for one who asked for less, and its skeleton stands still', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const row = page.locator('tr[data-row-id="annual-budget"]')
  const transitionOf = async (): Promise<string> =>
    row.evaluate((element) => getComputedStyle(element).transitionDuration)
  const skeletonAnimation = async (): Promise<string> =>
    page
      .locator('tr[data-skeleton] span')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName)

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const allowed = await transitionOf()
  await page.getByRole('button', { name: 'Reload' }).click()
  const pulseAllowed = await skeletonAnimation()
  await expect(liveRegion(page)).toHaveText('Loaded 30 files.')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reduced = await transitionOf()
  await page.getByRole('button', { name: 'Reload' }).click()
  const pulseReduced = await skeletonAnimation()

  // Assert
  expect(allowed).toBe('0.15s')
  expect(reduced).toBe('0s')
  expect(pulseAllowed).toBe('pulse')
  expect(pulseReduced).toBe('none')
})

test('the table page has no accessibility violations that axe finds, at rest, sorted, and with rows selected', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const atRest = await new AxeBuilder({ page }).analyze()
  await headerCell(page, 'Size').getByRole('button').click()
  await page.getByRole('checkbox', { name: 'Select Meeting agenda' }).click()

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(atRest.violations).toEqual([])
  expect(results.violations).toEqual([])
})

test('the table page has no accessibility violations that axe finds in the empty state and in the error state', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  await page.getByLabel('Search files').fill('zzz')
  await expect(
    page.getByRole('heading', { name: 'No files match' }),
  ).toBeVisible()
  const empty = await new AxeBuilder({ page }).analyze()
  await page.getByLabel('Search files').fill('')
  await page.getByRole('button', { name: 'Next load fails' }).click()
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(
    page.getByRole('heading', { name: 'Could not load the files' }),
  ).toBeVisible()

  // Act
  const error = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(empty.violations).toEqual([])
  expect(error.violations).toEqual([])
})

test('the table page has no accessibility violations that axe finds while the files load', async ({
  page,
}) => {
  // Arrange
  // A load is held open for a minute, so that the skeleton stays on the screen for as long as axe reads it
  await page.addInitScript(() => {
    const setTimeoutOfPage = window.setTimeout.bind(window)
    window.setTimeout = ((handler: TimerHandler, delay?: number): number =>
      setTimeoutOfPage(
        handler,
        delay === 900 ? 60_000 : delay,
      )) as typeof window.setTimeout
  })
  await openTable(page)
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(page.locator('tr[data-skeleton]')).toHaveCount(5)

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})

// Each screen that a finger is the pointer of: a phone, and two widths of a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isMobile: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isMobile: false },
  { name: 'a tablet 1024 px wide', width: 1024, height: 1366, isMobile: false },
]) {
  test(`on ${screen.name} every control of the table takes a press of a finger over 44 by 44 px, with a row selected and a sort on`, async ({
    baseURL,
  }) => {
    // Arrange
    const browser = await chromium.launch({ args: TOUCH_SCREEN })
    const context = await browser.newContext({
      baseURL: baseURL ?? '',
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isMobile,
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto(TABLE_PAGE)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    await page.getByRole('checkbox', { name: 'Select Annual budget' }).tap()
    await headerCell(page, 'Size').getByRole('button').tap()

    // Act
    const areas = await measureHitAreas(page.locator('html'))
    const checkbox = await hitAreaOf(
      page.getByRole('checkbox', { name: 'Select Campaign brief' }),
    )
    await context.close()
    await browser.close()

    // Assert
    expect(areas.length).toBeGreaterThan(30)
    expect(
      areas
        .filter((area) => !area.isEnough)
        .map(
          (area) =>
            `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
        ),
    ).toEqual([])
    expect(checkbox?.isEnough).toBe(true)
  })
}

test('on a phone a tap sorts a column, ticks a row and moves to the next page', async ({
  baseURL,
}) => {
  // Arrange
  const browser = await chromium.launch({ args: TOUCH_SCREEN })
  const context = await browser.newContext({
    baseURL: baseURL ?? '',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await page.goto(TABLE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Act
  await headerCell(page, 'Size').getByRole('button').tap()
  await page.getByRole('checkbox', { name: 'Select Meeting agenda' }).tap()
  const bar = await page
    .getByRole('group', { name: 'Bulk actions' })
    .textContent()
  await page.getByRole('button', { name: 'Page 2' }).tap()
  const status = await liveRegion(page).textContent()
  const firstOnPageTwo = (await rowNames(page))[0]
  await context.close()
  await browser.close()

  // Assert
  expect(bar).toContain('1 selected')
  expect(status).toBe('Page 2 of 3. Showing files 11 to 20 of 30.')
  expect(firstOnPageTwo).toBe('Quarterly plan')
})
