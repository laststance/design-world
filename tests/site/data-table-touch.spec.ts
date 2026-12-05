import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import { touchScreenTest as test } from './touch-screen.ts'

// A browser is launched once for the file with a touch screen as its one pointer, as a tablet's is (`touch-screen.ts`); a
// phone is a mobile browser on top of that. A describe group cannot launch its own browser.
test.use({ hasTouch: true })

/** The page of the data table specimen, which the tests open on its own. */
const TABLE_PAGE = '/specimens/data-table--sortable'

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
 * Finds a column's header cell, the element that holds `aria-sort`.
 *
 * @param page - The specimen page.
 * @param name - The column's name.
 * @returns The header cell's locator.
 */
function headerCell(page: Page, name: string): Locator {
  return page.getByRole('columnheader', { name })
}

// Each screen that a finger is the pointer of: a phone, and two widths of a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isMobile: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isMobile: false },
  { name: 'a tablet 1024 px wide', width: 1024, height: 1366, isMobile: false },
]) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      isMobile: screen.isMobile,
      reducedMotion: 'reduce',
    })

    test(`on ${screen.name} every control of the table takes a press of a finger over 44 by 44 px, with a row selected and a sort on`, async ({
      page,
    }) => {
      // Arrange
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
  })
}

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  })

  test('a tap sorts a column, ticks a row and moves to the next page', async ({
    page,
  }) => {
    // Arrange
    await page.goto(TABLE_PAGE)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    await headerCell(page, 'Size').getByRole('button').tap()
    await page.getByRole('checkbox', { name: 'Select Meeting agenda' }).tap()
    const bar = await page
      .getByRole('group', { name: 'Bulk actions' })
      .textContent()
    await page.getByRole('button', { name: 'Page 2' }).tap()
    const status = await page.getByRole('status').textContent()
    const firstOnPageTwo = (await rowNames(page))[0]

    // Assert
    expect(bar).toContain('1 selected')
    expect(status).toBe('Page 2 of 3. Showing files 11 to 20 of 30.')
    expect(firstOnPageTwo).toBe('Quarterly plan')
  })
})
