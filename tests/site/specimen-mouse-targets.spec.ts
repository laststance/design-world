import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'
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
  builtAddresses('.html').filter((address) => SPECIMEN_PAGE.test(address)),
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
