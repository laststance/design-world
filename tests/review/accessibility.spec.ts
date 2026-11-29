import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('the home page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/')

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})

test('the Components index has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components')

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})

test('the Drawer page with the menu open has no accessibility violations that axe finds', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 720, height: 900 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()

  // Act
  const results = await new AxeBuilder({ page }).analyze()

  // Assert
  expect(results.violations).toEqual([])
})
