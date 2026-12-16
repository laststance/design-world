import { expect, test } from '@playwright/test'

import { searchIsBuilt } from './search-index.ts'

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
  await searchIsBuilt(page)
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
  await searchIsBuilt(page)
  const field = page.getByRole('combobox', { name: 'Search' })

  // Act
  await field.fill('三本線のボタンを押すと左端から出てくるメニュー')

  // Assert
  await expect(page.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
})

// Each is a katakana name that a reviewer typed alone and that did not reach its entry before the entries held their
// Japanese names (`namesJa`): the entry stands first, as it does for the English word
for (const [name, title] of [
  ['ボタン', 'Button'],
  ['ドロワー', 'Drawer'],
  ['トースト', 'Toast'],
  ['スイッチ', 'Switch'],
  ['タブ', 'Tabs'],
  ['パンくずリスト', 'Breadcrumbs'],
] as const) {
  test(`typing the katakana name ${name} into the search box lists ${title} first`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    await searchIsBuilt(page)
    const field = page.getByRole('combobox', { name: 'Search' })

    // Act
    await field.fill(name)

    // Assert
    await expect(page.getByRole('option').first()).toHaveText(
      new RegExp(`^\\s*${title}\\s`, 'u'),
    )
  })
}
