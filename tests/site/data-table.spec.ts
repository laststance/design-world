import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the data table specimen, which the tests open on its own. */
const TABLE_PAGE = '/specimens/data-table--sortable'

/** How long a load of the table takes, and a turn of the clock past it: {@link LOAD_MS} (900 ms) of the specimen's hook. */
const LOAD_TURN_MS = 950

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
  await expect(liveRegion(page)).toHaveText('3 files match "plan".')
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
    '2 files match "plan" with status Draft.',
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
  await expect(liveRegion(page)).toHaveText('No files match "zzz".')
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
    '3 files match "plan". 2 files selected were hidden and deselected.',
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

// protects=a reader who goes to a page with fewer rows, or picks fewer rows per page, finds the pager where it stood under the pointer: the table keeps its room (#874: in WebKit, which has no scroll anchoring, the page size field went 480px up from under the finger as 25 rows became 5); fails_when=the pager's distance from the table's top changes when the table shows fewer rows; no_claim=the room once the page is loaded again
test('fewer rows on a page keep the table its room, so that the pager stays where it stood below the table', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const size = page.getByLabel('Rows per page')
  const table = page.getByRole('region', { name: 'Files table' })
  const pagerBelowTable = async (): Promise<number> =>
    ((await size.boundingBox())?.y ?? 0) - ((await table.boundingBox())?.y ?? 0)
  await size.selectOption('25')
  await expect(page.locator('[data-page-range]')).toHaveText(
    'Showing 1 to 25 of 30 files',
  )
  const atTwentyFiveRows = await pagerBelowTable()

  // Act
  await page.getByRole('button', { name: 'Page 2' }).click()
  await expect(page.locator('[data-page-range]')).toHaveText(
    'Showing 26 to 30 of 30 files',
  )
  const onTheLastPage = await pagerBelowTable()
  await size.selectOption('5')
  await expect(liveRegion(page)).toHaveText(
    'Showing 5 files per page. Page 6 of 6.',
  )
  const atFiveRows = await pagerBelowTable()

  // Assert
  expect(onTheLastPage).toBe(atTwentyFiveRows)
  expect(atFiveRows).toBe(atTwentyFiveRows)
})

/**
 * Reads where a control of the pager stands in the window, once the page has drawn two frames since the last change.
 *
 * @param control - A control of the pager.
 * @returns The control's left and top edges in the window.
 */
async function placeInWindow(
  control: Locator,
): Promise<{ left: number; top: number }> {
  return control.evaluate(
    async (element) =>
      new Promise<{ left: number; top: number }>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const box = element.getBoundingClientRect()
            resolve({ left: box.left, top: box.top })
          })
        })
      }),
  )
}

/**
 * Brings a control of the pager to the middle of the window, as a reader's scroll does before they press it, uses it,
 * waits for the rows it changes, and says whether the control moved in the window by more than 1px either way.
 *
 * @param page - The specimen page.
 * @param name - How a failure names the control.
 * @param control - The control.
 * @param use - What the reader does with it: a press, or a choice of the page size.
 * @returns The move, named, or nothing when the control stayed where it stood.
 */
async function moveOfPagerControl(
  page: Page,
  name: string,
  control: Locator,
  use: () => Promise<void>,
): Promise<string[]> {
  const range = page.locator('[data-page-range]')
  const rowsBefore = await range.innerText()
  await control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  const before = await placeInWindow(control)
  await use()
  await expect(range).not.toHaveText(rowsBefore)
  const after = await placeInWindow(control)
  const across = Math.round(after.left - before.left)
  const down = Math.round(after.top - before.top)
  return Math.abs(across) > 1 || Math.abs(down) > 1
    ? [`${name}: ${String(across)}px across, ${String(down)}px down`]
    : []
}

/**
 * Presses each page button of the pager after the first, then Previous, Next and Page 1, and names each control that
 * its press moved.
 *
 * @param page - The specimen page.
 * @param size - The rows per page shown, which the names of the moves carry.
 * @returns The moves, named.
 */
async function pageWalkMoves(page: Page, size: string): Promise<string[]> {
  const pageCount = await page
    .getByRole('button', { name: /^Page \d$/u })
    .count()
  const names = [
    ...Array.from(
      { length: pageCount - 1 },
      (_, index) => `Page ${String(index + 2)}`,
    ),
    'Previous',
    'Next',
    'Page 1',
  ]
  const moves: string[] = []
  // Each press in its turn, each one a change of the rows shown
  for (const name of names) {
    const control = page.getByRole('button', { name, exact: true })
    moves.push(
      ...(await moveOfPagerControl(
        page,
        `${size} rows, ${name}`,
        control,
        async () => control.click(),
      )),
    )
  }
  return moves
}

/**
 * Opens the table in a window of a width and names every move of a pager control that a reader uses: each page size
 * chosen from each other one, and each page button, Previous and Next pressed under each page size.
 *
 * @param page - The specimen page.
 * @param width - The window's width.
 * @returns The moves, named with the width.
 */
async function pagerMovesAt(page: Page, width: number): Promise<string[]> {
  await openTable(page, { width, height: 900 })
  const size = page.getByLabel('Rows per page')
  const moves: string[] = []
  // From the first 10 to 5, 25 and 10, each followed by a walk through the pages, then to 25, 5 and 10
  for (const [index, choice] of ['5', '25', '10', '25', '5', '10'].entries()) {
    moves.push(
      ...(await moveOfPagerControl(
        page,
        `${choice} rows chosen`,
        size,
        async () => {
          await size.selectOption(choice)
        },
      )),
    )
    // The pages are walked under each page size once
    if (index < 3) {
      moves.push(...(await pageWalkMoves(page, choice)))
    }
  }
  return moves.map((move) => `${String(width)} px, ${move}`)
}

// protects=a reader in a wide window who picks how many rows show, or goes to a page, finds the control they used where it stood from side to side as well as up and down (#930, v1-dr-14: 5 rows per page made six page buttons and the page size field went 88px to the left at 1280px, and 272px to the right at 768px as the buttons wrapped); fails_when=a choice of rows or a press of a page button, Previous or Next moves that control in the window by more than 1px; no_claim=the controls the reader did not use, which a new count of page buttons may move
// The walk at each width is a test of its own: the three in one test took 29.9 s of its 30 on an iPhone's engine on a
// loaded runner, 397 calls with none over 1.1 s, and ran out in its last press (#1052)
for (const width of [1280, 1024, 768]) {
  test(`in a wide window, choosing how many rows show and going to any page leave the pager control used where it stood, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    // A laptop's width, a small laptop's or a tablet's on its side, or a tablet's

    // Act
    const moves = await pagerMovesAt(page, width)

    // Assert
    expect(moves).toEqual([])
  })
}

// A finger in a phone's window, in every project: the press sweep read the page size field 480px up there in WebKit
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // protects=a finger that taps Rows per page, picks fewer rows per page, or goes to a page of fewer rows finds the control it used where it stood in the window, as the press sweep reads it (#903: in WebKit on Linux the page size field was named 480px up once with the window still, which the distance below the table does not see); fails_when=a tap on a pager control, or the change of rows it brings, moves that control in the window by more than 1px; no_claim=a scroll the reader makes
  test('a finger that changes how many rows show finds the pager control it used where it stood in the window', async ({
    page,
  }) => {
    // Arrange
    await page.goto(TABLE_PAGE)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )
    const size = page.getByLabel('Rows per page')
    const range = page.locator('[data-page-range]')
    // The control's top in the window, once the page has drawn two frames since the tap: a scroll that a focus sets going has happened
    const placeOf = async (control: Locator): Promise<number> =>
      control.evaluate(
        async (element) =>
          new Promise<number>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                resolve(element.getBoundingClientRect().top)
              })
            })
          }),
      )
    const centred = async (control: Locator): Promise<number> => {
      await control.evaluate((element) => {
        element.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
      return placeOf(control)
    }
    await size.selectOption('25')
    await expect(range).toHaveText('Showing 1 to 25 of 30 files')

    // Act
    const sizeBeforeTap = await centred(size)
    await size.tap()
    const sizeAfterTap = await placeOf(size)
    const sizeBeforeFive = await centred(size)
    await size.selectOption('5')
    await expect(range).toHaveText('Showing 1 to 5 of 30 files')
    const sizeAfterFive = await placeOf(size)
    await size.selectOption('25')
    await expect(range).toHaveText('Showing 1 to 25 of 30 files')
    const lastPage = page.getByRole('button', { name: 'Page 2' })
    const lastPageBefore = await centred(lastPage)
    await lastPage.tap()
    await expect(range).toHaveText('Showing 26 to 30 of 30 files')
    const lastPageAfter = await placeOf(lastPage)
    const previous = page.getByRole('button', { name: 'Previous', exact: true })
    const previousBefore = await centred(previous)
    await previous.tap()
    await expect(range).toHaveText('Showing 1 to 25 of 30 files')
    const previousAfter = await placeOf(previous)
    const next = page.getByRole('button', { name: 'Next', exact: true })
    const nextBefore = await centred(next)
    await next.tap()
    await expect(range).toHaveText('Showing 26 to 30 of 30 files')
    const nextAfter = await placeOf(next)

    // Assert
    expect(Math.abs(sizeAfterTap - sizeBeforeTap)).toBeLessThanOrEqual(1)
    expect(Math.abs(sizeAfterFive - sizeBeforeFive)).toBeLessThanOrEqual(1)
    expect(Math.abs(lastPageAfter - lastPageBefore)).toBeLessThanOrEqual(1)
    expect(Math.abs(previousAfter - previousBefore)).toBeLessThanOrEqual(1)
    expect(Math.abs(nextAfter - nextBefore)).toBeLessThanOrEqual(1)
  })
})

test('Tab goes through the controls in the order they stand, from the search box over the chips and the headers to the rows, and past the locked row', async ({
  page,
}) => {
  // Arrange
  await openTable(page)
  const stops: string[] = []

  // Act
  // Twenty-four stops reach the last checkbox of the page, which is past the locked row. The first press is the one
  // that reaches the first control: Firefox stops at the scrolling area of the page before it
  await pressTabToControl(page)
  stops.push(await focusedName(page))
  // Each press after the first goes one stop on
  for (let stop = 1; stop < 24; stop += 1) {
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
  // A load is a timer of the page (900 ms): held, the clock stands in the loading state while it is read, however slow
  // the machine between the four reads (#1113)
  await page.clock.install()
  await openTable(page)
  await holdThePageClock(page)
  const table = page.getByRole('table')

  // Act
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(table).toHaveAttribute('aria-busy', 'true')
  // As many rows as the page the load brings back, so that the pager stands where it will stand (#850)
  await expect(page.locator('tr[data-skeleton]')).toHaveCount(10)
  await expect(liveRegion(page)).toHaveText('Loading files.')
  await expect(page.locator('[data-table-states]')).toHaveText('Loading')
  await turnThePageClock(page, LOAD_TURN_MS)
  await expect(liveRegion(page)).toHaveText('Loaded 30 files.')
  await expect(table).toHaveAttribute('aria-busy', 'false')
  const loadedRows = await rowNames(page)
  await page.getByRole('button', { name: 'Next load fails' }).click()
  await expect(
    page.getByRole('button', { name: 'Next load fails' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(liveRegion(page)).toHaveText('The next load will fail.')
  await page.getByRole('button', { name: 'Reload' }).click()
  await turnThePageClock(page, LOAD_TURN_MS)
  await expect(
    page.getByRole('heading', { name: 'Could not load the files' }),
  ).toBeVisible()
  await expect(liveRegion(page)).toHaveText(
    'Could not load the files. Use Try again to load them.',
  )
  await expect(page.locator('[data-table-states]')).toHaveText('Error')
  await page.getByRole('button', { name: 'Try again' }).click()
  await turnThePageClock(page, LOAD_TURN_MS)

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

test(
  'the pinned sample of hover looks like the real row under the mouse pointer',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openTable(page)
    const realRow = page.locator('tr[data-row-id="annual-budget"]')
    const realEdge = realRow.locator('td').first()

    // Act
    await page.mouse.move(0, 0)
    await realRow.hover()
    const hover = await rowLook(realRow, realEdge)

    // Assert
    const sample = page.locator('[data-sample="hover"]')
    expect(await rowLook(sample, sample)).toEqual(hover)
  },
)

test('each pinned sample of the key looks like the real row in the same state: rest, selected and locked, and the rest, hover and selected rows look different', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openTable(page)
  const realRow = page.locator('tr[data-row-id="annual-budget"]')
  const realEdge = realRow.locator('td').first()
  const lockedRow = page.locator('tr[data-row-id="brand-guidelines"]')

  // Act
  await page.mouse.move(0, 0)
  const rest = await rowLook(realRow, realEdge)
  await page.getByRole('checkbox', { name: 'Select Annual budget' }).click()
  await page.mouse.move(0, 0)
  const selected = await rowLook(realRow, realEdge)
  const locked = await rowLook(lockedRow, lockedRow.locator('td').first())

  // Assert
  const sample = (id: string): Locator => page.locator(`[data-sample="${id}"]`)
  expect(await rowLook(sample('rest'), sample('rest'))).toEqual(rest)
  expect(await rowLook(sample('selected'), sample('selected'))).toEqual(
    selected,
  )
  expect(await rowLook(sample('disabled-row'), sample('disabled-row'))).toEqual(
    locked,
  )
  const hoverSample = await rowLook(sample('hover'), sample('hover'))
  expect(
    new Set([rest.surface, hoverSample.surface, selected.surface]).size,
  ).toBe(3)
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

// Each window of a width on either side of the one where the table (40 rem) stops fitting its region: 673 px is the last
// window that scrolls it sideways, 674 px the first that does not
for (const { width, scrollsSideways, roomUnderLastRow } of [
  { width: 390, scrollsSideways: true, roomUnderLastRow: 16 },
  { width: 600, scrollsSideways: true, roomUnderLastRow: 16 },
  { width: 673, scrollsSideways: true, roomUnderLastRow: 16 },
  { width: 674, scrollsSideways: false, roomUnderLastRow: 0 },
  { width: 700, scrollsSideways: false, roomUnderLastRow: 0 },
  { width: 768, scrollsSideways: false, roomUnderLastRow: 0 },
  { width: 1280, scrollsSideways: false, roomUnderLastRow: 0 },
]) {
  test(`at ${String(width)} px the region ${scrollsSideways ? 'scrolls sideways and keeps 16 px under the last row for its scroll bar' : 'holds the table whole and keeps no room under the last row, where no scroll bar can stand'}`, async ({
    page,
  }) => {
    // Arrange
    await openTable(page, { width, height: 900 })
    const region = page.getByRole('region', { name: 'Files table' })
    await expect(page.locator('tbody tr[data-row-id]').first()).toBeVisible()

    // Act
    const measures = await region.evaluate((element) => {
      const rows = element.querySelectorAll('tbody tr')
      const lastRow = rows[rows.length - 1]
      const style = getComputedStyle(element)
      return {
        scrollsSideways: element.scrollWidth > element.clientWidth,
        // From the last row to the region's inner edge: the room is what the border does not take
        roomUnderLastRow:
          element.getBoundingClientRect().bottom -
          (lastRow?.getBoundingClientRect().bottom ?? 0) -
          Number.parseFloat(style.borderBottomWidth),
      }
    })

    // Assert
    expect(measures).toEqual({ scrollsSideways, roomUnderLastRow })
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
