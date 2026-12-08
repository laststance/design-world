import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Shows every tile the Variants index's filters keep: presses "Show more" under the list until the list shows whole and
 * the pill goes. A long list shows one window of tiles at first (`features/variants-index/variants-window.ts`), so a test
 * of the whole list, or of a tile far down it, asks for it first.
 *
 * The Variants index's specs and the stills' spec call it once the page's island has started.
 *
 * @param page - The browser's page, on the Variants index.
 *
 * @example
 * ```ts
 * await showEveryVariant(page)
 * ```
 */
export async function showEveryVariant(page: Page): Promise<void> {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  const more = page
    .locator('[data-variants-more]')
    .getByRole('button', { name: 'Show more' })
  const tiles = page.locator('[data-variant-tile]:visible')
  // Each press shows one window more; the pill goes once the list shows whole
  while (await more.isVisible()) {
    const before = await tiles.count()
    await more.click()
    await expect.poll(async () => tiles.count()).toBeGreaterThan(before)
  }
}
