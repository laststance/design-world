import { expect, test } from '@playwright/test'

test('a specimen page stays out of search, and names no canonical address beside its noindex', async ({
  page,
}) => {
  // Arrange
  const specimenPath = '/specimens/drawer--overlay'

  // Act
  await page.goto(specimenPath)

  // Assert
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    'noindex',
  )
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page).toHaveTitle('Drawer, Overlay variant - Design World')
})

test("a specimen page is bare: its own document with Blume's styles and none of the site's frame", async ({
  page,
}) => {
  // Arrange
  const specimenPath = '/specimens/drawer--push'

  // Act
  await page.goto(specimenPath)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Assert
  await expect(page.locator('[data-blume-header]')).toHaveCount(0)
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(10, 10, 10)',
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'Files' }),
  ).toHaveCSS('font-size', '20px')
})

test('Overlay dims the page behind its drawer and makes it inert, and Escape closes it with focus back on the row', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--overlay?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const row = page.getByRole('button', { name: 'Budget sheet' })

  // Act
  await row.click()
  const drawer = page.getByRole('dialog', { name: 'Budget sheet' })
  await expect(drawer).toBeVisible()
  const pageBehindIsInert = await page
    .locator('main')
    .evaluate((main) => main.closest('[inert]') !== null)
  await page.keyboard.press('Escape')

  // Assert
  expect(pageBehindIsInert).toBe(true)
  await expect(drawer).toBeHidden()
  await expect(row).toBeFocused()
})

test('Overlay closes on a click outside its drawer and on its close button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--overlay')
  const drawer = page.getByRole('dialog', { name: 'Release notes' })
  await expect(drawer).toBeVisible()

  // Act
  await page.mouse.click(120, 300)
  await expect(drawer).toBeHidden()
  await page.getByRole('button', { name: 'Team handbook' }).click()
  await page
    .getByRole('dialog', { name: 'Team handbook' })
    .getByRole('button', { name: 'Close' })
    .click()

  // Assert
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Team handbook' }),
  ).toBeFocused()
})

test('Push narrows the list instead of covering it, and the list stays usable while it is open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--push?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const listWidthBefore = (await page.locator('main').boundingBox())?.width ?? 0

  // Act
  await page.getByRole('button', { name: 'Release notes' }).click()
  await expect(
    page.getByRole('dialog', { name: 'Release notes' }),
  ).toBeVisible()
  await expect
    .poll(async () => (await page.locator('main').boundingBox())?.width ?? 0)
    .toBeLessThan(listWidthBefore - 300)
  await page.getByRole('button', { name: 'Budget sheet' }).click()

  // Assert
  await expect(page.getByRole('dialog', { name: 'Budget sheet' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Budget sheet' })).toBeFocused()
})

test('Inline opens the details in place in the layout, and its close button returns focus to the row', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--inline?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const row = page.getByRole('button', { name: 'Design review' })

  // Act
  await row.click()
  const panel = page.getByRole('region', { name: 'Design review' })
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: 'Close' }).click()

  // Assert
  await expect(page.getByRole('region', { name: 'Details' })).toBeVisible()
  await expect(row).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Inline closes on Escape, returning focus to the row that opened it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/drawer--inline')
  await expect(
    page.getByRole('region', { name: 'Release notes' }),
  ).toBeVisible()
  await page
    .getByRole('region', { name: 'Release notes' })
    .getByRole('textbox', { name: 'Notes' })
    .focus()

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('region', { name: 'Details' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Release notes' }),
  ).toBeFocused()
})

test('Confirmation centres a modal dialog with a title, one sentence and two buttons, focus on the safe answer', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const deleteBudget = page.getByRole('button', { name: 'Delete Budget sheet' })

  // Act
  await deleteBudget.click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete Budget sheet?' })
  await expect(dialog).toBeVisible()
  const dialogBox = await dialog.boundingBox()

  // Assert
  await expect(
    dialog.getByText('It moves to the bin, where it stays for 30 days.'),
  ).toBeVisible()
  await expect(dialog.getByRole('button')).toHaveText(['Cancel', 'Delete'])
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  expect(Math.round((dialogBox?.x ?? 0) + (dialogBox?.width ?? 0) / 2)).toBe(
    512,
  )
})

test('Confirmation keeps Tab inside the dialog, going round its answers, and Escape closes it with focus back on its "Delete"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm?state=closed')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const deleteBudget = page.getByRole('button', { name: 'Delete Budget sheet' })
  await deleteBudget.click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete Budget sheet?' })
  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  // The dialog takes focus a frame after it opens, on the answer that deletes nothing
  await expect(cancel).toBeFocused()

  // Act
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeFocused()
  await page.keyboard.press('Tab')
  // Past the last answer focus comes round to the first one, a frame later
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(dialog).toBeHidden()
  await expect(deleteBudget).toBeFocused()
})
