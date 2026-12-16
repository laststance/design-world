import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { openSpecimen } from './specimen-feedback.ts'

/**
 * The infinite scroll counts a load once, on screen (the third look of version 1, finding `v1-mi-1103`, #1099): the end
 * of the list said "Loading 8 more items…" over two placeholder rows when five notes were left, and the status line then
 * said "5 more items loaded". The words at the list's end and the status line now take one count, and the end shows a
 * placeholder row for each note to come. The unit tests hold the counts (`specimens/infinite-scroll/`); these hold that
 * a reader sees them, in each engine.
 */

/** The specimen page of the infinite scroll. */
const LOAD_MORE = '/specimens/infinite-scroll--load-more'

/** How long a load takes in the specimen, as its list model (`specimens/infinite-scroll/list-model.ts`) sets it. */
const LOAD_MS = 700

/**
 * Opens the specimen with its clock held and loading by view switched off, so that only Load more loads and each load
 * waits for the test to turn the clock.
 *
 * @param page - The browser's page.
 */
async function openWithHeldClock(page: Page): Promise<void> {
  await page.clock.install()
  await openSpecimen(page, LOAD_MORE)
  await page
    .getByRole('checkbox', { name: 'Load when the end comes into view' })
    .uncheck()
  await holdThePageClock(page)
}

test('a load of the last five notes of a search shows five placeholder rows, and the end and the status both say five on screen while it loads, when it fails and once it is in (#1099)', async ({
  page,
}) => {
  // Arrange
  await openWithHeldClock(page)
  await page.getByRole('searchbox', { name: 'Search the notes' }).fill('1')
  await page.getByRole('checkbox', { name: 'Make the next load fail' }).check()
  const status = page.getByRole('status')
  const loading = page.locator('[data-state="loading"]')

  // Act
  await page.getByRole('button', { name: 'Load more' }).click()

  // Assert
  await expect(status).toHaveText('Loading 5 more items.')
  await expect(loading.getByText('Loading 5 more items…')).toBeVisible()
  await expect(loading.locator(':scope > div')).toHaveCount(5)
  await turnThePageClock(page, LOAD_MS)
  await expect(
    page
      .locator('[data-state="error"]')
      .getByText('The next 5 items did not load.'),
  ).toBeVisible()
  await expect(status).toHaveText('The next 5 items did not load.')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(loading.getByText('Loading 5 more items…')).toBeVisible()
  await turnThePageClock(page, LOAD_MS)
  await expect(status).toHaveText(
    '5 more items loaded. 13 of 13 items shown. That is the end of the results.',
  )
  await expect(
    page.getByText('You have reached the end: 13 items.'),
  ).toBeVisible()
})

test('a full load shows eight placeholder rows under "Loading 8 more items…" on screen, and the status says eight (#1099)', async ({
  page,
}) => {
  // Arrange
  await openWithHeldClock(page)
  const loading = page.locator('[data-state="loading"]')

  // Act
  await page.getByRole('button', { name: 'Load more' }).click()

  // Assert
  await expect(loading.getByText('Loading 8 more items…')).toBeVisible()
  await expect(loading.locator(':scope > div')).toHaveCount(8)
  await expect(page.getByRole('status')).toHaveText('Loading 8 more items.')
})
