import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Waits until the Variants index's island shows the list the address asks for. The island hides the tiles once the
 * parser has read the whole list, and in the same moment takes away the marks the head line put on `<html>` for the
 * first paint. An `astro-island` loses `ssr` earlier, when React has only been handed the
 * work (`@astrojs/react` hydrates in `startTransition`): a read then can meet a long list not yet cut to its window,
 * no "Show more" yet, or the tiles of a list still arriving (#710, #720).
 *
 * The Variants index's specs call it after each load of the page, and {@link showEveryVariant} before it looks for
 * "Show more".
 *
 * @param page - The browser's page, on the Variants index.
 *
 * @example
 * ```ts
 * await page.reload()
 * await islandShowsItsList(page)
 * ```
 */
export async function islandShowsItsList(page: Page): Promise<void> {
  await expect(page.locator('html')).not.toHaveAttribute('data-variants-origin')
}

/**
 * Shows every tile the Variants index's filters keep: presses "Show more" under the list until the list shows whole and
 * the pill goes. A long list shows one window of tiles at first (`features/variants-index/variants-window.ts`), so a test
 * of the whole list, or of a tile far down it, asks for it first.
 *
 * The Variants index's specs and the stills' spec call it once the page has loaded: it waits for the island's list
 * itself ({@link islandShowsItsList}), since "Show more" is not there before.
 *
 * @param page - The browser's page, on the Variants index.
 *
 * @example
 * ```ts
 * await showEveryVariant(page)
 * ```
 */
export async function showEveryVariant(page: Page): Promise<void> {
  await islandShowsItsList(page)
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
