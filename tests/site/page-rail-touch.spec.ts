import { expect } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { touchScreenTest as test } from './touch-screen.ts'

/**
 * The screens that a finger is the reader's pointer on, where the page's rail changes place: a phone, a tablet 768 and
 * 1024px wide (the disclosure "On this page" above the title), and a tablet or a laptop with a touch screen 1280px wide
 * (the aside beside the page).
 */
const SCREENS = [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
  { name: 'a tablet 1024 px wide', width: 1024, height: 1366, isPhone: false },
  {
    name: 'a touch screen 1280 px wide',
    width: 1280,
    height: 800,
    isPhone: false,
  },
]

/**
 * A documentation page with headings (the rail's rows and "Copy page"), an area's index with none (its "Copy page" at the
 * end of the page) and a decision page.
 */
const PAGES = ['/licence', '/atlas/color', '/decisions/drawer-over-or-beside']

// A card: protects = a finger's press on the rows of "On this page" and on the rail's actions (the review's H2-2 found them
// 32px with a mouse, and the same rows were 32px with a finger: `touch.spec.ts` never opens the disclosure, so it never
// measured them); fails_when = a row or a button of the rail takes a press smaller than 44px each way; no_claim = the mouse's
// 40px (`pointer-targets.spec.ts`) and every other target of the page (`touch.spec.ts`).
for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    // Each page, a test of its own so that the page that fails names itself
    for (const address of PAGES) {
      test(`on ${screen.name} the rail of ${address} (its rows and its actions, the disclosure open) takes a press of a finger over 44 by 44 px`, async ({
        page,
      }) => {
        // Arrange
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.goto(address)
        await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
        // The disclosure hides its rows while it is closed, and a closed row takes no press to measure
        await page
          .locator('details:has(blume-toc)')
          .evaluateAll((disclosures) => {
            // Each disclosure that holds a rail (a page has one, or none)
            for (const disclosure of disclosures) {
              disclosure.setAttribute('open', '')
            }
          })

        // Act
        const smallTargets: string[] = []
        let measuredCount = 0
        // The rail's three places, each root measured for the links and buttons inside it
        for (const root of [
          page.locator('blume-toc'),
          page.locator('[data-blume-toc]'),
          page.locator('[data-blume-page-actions]'),
        ]) {
          // A root that is not there is a place the page does not use
          for (const element of await root.all()) {
            const areas = await measureHitAreas(element, {
              stopWhenEnough: true,
            })
            measuredCount += areas.length
            smallTargets.push(
              ...areas
                .filter((area) => !area.isEnough)
                .map(
                  (area) =>
                    `${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
                ),
            )
          }
        }

        // Assert
        // A page whose rail was not there would pass on nothing
        expect(measuredCount).toBeGreaterThan(0)
        expect(smallTargets).toEqual([])
      })
    }
  })
}
