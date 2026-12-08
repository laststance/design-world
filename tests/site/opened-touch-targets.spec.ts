import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pagesInParts } from './built-pages.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import {
  measureOpenedByLocator,
  measureOpenedOnSpecimen,
  openerSpecimenAddresses,
} from './opened-surface.ts'
import { touchScreenTest as test } from './touch-screen.ts'

// A browser is launched once for the file with a touch screen as its one pointer, as a tablet's is (`touch-screen.ts`).
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

/** The time allowed per opener specimen page in a swept part. */
const MS_PER_SPECIMEN = 15_000

/** A query that matches no page of the site, to open the search dialog's miss state. */
const MISS_QUERY = 'zxqvj kwpf'

/** The three touch screens every opened surface must pass on: phone and the two tablet widths. */
const SCREENS = [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
  { name: 'a tablet 1024 px wide', width: 1024, height: 1366, isPhone: false },
] as const

/** Every built specimen page whose source contains an opener, computed once from the build. */
const OPENER_PAGES = openerSpecimenAddresses()

/** Specimens that reveal controls on keyboard focus (Tab) or focus-within rather than a click opener. */
const FOCUS_REVEALED_SPECIMENS = [
  {
    address: '/specimens/hover-card--states',
    focusSelector: '.st .lk',
    surfaceSelector: '.st .hc',
  },
  {
    address: '/specimens/submenu--states',
    focusSelector: '.sm > button[aria-haspopup="menu"]',
    surfaceSelector: '.sm > .sub',
  },
  {
    address: '/specimens/skip-link--states',
    focusSelector: 'a.skip:not([inert])',
    surfaceSelector: 'a.skip:not([inert])',
  },
  {
    address: '/specimens/menu-bar-extra--icon-ring',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--leading-chip',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--notch-island',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--overflow-fold',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--stop-pill',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
] as const

/**
 * Formats any target under 44 by 44 px in one {@link measureHitAreas} result list.
 *
 * @param label - Context label for the failure message.
 * @param areas - Hit-area measurements.
 * @returns Failing target lines, empty when all targets are enough.
 */
function undersizedLinesOf(
  label: string,
  areas: Awaited<ReturnType<typeof measureHitAreas>>,
): string[] {
  return areas
    .filter((area) => !area.isEnough)
    .map(
      (area) =>
        `${label} ${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
    )
}

/**
 * Opens Blume's search dialog by tapping the top bar's Search button and returns its dialog locator.
 *
 * @param page - The browser's page on a touch screen.
 * @returns The open search dialog locator.
 */
async function openSearchDialog(page: Page): Promise<Locator> {
  await page.route('**/search-meaning.bin.gz', async (route) => route.abort())
  await page.goto('/')
  await page
    .locator('[data-blume-header]')
    .getByRole('button', { name: 'Search' })
    .tap()
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  await expect(dialog.getByRole('option').first()).toBeVisible()
  return dialog
}

// Measure Blume's search dialog, every opener specimen, focus-revealed controls and toggletip triggers on all three touch screens
for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} every control in Blume's opened search dialog (initial areas, results and miss state) takes a 44 by 44 px press`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const dialog = await openSearchDialog(page)

      // Act
      const initialAreas = await measureHitAreas(dialog)
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toBeVisible()
      await expect(
        dialog.getByRole('button', { name: 'Components' }),
      ).toBeVisible()
      const resultAreas = await measureHitAreas(dialog)
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()
      const missAreas = await measureHitAreas(dialog)

      // Assert
      expect(initialAreas.length).toBeGreaterThan(5)
      expect(resultAreas.length).toBeGreaterThan(8)
      expect(missAreas.length).toBeGreaterThan(5)
      expect([
        ...undersizedLinesOf('initial', initialAreas),
        ...undersizedLinesOf('results', resultAreas),
        ...undersizedLinesOf('miss', missAreas),
      ]).toEqual([])
    })

    test(`on ${screen.name} every control revealed by focus (hover-card, submenu, skip-link, menu-bar-extra) and the opened toggletip trigger take a 44 by 44 px press`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const smallTargets: string[] = []
      let measuredTotal = 0

      // Act
      // Check each focus-revealed specimen after moving keyboard focus to its trigger
      for (const spec of FOCUS_REVEALED_SPECIMENS) {
        await page.goto(spec.address)
        await expect(page.locator('html')).toHaveAttribute(
          'data-specimen-ready',
          '',
        )
        await page.locator(spec.focusSelector).first().focus()
        const areas = await measureHitAreas(
          page.locator(spec.surfaceSelector).first(),
          { stopWhenEnough: true },
        )
        measuredTotal += areas.length
        smallTargets.push(...undersizedLinesOf(spec.address, areas))
      }
      // Opening a toggletip must leave its own trigger a full 44 by 44 px target so a second tap can close it
      await page.goto('/specimens/toggletip--tap-term-arrow?state=closed')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const anchor = page.getByRole('button', { name: 'anchor' })
      await anchor.click()
      await expect(anchor).toHaveAttribute('aria-expanded', 'true')
      const triggerArea = await hitAreaOf(anchor)

      // Assert
      expect(measuredTotal).toBeGreaterThan(20)
      expect(smallTargets).toEqual([])
      expect(triggerArea?.isEnough).toBe(true)
    })

    // Walk every opener specimen of the build in parts of ten pages so shards run in parallel
    for (const part of pagesInParts(OPENER_PAGES)) {
      test(`on ${screen.name} every control opened by pressing an opener in ${part.name} takes a 44 by 44 px press`, async ({
        page,
      }) => {
        // Arrange
        test.setTimeout(MS_PER_SPECIMEN * part.addresses.length)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        const smallTargets: string[] = []
        let measuredTotal = 0

        // Act
        // Press each specimen's distinct openers and measure every target inside what opened
        for (const address of part.addresses) {
          const result = await measureOpenedOnSpecimen(page, address)
          measuredTotal += result.measured
          smallTargets.push(...result.small)
        }

        // Assert
        expect(measuredTotal).toBeGreaterThan(0)
        expect(smallTargets).toEqual([])
      })
    }
  })
}

test('the opened-surface scan catches a 30 px control inside a popup that only exists after a press and passes a 44 px one', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <button id="open" type="button" aria-haspopup="dialog" aria-expanded="false" style="width: 80px; height: 44px">Open</button>
      <div id="popup" role="dialog" hidden style="padding: 16px; background: #222">
        <button type="button" style="display: block; width: 120px; height: 30px">Small</button>
        <button type="button" style="display: block; width: 120px; height: 44px; margin-top: 8px">Large</button>
      </div>
      <script>
        const btn = document.getElementById('open')
        const popup = document.getElementById('popup')
        btn.addEventListener('click', () => {
          btn.setAttribute('aria-expanded', 'true')
          popup.hidden = false
        })
      </script>
    </body>`)

  // Act
  const result = await measureOpenedByLocator(
    page,
    page.getByRole('button', { name: 'Open' }),
    'proof',
  )

  // Assert
  expect(result.measured).toBe(2)
  expect(result.small).toEqual([
    expect.stringMatching(/^proof button "Small": box 120x30, hit 120x30$/u),
  ])
})
