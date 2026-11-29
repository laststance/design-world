import { expect, test } from '@playwright/test'

test('the top bar links only the live sections: Atlas, marked as the section of an entry page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/atlas/components/drawer')
  const sectionLinks = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link')

  // Assert
  await expect(sectionLinks).toHaveText(['Atlas'])
  await expect(sectionLinks).toHaveAttribute('href', '/atlas')
  await expect(sectionLinks).toHaveAttribute('aria-current', 'true')
})

test('the top bar has the site name, the search field and a GitHub link, and no theme toggle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })

  // Act
  await page.goto('/')
  const header = page.locator('[data-blume-header]')

  // Assert
  await expect(
    header.getByRole('link', { name: 'Design World' }),
  ).toHaveAttribute('href', '/')
  await expect(header.getByRole('button', { name: 'Search' })).toBeVisible()
  await expect(header.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world',
  )
  await expect(page.getByRole('button', { name: /theme/iu })).toHaveCount(0)
})

test("the search field opens Blume's search", async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  // Act
  await page
    .locator('[data-blume-header]')
    .getByRole('button', { name: 'Search' })
    .click()

  // Assert
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeVisible()
})

test('at 720 px the section links are behind "Menu", and a link inside it works', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  const headerSectionLinks = page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
  await expect(headerSectionLinks).toBeHidden()

  // Act
  await page.getByRole('button', { name: 'Menu' }).click()
  const menuAtlasLink = page
    .locator('#blume-nav-drawer')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Atlas' })
  await expect(menuAtlasLink).toBeVisible()
  await menuAtlasLink.click()

  // Assert
  await expect(page).toHaveURL('/atlas')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Atlas' }),
  ).toBeVisible()
})

test('the Menu button reports whether the menu is open, and Escape closes it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  const menuButton = page.getByRole('button', { name: 'Menu' })

  // Act
  await menuButton.click()
  const expandedWhenOpen = await menuButton.getAttribute('aria-expanded')
  await page.keyboard.press('Escape')

  // Assert
  expect(expandedWhenOpen).toBe('true')
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  await expect(menuButton).toBeFocused()
})
