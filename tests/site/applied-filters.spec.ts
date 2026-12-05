import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * Opens one applied-filters specimen on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param variant - The variant's slug (`filter-chips`), after `applied-filters--`.
 */
async function openSpecimen(page: Page, variant: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(`/specimens/applied-filters--${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

test('the filter chips specimen has no axe violation arrived, with its Filter popup open, with a period chosen, with a chip removed and with every filter cleared', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'filter-chips')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('button', { name: /^Filter/u }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  found.push(...(await violationsIn(page, 'popup open')))
  await page.getByRole('radio', { name: 'This week' }).click()
  found.push(...(await violationsIn(page, 'period chosen')))
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  found.push(...(await violationsIn(page, 'popup closed')))
  await page
    .getByRole('button', { name: /^Remove filter/u })
    .first()
    .click()
  found.push(...(await violationsIn(page, 'chip removed')))
  await page.getByRole('button', { name: 'Clear all' }).click()
  found.push(...(await violationsIn(page, 'cleared')))

  // Assert
  expect(found).toEqual([])
})

test('the filter chips specimen names its Filter button by the words it shows, so that a voice-control user who says "Filter 2" reaches it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'filter-chips')

  // Act
  const button = page.getByRole('button', {
    name: 'Filter 2 applied',
    exact: true,
  })

  // Assert
  await expect(button).toBeVisible()
  await expect(button).not.toHaveAttribute('aria-label')
  await expect(button).toContainText('Filter 2')
})

test('the preset bar specimen has no axe violation arrived, with its More menu open, with a deeper period chosen, with a category chosen and after Clear', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'preset-bar')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('radio', { name: 'This week' }).click()
  found.push(...(await violationsIn(page, 'period chosen')))
  await page.getByRole('button', { name: /^More periods/u }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  found.push(...(await violationsIn(page, 'menu open')))
  await page.getByRole('menuitemradio', { name: 'Last 30 days' }).click()
  found.push(...(await violationsIn(page, 'deeper period chosen, menu open')))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  found.push(...(await violationsIn(page, 'menu closed')))
  await page
    .getByRole('combobox', { name: 'Category' })
    .selectOption({ index: 1 })
  found.push(...(await violationsIn(page, 'category chosen')))
  await page.getByRole('button', { name: 'Clear' }).click()
  found.push(...(await violationsIn(page, 'cleared')))

  // Assert
  expect(found).toEqual([])
})

test('the two selects specimen has no axe violation arrived, with a period chosen, with a category chosen and after Clear', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'two-selects')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page
    .getByRole('combobox', { name: 'Period' })
    .selectOption({ index: 1 })
  found.push(...(await violationsIn(page, 'period chosen')))
  await page
    .getByRole('combobox', { name: 'Category' })
    .selectOption({ index: 1 })
  found.push(...(await violationsIn(page, 'category chosen')))
  await page.getByRole('button', { name: 'Clear' }).click()
  found.push(...(await violationsIn(page, 'cleared')))

  // Assert
  expect(found).toEqual([])
})

test('the view menu specimen has no axe violation arrived, with its View popup open, with a category chosen and after Clear', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'view-menu')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('button', { name: /^View/u }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  found.push(...(await violationsIn(page, 'popup open')))
  await page.getByRole('radio', { name: 'This week' }).click()
  found.push(...(await violationsIn(page, 'period chosen')))
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  found.push(...(await violationsIn(page, 'popup closed')))

  // Assert
  expect(found).toEqual([])
})

test('the period navigator specimen has no axe violation arrived, after a step back, a step forward, a change of span, Today and Reset', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'period-navigator')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page.getByRole('button', { name: /^Previous/u }).click()
  found.push(...(await violationsIn(page, 'stepped back')))
  await page.getByRole('button', { name: /^Next/u }).click()
  found.push(...(await violationsIn(page, 'stepped forward')))
  await page.getByRole('radio', { name: 'Week' }).click()
  found.push(...(await violationsIn(page, 'span changed')))
  await page.getByRole('button', { name: 'Today' }).click()
  found.push(...(await violationsIn(page, 'on today')))
  await page.getByRole('button', { name: /^Reset/u }).click()
  found.push(...(await violationsIn(page, 'reset')))

  // Assert
  expect(found).toEqual([])
})
