import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The page of the scrim's specimen, whose first sample is a dialog over a dimmed page. */
const SCRIM_PAGE = '/specimens/scrim--states'

/**
 * Opens the scrim's specimen page and waits until its host has drawn it.
 *
 * @param page - The page.
 */
async function openScrim(page: Page): Promise<void> {
  await page.goto(SCRIM_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// protects=the sample dialog's red Delete takes a press as its Cancel does and closes the dialog, and "Dialog open" opens
// it again (#950, `v1-dr-103`: Delete was a picture of a button beside a Cancel that worked); fails_when=Delete is drawn
// as a button and a press on it does nothing; no_claim=the keyboard, which reaches the dialog's state through "Dialog open"
for (const { width, height, isFinger } of [
  { width: 1280, height: 800, isFinger: false },
  { width: 390, height: 844, isFinger: true },
]) {
  test.describe(`at ${String(width)} px with ${isFinger ? 'a finger' : 'a mouse'}`, () => {
    test.use({ viewport: { width, height }, hasTouch: isFinger })

    test('the scrim’s sample dialog closes on its Delete as on its Cancel, and "Dialog open" brings it back', async ({
      page,
    }) => {
      // Arrange
      await openScrim(page)
      const dialog = page.getByRole('group', { name: 'Delete invoice dialog' })
      const isOpen = page.getByRole('checkbox', { name: 'Dialog open' })
      const press = async (target: Locator): Promise<void> => {
        // A finger taps where a mouse clicks
        await (isFinger ? target.tap() : target.click())
      }
      await expect(dialog).toBeVisible()

      // Act
      await press(dialog.getByText('Delete', { exact: true }))
      const isShownAfterDelete = await dialog.isVisible()
      const isOpenAfterDelete = await isOpen.isChecked()
      await press(page.getByText('Dialog open', { exact: true }))
      await expect(dialog).toBeVisible()
      await press(dialog.getByText('Cancel', { exact: true }))

      // Assert
      expect(isShownAfterDelete).toBe(false)
      expect(isOpenAfterDelete).toBe(false)
      await expect(dialog).toBeHidden()
      await expect(isOpen).not.toBeChecked()
    })
  })
}
