import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/** The decision pages whose reading part stands beside the column "On this page" from 64rem. */
const DECISION_ADDRESSES = [
  '/decisions/contents-beside-or-sections-folded',
  '/decisions/drawer-over-or-beside',
  '/decisions/skeleton-or-spinner',
] as const

/** Windows at which the column stands beside the article: 64rem and wider, short and tall. */
const WINDOWS = [
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1280, height: 900 },
] as const

/**
 * Says where the column "On this page" stands against the top bar: whole under it, gone (hidden, or wholly out of the
 * window), or with a part behind it, which a reader sees through the bar's glass.
 *
 * @param page - The decision page.
 * @returns "whole under the top bar", "gone", or where the column and the bar stand.
 */
async function columnAgainstTheTopBar(page: Page): Promise<string> {
  return page.evaluate(() => {
    const column = document.querySelector('.decision-contents')
    const barBottom =
      document.querySelector('.site-header')?.getBoundingClientRect().bottom ??
      0
    const box = column?.getBoundingClientRect()
    // A column that is not drawn, hidden, or wholly above the window shows nothing of itself
    if (
      column === null ||
      box === undefined ||
      box.height === 0 ||
      getComputedStyle(column).visibility === 'hidden' ||
      box.bottom <= 0
    ) {
      return 'gone'
    }
    // A column that starts at the bar's foot or below it stands whole under the bar
    if (box.top >= barBottom - 0.5) {
      return 'whole under the top bar'
    }
    return `part behind the top bar: the column at ${String(Math.round(box.top))}..${String(Math.round(box.bottom))}px, the bar to ${String(Math.round(barBottom))}px`
  })
}

/**
 * Says whether the page stands at its last scroll position.
 *
 * @param page - The decision page.
 * @returns Whether the window's foot is at the page's end.
 */
async function isAtThePageEnd(page: Page): Promise<boolean> {
  return page.evaluate(
    () => innerHeight + scrollY >= document.documentElement.scrollHeight - 1,
  )
}

// Each decision page and each window is a test of its own
for (const address of DECISION_ADDRESSES) {
  // Each window at which the column stands beside the article
  for (const { width, height } of WINDOWS) {
    // protects=the column that says where the reader is never hangs part behind the top bar at the page's end (#981,
    // the reviews' v1-mi-403: at 1280px its top stood at -93px under a bar of 0..64px in the three engines, its title and
    // first links under the glass while the reader was at Read and Used for); fails_when=the column's sticky box rides
    // up with the end of the reading part and stops part behind the bar; no_claim=the phone's row, which
    // scrollspy-row-at-the-end.spec.ts reads
    test(`at the page’s end the column “On this page” stands whole under the top bar or is gone whole, never part behind it: ${address} at ${String(width)}x${String(height)} (#981)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await page.goto(address)
      await waitForArrivalToEnd(page)

      // Act
      await page.keyboard.press('End')
      await expect.poll(async () => isAtThePageEnd(page)).toBe(true)
      // The column settles once the scroll has ended: poll until it stands whole or is gone, and keep what it shows then
      await expect
        .poll(async () => columnAgainstTheTopBar(page))
        .toMatch(/^(whole under the top bar|gone)$/u)
      const atTheEnd = await columnAgainstTheTopBar(page)

      // Assert
      expect(atTheEnd).toBe('gone')
    })
  }
}

// Each setting of motion is a test of its own
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  // protects=the column stays in view while the reader reads the article, and comes back whole when the reader goes up
  // from the page's end (#981); fails_when=the column is hidden while it stands in its place, or stays hidden once the
  // reader has gone back into the article; no_claim=which link the column marks, which decision-page.spec.ts reads
  test(`the column “On this page” stands whole under the top bar while the reader is in the article, and again after the page’s end: motion ${reducedMotion} (#981)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/decisions/skeleton-or-spinner')
    await waitForArrivalToEnd(page)
    const readingTop = await page.evaluate(
      () =>
        (document.querySelector('.decision-reading')?.getBoundingClientRect()
          .top ?? 0) + scrollY,
    )

    // Act
    await page.evaluate((top) => {
      scrollTo({ top: top + 400, behavior: 'instant' })
    }, readingTop)
    await expect
      .poll(async () => columnAgainstTheTopBar(page))
      .toBe('whole under the top bar')
    const inTheArticle = await columnAgainstTheTopBar(page)
    await page.keyboard.press('End')
    await expect.poll(async () => columnAgainstTheTopBar(page)).toBe('gone')
    await page.evaluate((top) => {
      scrollTo({ top: top + 400, behavior: 'instant' })
    }, readingTop)
    await expect
      .poll(async () => columnAgainstTheTopBar(page))
      .toBe('whole under the top bar')
    const backInTheArticle = await columnAgainstTheTopBar(page)

    // Assert
    expect([inTheArticle, backInTheArticle]).toEqual([
      'whole under the top bar',
      'whole under the top bar',
    ])
  })
}
