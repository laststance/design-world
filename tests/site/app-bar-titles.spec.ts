import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The app bar's titles in a phone's stage and a phone (#1029, `v1-vl-750`): a reader knows the bar by its title, so a
 * short title ("Inbox", "Photos", "Files", "2 selected") stands whole in every form, and only the sample of a long title
 * ends in an ellipsis. The stage of a phone is 342 px wide, where the drawn phone left the title 64 px and cut "Inbox" to
 * "Inb…".
 */

/** The app bar's specimen page. */
const APP_BAR_PAGE = '/specimens/app-bar--forms'

/** The title of the sample whose subject is a title too long for its bar. */
const LONG_TITLE = 'Quarterly planning notes for the harbour project'

/** A title of a bar, with the width it is drawn in and the width its words need. */
interface DrawnTitle {
  /** The title's words. */
  readonly words: string
  /** The width the bar gives the title, in px. */
  readonly drawn: number
  /** The width the title's words need, in px. */
  readonly needed: number
}

/**
 * Opens the app bar's page in a window of a width and waits for it to run.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openAppBar(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(APP_BAR_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads every title the page shows, with the width it is drawn in and the width its words need.
 *
 * @param page - The app bar's page.
 * @returns Each shown title.
 */
async function shownTitles(page: Page): Promise<DrawnTitle[]> {
  return page.locator('.ab .ttl').evaluateAll((titles) =>
    titles
      .filter((title) => title.checkVisibility())
      .map((title) => ({
        words: title.textContent?.trim() ?? '',
        drawn: title.clientWidth,
        needed: title.scrollWidth,
      })),
  )
}

// A phone's stage and a phone
for (const width of [342, 390]) {
  test(`every short title of the app bar stands whole and only the long title ends in an ellipsis, browsing and with two items selected, at ${String(width)} px (v1-vl-750)`, async ({
    page,
  }) => {
    // Arrange
    await openAppBar(page, width)
    const browsing = await shownTitles(page)

    // Act
    await page.locator('label:has(> #sp-ab-select)').click()
    await expect(page.locator('.ab.select .ttl')).toBeVisible()
    const selecting = await shownTitles(page)

    // Assert
    const titles = [...browsing, ...selecting]
    const short = titles.filter(({ words }) => words !== LONG_TITLE)
    const long = titles.filter(({ words }) => words === LONG_TITLE)
    expect(short.map(({ words }) => words)).toEqual(
      expect.arrayContaining(['Inbox', 'Photos', 'Files', '2 selected']),
    )
    expect(short.filter(({ drawn, needed }) => needed > drawn)).toEqual([])
    expect(long.length).toBeGreaterThan(0)
    expect(long.every(({ drawn, needed }) => needed > drawn)).toBe(true)
  })
}
