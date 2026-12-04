import type { Page } from '@playwright/test'

/**
 * Presses the key that moves the focus to the next stop of the page, or back to the stop before it.
 *
 * Safari stops at links and buttons with Option+Tab (Tab alone goes to the form fields, unless the reader changed that
 * setting), so WebKit takes Alt+Tab where Chromium and Firefox take Tab. The walker presses the same keys
 * (`tests/walk/moves.spec.ts`). Every test of the site that goes through a page by its Tab stops calls it.
 *
 * @param page - The page that has the focus.
 * @param direction - `'back'` for the stop before; the next stop without it.
 *
 * @example
 * ```ts
 * await pressTab(page)
 * await pressTab(page, 'back')
 * ```
 */
export async function pressTab(
  page: Page,
  direction: 'on' | 'back' = 'on',
): Promise<void> {
  const tab =
    page.context().browser()?.browserType().name() === 'webkit'
      ? 'Alt+Tab'
      : 'Tab'
  await page.keyboard.press(direction === 'back' ? `Shift+${tab}` : tab)
}
