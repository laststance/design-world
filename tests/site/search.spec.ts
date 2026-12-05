import { expect, test } from '@playwright/test'

test('typing the first letters of an entry name into the search box lists that entry first', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page
    .locator('[data-blume-header]')
    .getByRole('button', { name: 'Search' })
    .click()
  const field = page.getByRole('combobox', { name: 'Search' })

  // Act
  await field.pressSequentially('drawe')

  // Assert
  await expect(page.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
})

test('typing a Japanese phrase into the search box lists the entry whose Japanese phrase it is first', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page
    .locator('[data-blume-header]')
    .getByRole('button', { name: 'Search' })
    .click()
  const field = page.getByRole('combobox', { name: 'Search' })

  // Act
  await field.fill('三本線のボタンを押すと左端から出てくるメニュー')

  // Assert
  await expect(page.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
})
