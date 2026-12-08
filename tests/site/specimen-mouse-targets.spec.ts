import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { measureHitAreas } from './hit-area.ts'

/** What a mouse's pointer needs each way, in CSS px (`--hit-mouse` in theme.css; DESIGN.md, "Hit areas"). */
const MOUSE_TARGET_PX = 40

/** The time a test that opens a part of the specimens allows for each page: its load, its island and its scan. */
const MS_PER_PAGE = 8_000

/** The specimens' pages: bare documents of a fake application, without the site's top bar. */
const SPECIMEN_PAGE = /^\/specimens\//u

/**
 * Opens a specimen's page and waits until its specimen runs. A scan made before that would pass on a page that is not
 * there yet.
 *
 * @param page - The browser's page.
 * @param address - The specimen page to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// Every specimen page of the build at 1280 by 800 with a mouse, in parts of ten pages, each a test of its own so that the
// part that fails names itself. Chromium's desktop window has a fine pointer and no touch screen, which is where the 40px
// rule stands; a touch screen keeps the 44px of `touch.spec.ts`, which holds the same pages. The pages come from the
// build's own files, so a specimen is under the rule from the build that first writes it.
for (const part of pagesInParts(
  withOpenStates(
    builtAddresses('.html').filter((address) => SPECIMEN_PAGE.test(address)),
  ),
)) {
  test(
    `with a mouse, every link and control of the specimens ${part.name} takes a press over 40 by 40 px at 1280 by 800`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      // The test opens each page of its part once, so the time it has grows with the part
      test.setTimeout(MS_PER_PAGE * part.addresses.length)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1280, height: 800 })
      const smallTargets: string[] = []
      let measuredCount = 0

      // Act
      // Each page: where a press lands on every target, a stretched ::after counted and what covers a target taken away
      for (const address of part.addresses) {
        await openWhole(page, address)
        // The sweep asks only whether each target is enough, so a stretched row is not asked about cell by cell
        const areas = await measureHitAreas(page.locator('html'), {
          stopWhenEnough: true,
          minimum: MOUSE_TARGET_PX,
        })
        measuredCount += areas.length
        smallTargets.push(
          ...areas
            .filter((area) => !area.isEnough)
            .map(
              (area) =>
                `${address} ${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
            ),
        )
      }

      // Assert
      // A scan that found no target at all would pass on pages that are not there
      expect(measuredCount).toBeGreaterThan(0)
      expect(smallTargets).toEqual([])
    },
  )
}

/**
 * The variants that draw the buttons of the dialogs' shared shape, or the bulk action bar's list buttons, held at 40px by
 * name at a tablet's width as well (`pr218-vl-3`: the review of #218 measured 36px buttons on the bulk action bar and on
 * the confirmation dialog). The sweep above holds every specimen page at 1280, the bulk action bar's Smart select among
 * them; these nine are also held at 768, where the layouts of a dialog and of a bar change.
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
        minimum: MOUSE_TARGET_PX,
      })

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}

test('with a mouse the scan measures a pointer-none specimen input by its label: a 30 px choice fails and a 40 px choice passes', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.setContent(`
    <style>
      .sp input.vh { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none; }
      .sp label { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 80px; }
    </style>
    <body style="margin: 0">
      <main class="sp">
        <label style="height: 30px"><input class="vh" type="radio" name="g" checked>Small</label>
        <label style="height: 40px"><input class="vh" type="radio" name="g">Enough</label>
      </main>
    </body>`)

  // Act
  const areas = await measureHitAreas(page.locator('html'), {
    minimum: MOUSE_TARGET_PX,
  })

  // Assert
  expect(areas.map((area) => [area.hit.height, area.isEnough])).toEqual([
    [30, false],
    [40, true],
  ])
})
