import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { readChipShiftsIn, readChipShiftsReportIn } from './specimen-chips.ts'

/**
 * A choice changes no chip's width or place (`DESIGN.md`, "Sizes, states and words in a specimen"; issue #403).
 * Round 3 (`pr264-vl-102`) fixed the token tree and column rules; the survey found the same fault across the rest of
 * the site's static `.pick` chips, filter chips, pills, tabs and segmented controls. This spec opens every specimen
 * page at 1280 and 342px with reduced motion, activates each choice within its parent, and fails when any still-visible
 * sibling changes width or shifts position.
 */

/** Every specimen page from the build, so new specimens are covered automatically. */
const SPECIMEN_PAGES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/** Window widths tested for chip stability: laptop desktop and narrow phone stage. */
const WIDTHS_PX: readonly number[] = [1280, 342]

/** Fixed window height for chip stability checks. */
const WINDOW_HEIGHT_PX = 844

/** Time allowed per page in each ten-page part. */
const MS_PER_PAGE = 20_000

/** Wait budget for a specimen island to signal readiness. */
const SPECIMEN_READY_MS = 15_000

/**
 * Measures chip shifts on one specimen page across every width in {@link WIDTHS_PX}. When an earlier width found no
 * checkable choice groups (so no choice was clicked and the page is still at rest), the next width resizes in place
 * instead of reloading the page.
 *
 * @param page - The browser page.
 * @param address - The specimen address from the build.
 * @returns One fault line per shifting group, tagged with address and width.
 */
async function shiftsAcrossWidths(
  page: Page,
  address: string,
): Promise<string[]> {
  const found: string[] = []
  let needsLoad = true
  // Measure each width from a clean rest state
  for (const width of WIDTHS_PX) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    // Reload when first visiting the specimen or when an earlier width clicked choices
    if (needsLoad) {
      await page.goto(address)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
        { timeout: SPECIMEN_READY_MS },
      )
    }
    const { faults, hasChoices } = await readChipShiftsReportIn(page)
    found.push(
      ...faults.map((fault) => `${address} at ${String(width)}px: ${fault}`),
    )
    needsLoad = hasChoices
  }
  return found
}

// Every specimen page in parts of ten, so failures name their slice cleanly
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `choosing any chip or choice changes no sibling's width or place at 1280 and 342 px (${part.name})`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        found.push(...(await shiftsAcrossWidths(page, address)))
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

test(
  'the chip-shift read names a choice that gains a dot only when checked, and passes chips with a ring at rest, a dismiss checkbox that hides itself, a control in another parent that disappears and an opted-out row',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const shiftingRow = `
      <style>
        .row { display: flex; gap: 8px; }
        .pick { display: inline-flex; align-items: center; gap: 8px; padding: 0 12px; height: 40px; }
        .pick:has(input:checked)::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #fff; }
      </style>
      <div class="row">
        <label class="pick"><input type="radio" name="a" checked />Alpha</label>
        <label class="pick"><input type="radio" name="a" />Beta</label>
      </div>`
    const steadyRow = `
      <style>
        .row { display: flex; gap: 8px; }
        .pick { display: inline-flex; align-items: center; gap: 8px; padding: 0 12px; height: 40px; }
        .pick::before { content: ''; width: 10px; height: 10px; border: 2px solid #7a7a7a; border-radius: 50%; }
        .pick:has(input:checked)::before { border-color: #fff; background: #fff; }
      </style>
      <div class="row">
        <label class="pick"><input type="radio" name="b" checked />Alpha</label>
        <label class="pick"><input type="radio" name="b" />Beta</label>
      </div>`
    const dismissAndCrossParent = `
      <style>
        .rm:has(input:checked) { display: none; }
        body:has(#tab2:checked) .panel-item { display: none; }
      </style>
      <div class="dismiss">
        <label class="rm"><input type="checkbox" />Remove tag</label>
      </div>
      <div class="tabs">
        <label><input id="tab1" type="radio" name="t" checked />First</label>
        <label><input id="tab2" type="radio" name="t" />Second</label>
      </div>
      <div class="panel">
        <label class="panel-item"><input type="checkbox" />Hidden on tab switch</label>
      </div>`
    const optedOutRow = `
      <style>
        .pick:has(input:checked)::before { content: ''; display: inline-block; width: 16px; height: 8px; }
      </style>
      <div class="row" data-width-changes="the specimen shows growing chips on purpose">
        <label class="pick"><input type="radio" name="c" checked />One</label>
        <label class="pick"><input type="radio" name="c" />Two</label>
      </div>`

    // Act
    await page.setContent(shiftingRow)
    const shifting = await readChipShiftsIn(page)
    await page.setContent(steadyRow)
    const steady = await readChipShiftsIn(page)
    await page.setContent(dismissAndCrossParent)
    const dismissAndCross = await readChipShiftsIn(page)
    await page.setContent(optedOutRow)
    const optedOut = await readChipShiftsIn(page)

    // Assert
    expect(shifting).toEqual([
      expect.stringMatching(/^choosing "Beta" in div\.row moved "Alpha"/u),
    ])
    expect(steady).toEqual([])
    expect(dismissAndCross).toEqual([])
    expect(optedOut).toEqual([])
  },
)
