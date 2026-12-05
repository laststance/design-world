import { expect, test } from '@playwright/test'

test('an old link to a variant that moved, ?variant=live-activity--icon-ring on the Live activity page, opens the page at its first variant and not on a blank stage', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })

  // Act
  await page.goto(
    '/atlas/components/live-activity?variant=live-activity--icon-ring',
  )

  // Assert
  await expect(
    page.locator('iframe[title*="A bread delivery variant"]'),
  ).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Icon ring' })).toHaveCount(0)
})

test('the Menu bar extra page shows the five macro-player variants as tabs and opens on the one its address names', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })

  // Act
  await page.goto(
    '/atlas/components/menu-bar-extra?variant=menu-bar-extra--notch-island',
  )

  // Assert
  await expect(page.getByRole('tab', { name: 'Notch island' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  // Each of the other four layouts has its tab
  for (const name of [
    'Icon ring',
    'Leading chip',
    'Overflow fold',
    'Stop pill',
  ]) {
    await expect(page.getByRole('tab', { name })).toBeVisible()
  }
})
