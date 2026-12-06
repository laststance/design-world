import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { fromPage } from './arrival-layers.ts'
import { builtAddresses, pagesInParts } from './built-pages.ts'

/**
 * What a specimen shows on arrival covers none of what the page tells (the visual scan of production, findings
 * `v1-scan-P01-2` and `v1-scan-P03-4`): the donut chart's palette menu lay over the whole ring and the legend of a phone's
 * stage, and the inline autocomplete's completion list lay over the States key under its field. Round 2 of the scan found
 * the same in a modal, a panel, a tip and a list of results (`v1-scan-S01-11`, `v1-scan-S02-3`, `v1-scan-S04-1`), so every
 * specimen page is read, in each window, for an open layer over the page's own words, controls and figures.
 */

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load in each of four windows. */
const MS_PER_PAGE = 40_000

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

// Every specimen page in each window, in parts of ten, each a test of its own so that the part that fails names itself
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `no menu, dialog, list or tip arrives open over the words, controls or figures of the page, unless it is the entry itself (${part.name})`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        // Each window opens the page afresh: a layer that opens on arrival is read where the window put it
        for (const size of WINDOWS) {
          await page.setViewportSize(size)
          await openSpecimen(page, address)
          found.push(
            ...(await fromPage(page)).map(
              (line) => `${address} at ${String(size.width)}px: ${line}`,
            ),
          )
        }
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

// The read is tried here on pages that are wrong in one way each, so that a read that finds nothing can be told from a page
// that has nothing to find

/** A page with a line of words and a control, and a layer of the given kind lying over them. */
function pageWithLayer(layer: string): string {
  return `<!doctype html><body style="margin: 0; font: 16px sans-serif"><main><h1 style="margin: 24px">Notes</h1><p style="margin: 24px">Press an opener.</p><button style="margin: 24px">Sync notes</button></main>${layer}</body>`
}

test(
  'the arrival read names the words and the control that an open menu, an open dialog and an open tip lie over, and passes the same layers when they say they are the entry, when they stand in the flow and when they are a picture',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    const over =
      'position: fixed; top: 20px; left: 10px; width: 300px; height: 200px; background: #333; color: #eee'
    const layers = {
      menu: `<div role="menu" style="${over}">Cut</div>`,
      dialog: `<div role="alertdialog" style="${over}">Discard this draft?</div>`,
      tip: `<span id="tip" style="${over}">A tip</span>`,
      byDesign: `<div role="menu" data-covers-by-design="the entry is the menu itself" style="${over}">Cut</div>`,
      inFlow: `<div role="listbox" style="height: 40px">Choices</div>`,
      picture: `<div aria-hidden="true"><div role="menu" style="${over}">Cut</div></div>`,
    }
    const found: Record<string, string[]> = {}

    // Act
    // Each page is read as it arrives
    for (const [name, layer] of Object.entries(layers)) {
      await page.setViewportSize({ width: 390, height: 600 })
      await page.setContent(
        name === 'tip'
          ? pageWithLayer(layer).replace(
              '<button',
              '<button aria-expanded="true" aria-controls="tip"',
            )
          : pageWithLayer(layer),
      )
      found[name] = await fromPage(page)
    }

    // Assert
    expect(found).toEqual({
      menu: [
        'div[menu] covers 3: h1 "Notes", p "Press an opener.", button "Sync notes"',
      ],
      dialog: [
        'div[alertdialog] covers 3: h1 "Notes", p "Press an opener.", button "Sync notes"',
      ],
      tip: [
        'span[tip] covers 3: h1 "Notes", p "Press an opener.", button "Sync notes"',
      ],
      byDesign: [],
      inFlow: [],
      picture: [],
    })
  },
)
