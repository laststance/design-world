import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The settings window's Saving and Error cells (the design review of the pull request of #1038, #1039, #1041, #1045,
 * #1054 to #1060, #1063 and #1064). The Saving row dropped its switch under its words in a window of 320 to 388px and
 * of 672 to 744px, where the page's own Long label cell says the switch keeps its place; and the Error frame held a live
 * Try again that nothing on the page answers, the class of #1045 (DESIGN.md, "A frame that pictures a state is a picture
 * whole, or its controls act").
 */

/** The specimen page of the settings window's section list and detail screen. */
const SETTINGS_LIST_AND_DETAIL = '/specimens/settings--list-and-detail'

// Each width the Saving row is read at: the phone's stage, a phone, the narrow two-column range, a tablet and a laptop
for (const width of [342, 390, 700, 768, 1280]) {
  test(`the settings Saving row keeps its switch beside its words and still shows Saving… at ${String(width)}px (design review)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, SETTINGS_LIST_AND_DETAIL)
    const cell = page.locator('section.cell').filter({
      has: page.getByRole('heading', { name: 'Saving', exact: true }),
    })
    const row = cell.locator('label.row')

    // Act
    const place = await row.evaluate((element) => {
      const words = element.querySelector('.txt')?.getBoundingClientRect()
      const toggle = element.querySelector('.swt')?.getBoundingClientRect()
      return {
        wordsRight: words?.right ?? Number.NaN,
        wordsBottom: words?.bottom ?? Number.NaN,
        switchLeft: toggle?.left ?? Number.NaN,
        switchTop: toggle?.top ?? Number.NaN,
      }
    })

    // Assert
    expect(place.switchLeft).toBeGreaterThanOrEqual(place.wordsRight)
    expect(place.switchTop).toBeLessThan(place.wordsBottom)
    await expect(cell.getByText('Saving…')).toBeVisible()
  })
}

test('the settings Error frame is a picture whole: its Try again, which nothing on this page answers, takes no focus, and its note says so (design review)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, SETTINGS_LIST_AND_DETAIL)
  const cell = page
    .locator('section.cell')
    .filter({ has: page.getByRole('heading', { name: 'Error', exact: true }) })
  const tryAgain = cell.locator('button', { hasText: 'Try again' })

  // Act
  await tryAgain.focus()
  const note = (await cell.locator('.note').innerText())
    .replace(/\s+/gu, ' ')
    .trim()

  // Assert
  await expect(tryAgain).not.toBeFocused()
  expect(note).toBe(
    'A picture: a change that did not stick says so next to the setting and offers one way to try again. This page saves nothing.',
  )
})
