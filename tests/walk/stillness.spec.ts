import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { isAtRest, isPageStill, SCROLL_QUIET_MS } from './walk-check.ts'
import { prepareWalkPage } from './walk-page.ts'

/**
 * Waits until the stage runs its specimen.
 *
 * @param page - The page.
 */
async function stageReady(page: Page): Promise<void> {
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
    { timeout: 15_000 },
  )
}

// What the walker waits for before it judges a page is a rule of its own: these hold it to what the page does with
// motion, where a scroll and a switch of the stage take their time
test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 1280, height: 720 },
})

test('the walker calls a page still only once its smooth scroll is over, not while the page scrolls', async ({
  page,
}) => {
  // Arrange
  await prepareWalkPage(page)
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)

  // Act
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'smooth',
    })
  })
  // A browser can begin a smooth scroll a few frames after it is asked for
  await page.waitForFunction(() => window.scrollY > 0)
  const isStillWhileScrolling = await page.evaluate(
    isPageStill,
    SCROLL_QUIET_MS,
  )
  await page.waitForFunction(isPageStill, SCROLL_QUIET_MS)

  // Assert
  expect([
    isStillWhileScrolling,
    await page.evaluate(
      () =>
        Math.ceil(window.scrollY + window.innerHeight) >=
        document.documentElement.scrollHeight,
    ),
  ]).toEqual([false, true])
})

test('the walk of crossing steps calls a page at rest only once the variant pressed runs on the stage, not while the stage still shows the one it leaves', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await stageReady(page)
  await page.locator('[data-variant-tab="drawer--push"]').focus()

  // Act
  await page.keyboard.press('Enter')
  const isAtRestAtOnce = await page.evaluate(isAtRest)
  await page.waitForFunction(isAtRest)

  // Assert
  expect([
    isAtRestAtOnce,
    await page.locator('.stage-view').getAttribute('data-phase'),
    await page
      .locator('[data-variant-tab="drawer--push"]')
      .getAttribute('aria-selected'),
    (await page.locator('iframe.stage-frame').getAttribute('src'))?.split(
      '?',
    )[0],
  ]).toEqual([false, 'ready', 'true', '/specimens/drawer--push'])
})
