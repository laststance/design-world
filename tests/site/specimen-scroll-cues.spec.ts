import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { fromPage } from './scroll-cues.ts'

/**
 * A scroll area of a specimen shows that more lies beyond its edge (`DESIGN.md`, "Specimens: feedback, motion and
 * states", the rule "A scroll area shows that more lies beyond its edge"). A phone draws no scroll bar until the reader
 * scrolls, so a table that ends flush at a column, a box that shows three whole rows and a code block that stops mid-line
 * say nothing of what is past them (the visual scan of production, finding `v1-scan-S04-11` and issue #249: 24 regions
 * of 573 variants at 390px, none with a sign of the kind that the blame view gives). This file opens every specimen page as
 * a phone, in the stage's window of 342px and in a phone's of 390px, and fails on a scroll area with no sign.
 */

/** The widths a specimen is read at as a phone: the stage's window and a phone's own. */
const WIDTHS_PX = [342, 390]

/** The time a test that opens a part of the specimens' pages allows for each page: its load, its island and two reads. */
const MS_PER_PAGE = 10_000

/** The specimens' pages, from the build's own files, so that a specimen is under the rule from the build that first writes it. */
const SPECIMEN_ADDRESSES = withOpenStates(
  builtAddresses('.html').filter((address) =>
    address.startsWith('/specimens/'),
  ),
)

/**
 * Opens a specimen's page and waits until it is whole: its island runs, the page says so, and the faces it asks for have
 * loaded.
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// A phone: a window with a touch screen, which draws no scroll bar until it is scrolled
test.describe('in a phone window', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  // Each part of ten pages gets a test of its own
  for (const part of pagesInParts(SPECIMEN_ADDRESSES)) {
    test(
      `every scroll area of the specimens ${part.name} shows that more lies beyond its edge at 342 and 390px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(MS_PER_PAGE * part.addresses.length)
        const found: string[] = []

        // Act
        // Each page, at each width: the scroll areas that give no sign
        for (const address of part.addresses) {
          await openWhole(page, address)
          // Each width in turn, on the page that is open
          for (const widthPx of WIDTHS_PX) {
            await page.setViewportSize({ width: widthPx, height: 844 })
            found.push(
              ...(await fromPage(page)).map(
                (line) => `${address} at ${String(widthPx)}px: ${line}`,
              ),
            )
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
})

// The read is tried here on a page that is wrong in one way each, so that a read that finds nothing can be told from a page
// that has nothing to find
test(
  'the scroll-cue read names a table that ends flush at a column, a box that shows whole rows, a block of prose text cut through its lines and a code block with no fade, and passes a half-seen row, a scroll shadow, a box that says on purpose that it shows none, a fade over the edge and a mask',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 900 })
    const column = 'box-sizing: border-box; width: 100px; padding: 8px'
    const table = (columns: number): string =>
      `<table style="border-collapse: collapse; width: ${String(columns * 100)}px"><tr>${Array.from({ length: columns }, () => `<td style="${column}">Col</td>`).join('')}</tr></table>`
    const rows = (count: number): string =>
      Array.from(
        { length: count },
        () => '<p style="margin: 0; height: 40px">A row</p>',
      ).join('')
    const prose =
      '<div><p style="margin: 0 0 8px; font: 14px/1.6 sans-serif">Some cookies are needed to keep your basket while you browse the shop and compare loaves.</p><p style="margin: 0; font: 14px/1.6 sans-serif">The cookie policy lists every cookie, what it is for and how long it stays on the device.</p></div>'
    const code =
      '<pre style="margin: 0; width: 700px">const wide = "a line of code that runs past the box"</pre>'
    await page.setContent(`
      <div id="flush" tabindex="0" style="width: 300px; overflow-x: auto">${table(6)}</div>
      <div id="cut-column" tabindex="0" style="width: 350px; overflow-x: auto">${table(6)}</div>
      <div id="whole-rows" tabindex="0" style="height: 120px; overflow-y: auto">${rows(6)}</div>
      <div id="half-row" tabindex="0" style="height: 140px; overflow-y: auto">${rows(6)}</div>
      <div id="prose" tabindex="0" style="width: 240px; height: 80px; overflow-y: auto">${prose}</div>
      <div id="sticky-prose" tabindex="0" style="width: 240px; height: 140px; overflow-y: auto">${prose}<div style="position: sticky; bottom: 0; height: 60px; background: #eee">Accept</div></div>
      <div id="code" tabindex="0" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="faded" style="position: relative"><div tabindex="0" style="width: 300px; overflow-x: auto">${code}</div><span aria-hidden="true" style="position: absolute; top: 0; left: 260px; width: 40px; height: 100%; pointer-events: none; background: linear-gradient(to left, #000, transparent)"></span></div>
      <div id="shadow" tabindex="0" style="width: 300px; overflow-x: auto; background: linear-gradient(to right, #000 40%, rgb(0 0 0 / 0)) 0 0 / 28px 100% no-repeat local, #000">${code}</div>
      <div id="bare" data-no-scroll-cue="the box with its bar hidden is the bad example" tabindex="0" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="bare-no-reason" data-no-scroll-cue="because" tabindex="0" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="masked" tabindex="0" style="width: 300px; overflow-x: auto; mask-image: linear-gradient(to right, #000 80%, transparent)">${code}</div>
      <div id="picture" aria-hidden="true" style="width: 300px; overflow-x: auto">${code}</div>
    `)

    // Act
    const found = await fromPage(page)

    // Assert
    expect(found).toEqual([
      'div#flush scrolls sideways and shows no sign of more',
      'div#whole-rows scrolls downwards and shows no sign of more',
      'div#prose scrolls downwards and shows no sign of more',
      'div#sticky-prose scrolls downwards and shows no sign of more',
      'div#code scrolls sideways and shows no sign of more',
      'div#bare-no-reason scrolls sideways and shows no sign of more',
    ])
  },
)

test('the table Scrolling sample actually scrolls sideways at 342, 390, 768 and 1280px and answers the arrow keys', async ({
  page,
}) => {
  // Arrange
  await openWhole(page, '/specimens/table--states')
  const region = page.getByRole('region', {
    name: 'Files table, scrolls sideways',
  })
  const overflows: boolean[] = []

  // Act
  // Each width: the table is wider than its scrolling region
  for (const width of [342, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    overflows.push(
      await region.evaluate(
        (element) => element.scrollWidth > element.clientWidth + 1,
      ),
    )
  }
  await region.focus()
  await page.keyboard.press('ArrowRight')

  // Assert
  expect(overflows).toEqual([true, true, true, true])
  await expect
    .poll(async () => region.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0)
})

test('the three-column cookie bar shows a scroll shadow over its scrolling prose in the 342 by 576 stage and keeps its buttons in view', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 342, height: 576 })
  await openWhole(page, '/specimens/cookie-consent-banner--three-column-bar')

  // Act
  const problems = await fromPage(page)
  const acceptBox = await page
    .getByRole('button', { name: 'Accept all' })
    .boundingBox()

  // Assert
  expect(problems).toEqual([])
  expect(acceptBox).not.toBeNull()
  expect((acceptBox?.y ?? 0) + (acceptBox?.height ?? 0)).toBeLessThanOrEqual(
    576,
  )
})
