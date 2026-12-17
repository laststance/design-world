import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/**
 * Holds check 2 of the notification centre's entry on `notification-center--bell-rail-panel` (#946): the panel closes on
 * one Escape and gives the focus back to the bell, also once its settings dialog has closed, whichever way it closed.
 * Before the fix the dialog's Escape left the settings button's tooltip open, which took the next Escape. And check 4,
 * every control of a row works by keys, after the dialog too (#1131): once the dialog had closed, Base UI left every
 * control of the open panel out of the Tab order, and Tab from Notification settings left the panel for the page.
 */

/** The specimen page, which starts with the panel open. */
const SPECIMEN_PAGE = '/specimens/notification-center--bell-rail-panel'

/** The ways the settings dialog closes, each with the key or the press that closes it. */
const DIALOG_CLOSINGS = [
  {
    name: 'Escape',
    close: async (page: Page): Promise<void> => page.keyboard.press('Escape'),
  },
  {
    name: 'Cancel by the keyboard',
    close: async (page: Page): Promise<void> =>
      page.getByRole('button', { name: 'Cancel' }).press('Enter'),
  },
  {
    name: 'Cancel by a press',
    close: async (page: Page): Promise<void> =>
      page.getByRole('button', { name: 'Cancel' }).click(),
  },
  {
    name: 'Save by the keyboard',
    close: async (page: Page): Promise<void> =>
      page.getByRole('button', { name: 'Save' }).press('Enter'),
  },
  {
    name: 'Save by a press',
    close: async (page: Page): Promise<void> =>
      page.getByRole('button', { name: 'Save' }).click(),
  },
] as const

/** The ways the settings dialog is opened: by the keyboard from the panel, or by a press. */
const DIALOG_OPENINGS = [
  {
    name: 'the keyboard',
    open: async (page: Page): Promise<void> =>
      page
        .getByRole('button', { name: 'Notification settings' })
        .press('Enter'),
  },
  {
    name: 'a press',
    open: async (page: Page): Promise<void> =>
      page.getByRole('button', { name: 'Notification settings' }).click(),
  },
] as const

/**
 * Opens the specimen page at a laptop's width and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

test.describe('the notification centre after its settings dialog', () => {
  // Each way the dialog opens
  for (const opening of DIALOG_OPENINGS) {
    // Each way it closes
    for (const closing of DIALOG_CLOSINGS) {
      test(`one Escape closes the panel and focuses the bell once the dialog, opened by ${opening.name}, closed by ${closing.name}`, async ({
        page,
      }) => {
        // Arrange
        await openSpecimen(page)
        const bell = page.getByRole('button', { name: /^Notifications/u })
        const dialog = page.getByRole('dialog', {
          name: 'Choose what rings the bell',
        })
        await expect(bell).toHaveAttribute('aria-expanded', 'true')
        await opening.open(page)
        await expect(dialog).toBeVisible()
        await closing.close(page)
        await expect(dialog).toBeHidden()
        await expect(
          page.getByRole('button', { name: 'Notification settings' }),
        ).toBeFocused()

        // Act
        await page.keyboard.press('Escape')

        // Assert
        await expect(
          page.getByRole('dialog', { name: 'Notifications' }),
        ).toBeHidden()
        await expect(bell).toHaveAttribute('aria-expanded', 'false')
        await expect(bell).toBeFocused()
      })
    }
  }

  // Each way the dialog closes: the review found the fault after Escape, Enter on Cancel and a press on Cancel (v1-mi-1150)
  for (const closing of DIALOG_CLOSINGS) {
    test(`Tab from Notification settings walks the rows of the open panel and their Remove buttons once the dialog has closed by ${closing.name} (#1131)`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page)
      const panel = page.getByRole('dialog', { name: 'Notifications' })
      const settings = panel.getByRole('button', {
        name: 'Notification settings',
      })
      const dialog = page.getByRole('dialog', {
        name: 'Choose what rings the bell',
      })
      const rows = panel.getByRole('listitem')
      await settings.press('Enter')
      await expect(dialog).toBeVisible()
      await closing.close(page)
      await expect(dialog).toBeHidden()
      await expect(settings).toBeFocused()

      // Act
      await pressTab(page)

      // Assert
      await expect(rows.nth(0).getByRole('button').nth(0)).toBeFocused()
      await pressTab(page)
      await expect(
        rows
          .nth(0)
          .getByRole('button', { name: 'Remove: Weekly summary is ready' }),
      ).toBeFocused()
      await pressTab(page)
      await expect(rows.nth(1).getByRole('button').nth(0)).toBeFocused()
      await expect(panel.locator('button[tabindex="-1"]')).toHaveCount(0)
      await expect(panel).toBeVisible()
    })
  }
})
