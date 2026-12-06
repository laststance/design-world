import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * What a specimen shows on arrival covers none of what the page tells (the visual scan of production, findings
 * `v1-scan-P01-2` and `v1-scan-P03-4`): the donut chart's palette menu lay over the whole ring and the legend of a phone's
 * stage, and the inline autocomplete's completion list lay over the States key under its field.
 */

/** The windows a page is read in: the stage's phone, a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/**
 * Opens a specimen page and waits until its island has run and its faces are in.
 *
 * @param page - The browser's page.
 * @param address - The specimen's address, with the state it starts in.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// Each window in turn, in every project
for (const size of WINDOWS) {
  test(`the donut chart arrives with its palette menu shut and the whole chart in view, and the address asks for the open menu, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)
    const address = '/specimens/donut-chart--palette-menu-with-ramps'

    // Act
    await openSpecimen(page, address)
    const menusOnArrival = await page.getByRole('menu').count()
    const legendRow = page.getByRole('listitem').filter({ hasText: 'Billing' })
    const isLegendOnTop = await legendRow.evaluate((row) => {
      const box = row.getBoundingClientRect()
      const top = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return top !== null && row.contains(top)
    })
    await openSpecimen(page, `${address}?state=open`)
    const menusAsked = await page.getByRole('menu').count()

    // Assert
    expect(menusOnArrival).toBe(0)
    expect(isLegendOnTop).toBe(true)
    expect(menusAsked).toBe(1)
  })

  test(`the inline autocomplete arrives with its list open and the States key wholly under it, at ${String(size.width)}px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)

    // Act
    await openSpecimen(
      page,
      '/specimens/inline-autocomplete--completion-list-caret',
    )
    const list = await page
      .getByRole('listbox', { name: 'Completions' })
      .boundingBox()
    const key = await page
      .getByRole('heading', { name: 'States', exact: true })
      .boundingBox()
    const rows = await page.getByRole('option').count()

    // Assert
    expect(rows).toBe(8)
    expect((list?.y ?? 0) + (list?.height ?? 0)).toBeLessThanOrEqual(
      key?.y ?? 0,
    )
  })
}
