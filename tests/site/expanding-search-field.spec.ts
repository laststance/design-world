import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Holds check 3 of the search field's entry on `search-field--expanding-header-field` (#947): the matches that typing
 * lists are walked with the arrow keys while the focus stays in the field, Enter opens the current row, Escape still
 * closes the field, and a press on a row still opens it.
 */

/** The specimen page, starting as the resting pill. */
const SPECIMEN_PAGE =
  '/specimens/search-field--expanding-header-field?state=closed'

/** The windows of the check: a laptop and a phone. */
const WINDOWS = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
] as const

/**
 * Opens the specimen, grows the field by the keyboard and types a query into it.
 *
 * @param page - The page.
 * @param size - The window.
 * @param query - The words typed into the field.
 */
async function typeIntoGrownField(
  page: Page,
  size: { readonly width: number; readonly height: number },
  query: string,
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.getByRole('button', { name: 'Search', exact: true }).press('Enter')
  await expect(
    page.getByRole('searchbox', { name: 'Search the guides' }),
  ).toBeFocused()
  await page.keyboard.type(query)
  await expect(page.getByRole('list', { name: 'Results' })).toBeVisible()
}

/**
 * Reads the words of the row the arrows have made current, and whether the field still has the focus.
 *
 * @param page - The page, with the grown field.
 * @returns The current row's title, or `none`, and where the focus is.
 */
async function currentRow(page: Page): Promise<string> {
  return page.evaluate(() => {
    const row = document.querySelector('[data-current]')
    const title = row?.firstChild?.textContent ?? 'none'
    const focus = document.activeElement?.getAttribute('type') ?? 'elsewhere'
    return `${title} (focus: ${focus})`
  })
}

// The same walk in each window of the check
for (const size of WINDOWS) {
  test.describe(`the growing search field at ${String(size.width)} px`, () => {
    test('ArrowDown and ArrowUp move a current row through the matches while the focus stays in the field, and Enter opens it', async ({
      page,
    }) => {
      // Arrange
      await typeIntoGrownField(page, size, 'se')
      const walk: string[] = []

      // Act
      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp']) {
        await page.keyboard.press(key)
        walk.push(await currentRow(page))
      }
      await page.keyboard.press('Enter')

      // Assert
      expect(walk).toEqual([
        'Seed storage (focus: search)',
        'Seasonal checklist (focus: search)',
        'Seed storage (focus: search)',
        'Seasonal checklist (focus: search)',
      ])
      await expect(page.getByRole('status')).toHaveText(
        'Opened Seasonal checklist. A specimen has no pages.',
      )
      await expect(page.getByRole('searchbox')).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: 'Search', exact: true }),
      ).toBeFocused()
    })

    test('Escape with a current row still closes the field and gives the focus back to the pill', async ({
      page,
    }) => {
      // Arrange
      await typeIntoGrownField(page, size, 'se')
      await page.keyboard.press('ArrowDown')

      // Act
      await page.keyboard.press('Escape')

      // Assert
      await expect(page.getByRole('searchbox')).toHaveCount(0)
      await expect(page.getByRole('status')).toHaveText('')
      await expect(
        page.getByRole('button', { name: 'Search', exact: true }),
      ).toBeFocused()
    })

    test('a press on a row still opens it after the arrows made another row current', async ({
      page,
    }) => {
      // Arrange
      await typeIntoGrownField(page, size, 'se')
      await page.keyboard.press('ArrowDown')

      // Act
      await page.getByRole('button', { name: /^Seasonal checklist/u }).click()

      // Assert
      await expect(page.getByRole('status')).toHaveText(
        'Opened Seasonal checklist. A specimen has no pages.',
      )
      await expect(page.getByRole('searchbox')).toHaveCount(0)
    })

    test('typing again starts the walk over from no current row', async ({
      page,
    }) => {
      // Arrange
      await typeIntoGrownField(page, size, 'se')
      await page.keyboard.press('ArrowDown')

      // Act
      await page.keyboard.type('a')
      const afterTyping = await currentRow(page)
      await page.keyboard.press('ArrowDown')

      // Assert
      expect(afterTyping).toBe('none (focus: search)')
      expect(await currentRow(page)).toBe('Seasonal checklist (focus: search)')
    })
  })
}
