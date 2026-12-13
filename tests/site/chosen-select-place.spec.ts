import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * A choice in the advanced search's form writes a chip into the applied filters above the form, and the chips wrap onto
 * one more row where the new one does not fit the last: at 390 px the list grows by 54 px. Chromium and Firefox keep the
 * select where it stood by scroll anchoring (`overflow-anchor`) of the specimen's scroll area, and WebKit has none, so the
 * select went 54 px down under the finger that chose (#951, `v1-wd-105`). The select holds its place in every engine
 * (`holdInPlace` of `specimens/summary-place.ts`, as a browser's scroll anchoring would). Beside
 * `tests/site/held-rooms.spec.ts`, which holds the field under the chips when the chips go.
 */

/** The page of the advanced search specimen. */
const SEARCH_PAGE = '/specimens/property-filter--form-and-query-line'

/** The values of the form's one select, the language, other than "Any language". */
const LANGUAGE_NAMES = ['English', 'Japanese', 'Spanish'] as const

/**
 * Reads where an element stands in the window, once the page has drawn the frame after a change: a browser's scroll
 * anchoring and the specimen's hold both answer before that frame is drawn.
 *
 * @param element - The element.
 * @returns Its top, in px from the window's top.
 */
async function topAfterNextFrame(element: Locator): Promise<number> {
  return element.evaluate(
    async (node) =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve(node.getBoundingClientRect().top)
          })
        })
      }),
  )
}

/**
 * Opens the advanced search, opens the group that holds the language where the form's groups are disclosures (a phone),
 * and brings the select to the middle of the window, as the press sweep brings a control before it presses.
 *
 * @param page - The page.
 * @returns The language's select.
 */
async function languageInView(page: Page): Promise<Locator> {
  await page.goto(SEARCH_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const select = page.getByLabel('Language', { exact: true })
  // On a phone the group of words and tags is a closed disclosure at first
  if (!(await select.isVisible())) {
    await page.getByRole('button', { name: /Words and tags/u }).click()
  }
  await select.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  return select
}

// One window for each width the issue names: two phones under a finger and a laptop under a mouse
for (const { width, height, isFinger } of [
  { width: 342, height: 844, isFinger: true },
  { width: 390, height: 844, isFinger: true },
  { width: 1280, height: 800, isFinger: false },
]) {
  test.describe(`at ${String(width)} px with ${isFinger ? 'a finger' : 'a mouse'}`, () => {
    test.use({ viewport: { width, height }, hasTouch: isFinger })

    // One test for each language
    for (const name of LANGUAGE_NAMES) {
      // protects=choosing a language leaves the select where it stood, though the chip the choice writes may wrap the
      // applied filters onto one more row above it (#951: 54px down in WebKit at 390px); fails_when=the select moves with
      // the chips in an engine that has no scroll anchoring; no_claim=the text fields, whose chips come as the reader types
      test(`choosing ${name} as the advanced search's language leaves the Language select where it stood`, async ({
        page,
      }) => {
        // Arrange
        const select = await languageInView(page)
        const chipsBefore = await page.locator('[data-chip]').count()
        const before = await topAfterNextFrame(select)

        // Act
        await select.selectOption({ label: name })
        await expect(page.locator('[data-chip]')).toHaveCount(chipsBefore + 1)
        const after = await topAfterNextFrame(select)

        // Assert
        await expect(select).toHaveValue(/^(?:en|ja|es)$/u)
        expect(Math.abs(after - before)).toBeLessThanOrEqual(1)
      })
    }
  })
}
