import { expect, test } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'

/** What a mouse's pointer needs each way, in CSS px (`--hit-mouse` in theme.css; DESIGN.md, "Hit areas"). */
const MOUSE_TARGET_PX = 40

/**
 * A page of each kind the site has: the home page, the Atlas index, an area's index, an entry, a decision, the Decisions,
 * Variants, A to Z, Galleries, Systems and Exhibitions indexes, the licence, About, the changelog and the 404. A rule of
 * the frame's links and controls holds for each kind, whose own parts (a stage, a table of rows, a list of filters) are
 * pressed with a mouse as well.
 */
const PAGES = [
  '/',
  '/atlas',
  '/atlas/components',
  '/atlas/components/drawer',
  '/atlas/ux/microcopy',
  '/decisions',
  '/decisions/drawer-over-or-beside',
  '/variants',
  '/atlas/a-z',
  '/galleries',
  '/systems',
  '/exhibitions',
  '/exhibitions/easing-twelve-curves',
  '/systems/primer',
  '/galleries/picks/command-palettes',
  '/licence',
  '/about',
  '/changelog',
  '/no-such-page',
]

// A page of each kind, a test of its own so that the page that fails names itself. Chromium's desktop window has a fine
// pointer and no touch screen, which is where the 40px rule stands (a touch screen has the 44px of `touch.spec.ts`).
for (const address of PAGES) {
  test(
    `with a mouse, every link and control of ${address} takes a press over 40 by 40 px at 1280 by 800`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(address)
      // A scan made before the page's islands have started would pass on a page that is not there yet
      await expect(page.locator('astro-island[ssr]')).toHaveCount(0)

      // Act
      // Where a press lands on every target, a link's stretched ::after counted and what covers a target taken away
      const areas = await measureHitAreas(page.locator('html'), {
        stopWhenEnough: true,
        minimum: MOUSE_TARGET_PX,
      })
      const smallTargets = areas
        .filter((area) => !area.isEnough)
        .map(
          (area) =>
            `${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
        )

      // Assert
      // A scan that found no target would pass on nothing
      expect(areas.length).toBeGreaterThan(10)
      expect(smallTargets).toEqual([])
    },
  )
}
