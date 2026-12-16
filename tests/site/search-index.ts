import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Waits until the search dialog that was just opened has built its index (the client's mark `blume-search-index-ready`,
 * set before the first answer), with the test's own limit as the only bound.
 *
 * The build is the page's work before any question is answered, and its cost is the machine's: sixteen Firefox workers
 * that built it at once took 3.3 to 4.8 s each on the release Mac, against 0.8 to 1.0 s alone (#1110), which a read's 5 s
 * then had to hold as well. Waited for here, the reads after a question time the answer and nothing before it. A test of
 * the loading state reads the dialog before the build ends and never calls it, and a test that installs the page's clock
 * cannot (Playwright's clock gives `performance.getEntriesByName` an empty list): it waits for the dialog's request of
 * the meaning file, which follows the build. Called by the specs that ask the dialog a question (`search-dialog`,
 * `search`, `feedback`, `numerals`) once it is open and before the first question.
 *
 * @param page - The page whose search dialog was opened.
 *
 * @example
 * ```ts
 * await page.keyboard.press('Control+k')
 * await searchIsBuilt(page)
 * await dialog.getByRole('combobox').fill('drawer')
 * ```
 */
export async function searchIsBuilt(page: Page): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate(
          () => performance.getEntriesByName('blume-search-index-ready').length,
        ),
      { timeout: 0, intervals: [50] },
    )
    .toBeGreaterThan(0)
}
