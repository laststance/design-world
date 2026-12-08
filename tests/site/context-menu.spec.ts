import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The context menu specimen works as a menu by every way a reader has (the visual scan of production, finding
 * `v1-scan-S02-8`): after Enter the focus stood on the row, ArrowDown scrolled the page, and the five entries were five Tab
 * stops of plain buttons with no menu role.
 */

/**
 * Opens the specimen's page and waits until its island has run and its rows are there.
 *
 * @param page - The browser's page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto('/specimens/context-menu--states')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(
    page.getByRole('button', { name: /Invoice-1041\.pdf/u }),
  ).toBeVisible()
}

/**
 * Reads what has the focus, as a role and its words.
 *
 * @param page - The browser's page.
 * @returns The focused element's role (or its tag) and its first words.
 */
async function focusedThing(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    return `${focused?.getAttribute('role') ?? focused?.tagName.toLowerCase() ?? 'none'}: ${(focused?.textContent ?? '').slice(0, 12)}`
  })
}

test('Enter on a file opens a menu that the arrow keys walk through, and Escape puts the focus back on the file', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const file = page.getByRole('button', { name: /Invoice-1041\.pdf/u })
  await file.focus()
  const scrollBefore = await page.evaluate(() => window.scrollY)

  // Act
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  // The menu takes the focus a moment after it shows: an arrow pressed before that goes to the row and moves nothing
  await expect(page.getByRole('menu')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const afterFirstArrow = await focusedThing(page)
  await page.keyboard.press('ArrowDown')
  const afterSecondArrow = await focusedThing(page)
  const scrollAfter = await page.evaluate(() => window.scrollY)
  await page.keyboard.press('Escape')

  // Assert
  expect(afterFirstArrow).toBe('menuitem: OpenEnter')
  expect(afterSecondArrow).toBe('menuitem: RenameF2')
  expect(scrollAfter).toBe(scrollBefore)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(file).toBeFocused()
})

test('the entries of a file menu are menu items that the Tab key does not visit one by one', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  await page.getByRole('button', { name: /Invoice-1041\.pdf/u }).focus()

  // Act
  await page.keyboard.press('Shift+F10')
  await expect(page.getByRole('menu')).toBeVisible()
  const entries = await page
    .getByRole('menu')
    .getByRole('menuitem')
    .allInnerTexts()
  const pin = await page.getByRole('menuitemcheckbox').allInnerTexts()
  const tabStops = await page
    .getByRole('menu')
    .locator('[tabindex="0"]')
    .count()

  // Assert
  expect(entries).toEqual([
    'Open\nEnter',
    'Rename\nF2',
    'Duplicate\nCtrl+D',
    'Move to',
    'Delete\nDel',
  ])
  expect(pin).toEqual(['Pin to top'])
  expect(tabStops).toBeLessThanOrEqual(1)
})

test('a right click opens the menu at the pointer and choosing Delete says what it would have done', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  const file = page.getByRole('button', { name: /Receipt-0312\.png/u })
  const box = await file.boundingBox()

  // Act
  await file.click({ button: 'right', position: { x: 40, y: 20 } })
  const menuBox = await page.getByRole('menu').boundingBox()
  await page.getByRole('menuitem', { name: /Delete/u }).click()

  // Assert
  expect(Math.abs((menuBox?.x ?? 0) - ((box?.x ?? 0) + 40))).toBeLessThan(24)
  await expect(page.getByRole('status')).toHaveText(
    'Last choice: Chose Delete on Receipt-0312.png. Nothing is changed.',
  )
  await expect(file).toBeFocused()
})

test('pinning a file from its menu keeps the menu open, ticks the entry and moves the file to the top with the word Pinned', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)
  await page
    .getByRole('button', { name: /Quote-0907\.pdf/u })
    .click({ button: 'right' })

  // Act
  await page.getByRole('menuitemcheckbox', { name: 'Pin to top' }).click()
  const isStillOpen = await page.getByRole('menu').isVisible()
  const ticked = await page
    .getByRole('menuitemcheckbox', { name: 'Pin to top' })
    .getAttribute('aria-checked')
  await page.keyboard.press('Escape')

  // Assert
  expect(isStillOpen).toBe(true)
  expect(ticked).toBe('true')
  const names = await page
    .getByRole('list', { name: 'Files in Invoices' })
    .getByRole('button')
    .allInnerTexts()
  expect(names).toEqual([
    'Quote-0907.pdf\nPinned\n61 KB',
    'Invoice-1041.pdf\n84 KB',
    'Receipt-0312.png\n212 KB',
  ])
})

test('the empty space opens its own menu, and Paste is listed as unavailable with its reason', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page)

  // Act
  await page
    .getByRole('button', { name: 'Empty space in Invoices' })
    .click({ button: 'right' })
  const entries = await page.getByRole('menuitem').allInnerTexts()
  const paste = page.getByRole('menuitem', { name: /Paste/u })

  // Assert
  expect(entries).toEqual([
    'New folder\nCtrl+N',
    'Select all\nCtrl+A',
    'Paste\nCtrl+V\nNothing copied yet',
  ])
  await expect(paste).toHaveAttribute('aria-disabled', 'true')
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on a file stands in for the right click and opens its menu, and a tap on a menu entry chooses it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    await page.getByRole('button', { name: /Invoice-1041\.pdf/u }).tap()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.getByRole('menuitem', { name: /Rename/u }).tap()

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      'Last choice: Chose Rename on Invoice-1041.pdf. Nothing is changed.',
    )
    await expect(page.getByRole('menu')).toHaveCount(0)
  })
})

test.describe('on a phone', () => {
  // A phone's own pointer is coarse, so that the menu's entries take the height of a finger
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: verifying 44 px coarse-pointer menuitem height requires (any-pointer: coarse), which desktop Firefox lacks without Firefox launch preferences
  test(
    'every entry of the menu of a file and of the empty space is 44px tall under a finger, since the menus arrive shut and the sweeps of every page never open them',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const heightsOfEntries = async (): Promise<number[]> =>
        page.getByRole('menuitem').evaluateAll((entries) =>
          // The layout height, which the popup's opening scale (95% at first) does not change
          entries.map((entry) =>
            entry instanceof HTMLElement ? entry.offsetHeight : 0,
          ),
        )

      // Act
      await page.getByRole('button', { name: /Invoice-1041\.pdf/u }).tap()
      await expect(page.getByRole('menu')).toBeVisible()
      const heightsOfFile = await heightsOfEntries()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('menu')).toHaveCount(0)
      await page.getByRole('button', { name: 'Empty space in Invoices' }).tap()
      await expect(page.getByRole('menu')).toBeVisible()
      const heightsOfSpace = await heightsOfEntries()

      // Assert
      expect(heightsOfFile.length).toBeGreaterThanOrEqual(5)
      expect(heightsOfSpace.length).toBeGreaterThanOrEqual(3)
      expect(Math.min(...heightsOfFile)).toBeGreaterThanOrEqual(44)
      expect(Math.min(...heightsOfSpace)).toBeGreaterThanOrEqual(44)
    },
  )
})
