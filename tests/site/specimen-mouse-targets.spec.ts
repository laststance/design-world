import { expect, test } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'

/**
 * The smallest target of a button inside a specimen with a mouse: 40px each way (`DESIGN.md`, "Rules" and "Hit areas").
 * The review of #218 measured 36px buttons on the bulk action bar and on the confirmation dialog (`pr218-vl-3`); the
 * dialogs' shared button shape and the bulk action bar's list buttons now take 40px, and this file holds the pages that
 * draw them. The shared 36px of the other specimens' lists waits for issue #299.
 */

/**
 * The variants that draw the buttons of the dialogs' shared shape, or the bulk action bar's list buttons. The bulk action
 * bar's Smart select is left to #299: its "Choose what to select" button is the popup button every menu of the
 * specimens shares, at 36px.
 */
const VARIANTS = [
  'bulk-action-bar--floating-bar',
  'bulk-action-bar--inspector',
  'bulk-action-bar--parcel-list',
  'bulk-action-bar--sticky-header',
  'bulk-action-bar--toolbar-swap',
  'confirmation-dialog--name-and-phrase',
  'confirmation-dialog--project-settings',
  'alert-dialog--error-and-discard',
  'onboarding--stepped-welcome-dialog',
] as const

/** The windows a mouse is held in: a tablet and a laptop (a phone has a finger, which `touch.spec.ts` holds). */
const WIDTHS_PX = [768, 1280] as const

// One page after the other
for (const variantId of VARIANTS) {
  // Each window gets a test of its own
  for (const widthPx of WIDTHS_PX) {
    // protects=every button of a dialog specimen and of the bulk action bar is a 40 by 40px target with a mouse; fails_when=a button of the dialogs' shared shape or a list button of the bulk action bar is 36px high again; no_claim=a finger's 44px, which touch.spec.ts holds
    test(`${variantId} at ${String(widthPx)}px: every control is a 40 by 40px target for a mouse`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: widthPx, height: 900 })
      await page.goto(`/specimens/${variantId}`)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )

      // Act
      const areas = await measureHitAreas(page.locator('html'), {
        minimum: 40,
      })

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}
