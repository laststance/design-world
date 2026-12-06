import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { fromPage } from './specimen-opening.ts'

/**
 * A specimen page opens at its sample and says its introduction in a measure (`DESIGN.md`, "Specimens: feedback, motion
 * and states", the rules "A static specimen opens at the top of its window" and "A specimen's introduction stops at
 * 38rem"). The visual scan of production found nine short pages that a window of 768px centred, with 120 to 206px of empty
 * room above the title while the others start at 24px (finding `v1-scan-S04-13`), and the introductions of app screens that
 * ran 1,158px on one line at 1280px (finding `v1-scan-S04-7`). This file opens every specimen page on its own, as a reader
 * opens it from a link, at 390, 768 and 1280px, and fails on both.
 */

/** The widths a page is opened at: a phone, a tablet and a laptop. */
const WIDTHS_PX = [390, 768, 1280]

/** The height of the window: a tablet's, so that a short page is shorter than it. */
const WINDOW_HEIGHT_PX = 1024

/**
 * The most a static specimen's first box may stand from the top of its page: its padding of 24px and a few pixels for the
 * browser's own rounding. A page centred in its window stands a hundred or more pixels lower.
 */
const SAMPLE_TOP_MAX_PX = 32

/** The widest an introduction runs: 38rem at 16px, and a pixel for the rounding of the letters' boxes. */
const INTRODUCTION_MAX_PX = 609

/** The time a test that opens a part of the specimens' pages allows for each page: its load, its island and three reads. */
const MS_PER_PAGE = 10_000

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_ADDRESSES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/**
 * Opens a specimen's page and waits until it is whole: its island runs, the page says so, and the faces it asks for have
 * loaded (a line measured in a fallback face would be the wrong width).
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// Each part of ten pages gets a test of its own
for (const part of pagesInParts(SPECIMEN_ADDRESSES)) {
  test(
    `the specimens ${part.name} open at the top of their window and say their introduction in 38rem at 390, 768 and 1280px`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(MS_PER_PAGE * part.addresses.length)
      const found: string[] = []

      // Act
      // Each page, at each width: where the sample starts and how wide the introduction runs
      for (const address of part.addresses) {
        await openWhole(page, address)
        // Each width in turn, on the page that is open
        for (const widthPx of WIDTHS_PX) {
          await page.setViewportSize({
            width: widthPx,
            height: WINDOW_HEIGHT_PX,
          })
          const opening = await fromPage(page)
          const where = `${address} at ${String(widthPx)}px`
          // A static specimen that a window centres stands low
          if (
            opening.sampleTopPx !== null &&
            opening.sampleTopPx > SAMPLE_TOP_MAX_PX
          ) {
            found.push(
              `${where}: the sample starts ${String(opening.sampleTopPx)}px from the top of the page`,
            )
          }
          // An introduction that runs past 38rem, though the document's rule reaches it
          if (opening.introLinePx > INTRODUCTION_MAX_PX) {
            found.push(
              `${where}: a line of the introduction is ${String(opening.introLinePx)}px wide`,
            )
          }
          // A sentence under the first heading that runs past 38rem and that no rule reaches: an introduction that lacks its mark
          if (opening.unmarkedLinePx > INTRODUCTION_MAX_PX) {
            found.push(
              `${where}: a line of the paragraph under the first heading is ${String(opening.unmarkedLinePx)}px wide and it has no data-specimen-intro, the mark of the introduction (a drawn sample's own paragraph needs a measure of its own)`,
            )
          }
        }
      }

      // Assert
      expect(SPECIMEN_ADDRESSES.length).toBeGreaterThan(300)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

// The read is tried here on pages that are wrong in one way each, so that a read that finds nothing can be told from a page
// that has nothing to find
test(
  'the opening read names a short static page that a window centres, an introduction wider than 38rem and an unmarked first paragraph wider than 38rem, and passes a page at the top, an introduction in 38rem and a drawn sample that the rule does not reach',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: WINDOW_HEIGHT_PX })
    const words = 'A sentence of words that runs on and on. '.repeat(30)
    const staticPage = (placement: string): string =>
      `<style>body { margin: 0 } .static-specimen { display: grid; ${placement}; min-height: 100vh; padding: 24px; font: 16px/1.5 sans-serif }</style><div class="static-specimen"><main class="sp"><h1>Title</h1><p style="max-width: 37.75rem">A short lead.</p></main></div>`
    const lead = (width: string, mark: string): string =>
      `<body style="margin: 0; font: 14px/1.5 sans-serif"><h1>Title</h1><p ${mark} style="width: ${width}">${words}</p></body>`

    // Act
    await page.setContent(staticPage('place-items: center'))
    const centred = await fromPage(page)
    await page.setContent(
      staticPage('align-items: start; justify-items: center'),
    )
    const atTheTop = await fromPage(page)
    await page.setContent(lead('1100px', 'data-specimen-intro'))
    const wide = await fromPage(page)
    await page.setContent(lead('38rem', 'data-specimen-intro'))
    const narrow = await fromPage(page)
    await page.setContent(lead('1100px', ''))
    const unmarkedWide = await fromPage(page)
    await page.setContent(lead('32rem', ''))
    const sample = await fromPage(page)

    // Assert
    expect(centred.sampleTopPx).toBeGreaterThan(SAMPLE_TOP_MAX_PX)
    expect(atTheTop.sampleTopPx).toBe(24)
    expect(wide.introLinePx).toBeGreaterThan(INTRODUCTION_MAX_PX)
    expect(narrow.introLinePx).toBeLessThanOrEqual(INTRODUCTION_MAX_PX)
    // A paragraph that no mark makes the introduction is read apart, and only when it runs wide
    expect(unmarkedWide.introLinePx).toBe(0)
    expect(unmarkedWide.unmarkedLinePx).toBeGreaterThan(INTRODUCTION_MAX_PX)
    expect(sample.unmarkedLinePx).toBeLessThanOrEqual(INTRODUCTION_MAX_PX)
  },
)

// The rule is tried on three built pages, one of each kind of paragraph that follows a first-level heading: the document
// caps the introduction of a specimen at 38rem, lets a specimen's own narrower measure stand, and does not reach the
// paragraph of a drawn sample (the shop's hero of a cookie banner's page, which sets 512px for itself)
test(
  'the document caps a specimen introduction at 38rem, keeps the narrower measure of one that sets it and leaves the paragraph of a drawn sample as its specimen set it',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: WINDOW_HEIGHT_PX })
    const measureAfterFirstHeading = async (
      address: string,
    ): Promise<string> => {
      await openWhole(page, address)
      return page
        .locator('h1 + p')
        .first()
        .evaluate((paragraph) => getComputedStyle(paragraph).maxWidth)
    }

    // Act
    const introduction = await measureAfterFirstHeading(
      '/specimens/back-to-top--article',
    )
    const narrowerIntroduction = await measureAfterFirstHeading(
      '/specimens/hover--input-states',
    )
    const sample = await measureAfterFirstHeading(
      '/specimens/cookie-consent-banner--modal-decline-accept',
    )

    // Assert
    expect(introduction).toBe('608px')
    expect(narrowerIntroduction).toBe('572px')
    expect(sample).toBe('512px')
  },
)
