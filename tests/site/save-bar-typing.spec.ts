import { expect, test } from '@playwright/test'

/**
 * The floating save bar of the unsaved changes guard (#994, `v1-dr-500`): a letter typed into a field of its settings
 * page brings the bar up and leaves the page where it was, with the field in view. The review's jump to the page's end
 * came from the End key that its typing pressed first: in Chromium and WebKit, End in a one-line field whose caret
 * already stands at the end of its text scrolls the box around the field to its end, on any page and for a plain
 * `<input>` too, as the browser's own key and no fault of the specimen, which leaves the browser's keys to the browser.
 */

/** The widths of window the page must hold at: a phone's stage, a phone and a laptop. */
const WIDTHS: readonly number[] = [342, 390, 1280]

/** The fields of the settings page that take typing. */
const FIELDS: readonly string[] = ['Application name', 'Support email']

// One test for each width of window
for (const width of WIDTHS) {
  // protects=a letter typed into the save bar specimen's fields leaves the page and the field where they stood while the bar comes up (v1-dr-500); fails_when=the bar's arrival, a live line or a focus scrolls the page's main area away from the field being typed in; no_claim=the End key, whose scroll to the end is the browser's own in Chromium and WebKit
  test(`at ${String(width)} px a letter typed into each field of the floating save bar's settings page brings the bar up and leaves the page and the field where they stood`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    const reads: string[] = []

    // Act
    // Each field that takes typing, on a page fresh from the server
    for (const name of FIELDS) {
      await page.goto('/specimens/unsaved-changes-guard--floating-save-bar')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const field = page.getByRole('textbox', { name })
      await field.click()
      const placeOf = async (): Promise<string> =>
        field.evaluate((box) => {
          const main = box.closest('main')
          return `scrolled ${String(main?.scrollTop ?? -1)}, field at ${String(Math.round(box.getBoundingClientRect().top))}`
        })
      const before = await placeOf()
      await page.keyboard.type('x')
      await expect(
        page.getByRole('region', { name: 'Page changes' }),
      ).toBeVisible()
      const after = await placeOf()
      const isInView = await field.evaluate((box) => {
        const { top, bottom } = box.getBoundingClientRect()
        return top >= 0 && bottom <= window.innerHeight
      })
      reads.push(
        `${name}: ${before === after ? 'stays' : `moved from ${before} to ${after}`}, ${isInView ? 'in view' : 'out of view'}`,
      )
    }

    // Assert
    expect(reads).toEqual([
      'Application name: stays, in view',
      'Support email: stays, in view',
    ])
  })
}
