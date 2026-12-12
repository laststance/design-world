import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  builtAddresses,
  pagesDealtOut,
  pagesInParts,
  withOpenStates,
} from './built-pages.ts'
import { fromPage } from './scroll-cues.ts'

/**
 * A scroll area of a specimen shows that more lies beyond its edge (`DESIGN.md`, "Specimens: feedback, motion and
 * states", the rule "A scroll area shows that more lies beyond its edge"). A phone draws no scroll bar until the reader
 * scrolls, so a table that ends flush at a column, a box that shows three whole rows and a code block that stops mid-line
 * say nothing of what is past them (the visual scan of production, finding `v1-scan-S04-11` and issue #249: 24 regions
 * of 573 variants at 390px, none with a sign of the kind that the blame view gives). This file opens every specimen page as
 * a phone, in the stage's window of 342px and in a phone's of 390px, and fails on a scroll area with no sign.
 */

/**
 * The windows a specimen is read in as a phone: the stage's window on a 390px phone (342 by 576px, the window the stage
 * gives a specimen, where a popover placed by its bar has the least room) and a phone's own.
 */
const PHONE_WINDOWS = [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
] as const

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

/**
 * Waits until the page has answered a change of its window: its ResizeObservers have run, in the first frame after the
 * change, and so has the work they queued. A specimen that places a part by the window's size measures the window by a
 * ResizeObserver and lays the part out again in a task of its own after it: the bottom sheet (Base UI's drawer) takes its
 * height for the new window only then, and a read made at once found it at the height of the window before, its body a
 * strip 24px tall scrolled past its foot (#852). The page's own observers were made before this one, so they run first in
 * that frame, and a message posted after them comes after the task each of them posted.
 *
 * Called by the tests of this file after each change of the window that a read follows.
 *
 * @param page - The browser's page, its window just changed.
 * @returns Once the page has laid itself out for its new window.
 *
 * @example
 * ```ts
 * await page.setViewportSize({ width: 342, height: 576 })
 * await waitForWindowAnswer(page)
 * ```
 */
async function waitForWindowAnswer(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        const observer = new ResizeObserver(() => {
          observer.disconnect()
          const channel = new MessageChannel()
          channel.port1.onmessage = (): void => {
            channel.port1.close()
            resolve()
          }
          channel.port2.postMessage(null)
        })
        observer.observe(document.documentElement)
      }),
  )
}

// A phone: a window with a touch screen, which draws no scroll bar until it is scrolled
test.describe('in a phone window', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    // The read judges a page at rest: a sheet or a panel that slides in on arrival is read where it stops
    reducedMotion: 'reduce',
  })

  // Each part of ten pages gets a test of its own
  for (const part of pagesInParts(SPECIMEN_ADDRESSES)) {
    test(
      `every scroll area of the specimens ${part.name} shows that more lies beyond its edge at 342 by 576 and 390 by 844px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(MS_PER_PAGE * part.addresses.length)
        const found: string[] = []

        // Act
        // Each page, at each width: the scroll areas that give no sign
        for (const address of part.addresses) {
          await openWhole(page, address)
          // Each window in turn, on the page that is open, once the page has laid itself out for it
          for (const window of PHONE_WINDOWS) {
            await page.setViewportSize(window)
            await waitForWindowAnswer(page)
            found.push(
              ...(await fromPage(page)).map(
                (line) =>
                  `${address} at ${String(window.width)} by ${String(window.height)}px: ${line}`,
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

  // protects=the bottom sheets' facts say that more lies below wherever the sheet rests (#852: at its peek height the
  // standard sheet's facts scrolled a strip 24px tall with no sign, and at its half height a row cut by the edge was a
  // sign only while the sheet stood at the height of the window before); fails_when=the body of a sheet scrolls with no
  // fade, shadow or mask at peek, half or full height; no_claim=the sheet while a drag moves it
  test(
    'the bottom sheets’ facts show that more lies below at peek, half and full height, in the stage’s phone window and on a phone',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      const sheets = [
        {
          address: '/specimens/bottom-sheet--standard',
          heights: ['full', 'half', 'peek'],
        },
        {
          address: '/specimens/bottom-sheet--modal?state=open',
          heights: ['full', 'half'],
        },
      ] as const
      test.setTimeout(MS_PER_PAGE * sheets.length * PHONE_WINDOWS.length)
      const found: string[] = []

      // Act
      // Each window in turn
      for (const window of PHONE_WINDOWS) {
        // Each sheet opened at its half height and laid out for the window: it is moved up to its full height and down
        for (const sheet of sheets) {
          const where = `${sheet.address} at ${String(window.width)} by ${String(window.height)}px`
          await openWhole(page, sheet.address)
          await page.setViewportSize(window)
          await waitForWindowAnswer(page)
          // Each height the sheet's Expand button and its arrows take it to, read once the sheet rests there
          for (const height of sheet.heights) {
            // Up to the full height, then down one height at a time
            await page
              .getByRole('button', { name: /^(?:Expand|Collapse) sheet$/u })
              .press(height === 'full' ? 'ArrowUp' : 'ArrowDown')
            await expect(
              page.getByText(`The sheet rests at ${height} height.`),
            ).toBeVisible()
            found.push(
              ...(await fromPage(page)).map(
                (line) => `${where}, ${height} height: ${line}`,
              ),
            )
          }
        }
      }

      // Assert
      expect(found).toEqual([])
    },
  )
})

/**
 * The window the stage gives most specimens on a laptop: 1024 by 576px, drawn smaller to fit the stage. A desktop's
 * overlay scroll bars draw no bar at rest either, so an area there says by itself that it holds more (#593).
 */
const STAGE_WINDOW = { width: 1024, height: 576 } as const

/** The time a test of the stage's window allows for each page: its load, its island and one read. */
const MS_PER_STAGE_PAGE = 8_000

// The stage's window on a laptop, with a mouse: the pages are dealt out to the parts one by one, so that no part is a
// run of one heavy entry's pages
test.describe("in the stage's window on a laptop", () => {
  test.use({ viewport: STAGE_WINDOW, reducedMotion: 'reduce' })

  // Each part gets a test of its own
  for (const part of pagesDealtOut(SPECIMEN_ADDRESSES)) {
    test(
      `every scroll area of the specimens ${part.name} shows that more lies beyond its edge at 1024 by 576px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(MS_PER_STAGE_PAGE * part.addresses.length)
        const found: string[] = []

        // Act
        // Each page: the scroll areas that give no sign
        for (const address of part.addresses) {
          await openWhole(page, address)
          found.push(
            ...(await fromPage(page)).map(
              (line) => `${address} at 1024 by 576px: ${line}`,
            ),
          )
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
  'the scroll-cue read names a table that ends flush at a column, a column whose blank end alone the edge cuts, a box that shows whole rows, a block of prose text cut through its lines, a code block with no fade, a diff line whose ground runs to the end, a popover that arrives closed with whole rows, a row cut by the edge of a box placed by an anchor and a row cut by the edge of the body of a sheet, and passes a column cut through its ground, a half-seen row, a box that scrolls a sliver, a scroll shadow, a box that says on purpose that it shows none, a fade over the edge and a mask, and closes the popovers again',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 900 })
    const column = 'box-sizing: border-box; width: 100px; padding: 8px'
    const table = (columns: number, cell = column): string =>
      `<table style="border-collapse: collapse; width: ${String(columns * 100)}px"><tr>${Array.from({ length: columns }, () => `<td style="${cell}">Col</td>`).join('')}</tr></table>`
    const rows = (count: number): string =>
      Array.from(
        { length: count },
        () =>
          '<p style="margin: 0; height: 40px; font: 16px/20px sans-serif">A row</p>',
      ).join('')
    const prose =
      '<div><p style="margin: 0 0 8px; font: 14px/1.6 sans-serif">Some cookies are needed to keep your basket while you browse the shop and compare loaves.</p><p style="margin: 0; font: 14px/1.6 sans-serif">The cookie policy lists every cookie, what it is for and how long it stays on the device.</p></div>'
    const code =
      '<pre style="margin: 0; width: 700px">const wide = "a line of code that runs past the box"</pre>'
    const diffLine =
      '<div style="display: flex; width: 640px"><span style="flex: none; width: 60px">12</span><span style="flex: none; width: 580px; background: #301; font-family: monospace; white-space: nowrap">const grown = base * attempt * attempt</span></div>'
    await page.setContent(`
      <div id="flush" tabindex="0" style="width: 300px; overflow-x: auto">${table(6)}</div>
      <div id="blank-end" tabindex="0" style="width: 350px; overflow-x: auto">${table(6)}</div>
      <div id="cut-column" tabindex="0" style="width: 350px; overflow-x: auto">${table(6, `${column}; background: #222`)}</div>
      <div id="whole-rows" tabindex="0" style="height: 120px; overflow-y: auto">${rows(6)}</div>
      <div id="half-row" tabindex="0" style="height: 128px; overflow-y: auto">${rows(6)}</div>
      <div id="sliver" tabindex="0" style="height: 40px; overflow-y: auto"><p style="margin: 0; height: 44px">A row and a sliver</p></div>
      <div id="prose" tabindex="0" style="width: 240px; height: 80px; overflow-y: auto">${prose}</div>
      <div id="sticky-prose" tabindex="0" style="width: 240px; height: 140px; overflow-y: auto">${prose}<div style="position: sticky; bottom: 0; height: 60px; background: #eee">Accept</div></div>
      <div id="code" tabindex="0" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="band" tabindex="0" style="width: 300px; overflow-x: auto">${diffLine}</div>
      <div id="faded" style="position: relative"><div tabindex="0" style="width: 300px; overflow-x: auto">${code}</div><span aria-hidden="true" style="position: absolute; top: 0; left: 260px; width: 40px; height: 100%; pointer-events: none; background: linear-gradient(to left, #000, transparent)"></span></div>
      <div id="shadow" tabindex="0" style="width: 300px; overflow-x: auto; background: linear-gradient(to right, #000 40%, rgb(0 0 0 / 0)) 0 0 / 28px 100% no-repeat local, #000">${code}</div>
      <div id="bare" data-no-scroll-cue="the box with its bar hidden is the bad example" tabindex="0" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="bare-no-reason" data-no-scroll-cue="because" tabindex="0" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="masked" tabindex="0" style="width: 300px; overflow-x: auto; mask-image: linear-gradient(to right, #000 80%, transparent)">${code}</div>
      <div id="picture" aria-hidden="true" style="width: 300px; overflow-x: auto">${code}</div>
      <div id="closed-popover" popover="auto" style="margin: 0; padding: 0; border: 0"><div id="popover-rows" tabindex="0" style="height: 120px; overflow-y: auto">${rows(6)}</div></div>
      <div style="anchor-name: --proof-bar; width: 200px; height: 40px; margin-top: 300px">Bar</div>
      <div id="anchored" popover="manual" style="position-anchor: --proof-bar; position-area: top; inset: auto; width: 300px; height: 128px; margin: 0; padding: 0; border: 0; overflow-y: auto">${rows(6)}</div>
      <div style="--drawer-snap-point-offset: 120px"><div id="sheet-body" tabindex="0" style="height: 128px; overflow-y: auto">${rows(6)}</div></div>
    `)

    // Act
    const found = await fromPage(page)
    const openPopovers = await page.evaluate(
      () => document.querySelectorAll(':popover-open').length,
    )

    // Assert
    expect(found).toEqual([
      'div#flush scrolls sideways and shows no sign of more',
      'div#blank-end scrolls sideways and shows no sign of more',
      'div#whole-rows scrolls downwards and shows no sign of more',
      'div#prose scrolls downwards and shows no sign of more',
      'div#sticky-prose scrolls downwards and shows no sign of more',
      'div#code scrolls sideways and shows no sign of more',
      'div#band scrolls sideways and shows no sign of more',
      'div#bare-no-reason scrolls sideways and shows no sign of more',
      'div#sheet-body scrolls downwards and shows no sign of more',
      'div#popover-rows scrolls downwards and shows no sign of more',
      'div#anchored scrolls downwards and shows no sign of more',
    ])
    // The popovers are closed again, as they arrived
    expect(openPopovers).toBe(0)
  },
)

// protects=the open Edit menu says that it scrolls where the stage's phone window leaves it less room than its rows (#845:
// it ended through the words of its last row, "Text size", at the stage's foot); fails_when=the menu, placed by its
// trigger, scrolls with no fade, shadow or mask; no_claim=the menu at rest, which the sweep reads
test('the open Edit menu shows that more lies below it in the stage’s phone window and on a phone', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 342, height: 576 })
  await openWhole(page, '/specimens/menu--edit?state=open')
  const found: string[] = []

  // Act
  // The stage's window, then a phone's own
  for (const window of [
    { width: 342, height: 576 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(window)
    await waitForWindowAnswer(page)
    found.push(...(await fromPage(page)))
  }

  // Assert
  await expect(page.getByRole('menu')).toBeVisible()
  expect(found).toEqual([])
})

/**
 * Says how far the item a key moved to stands above the foot of its list: the room the list's foot fade must leave it.
 *
 * @param page - The browser's page.
 * @param itemSelector - The item the keys moved to.
 * @param listSelector - The list that scrolls.
 * @returns The distance in whole px from the item's bottom to the list's bottom.
 */
async function roomUnderItem(
  page: Page,
  itemSelector: string,
  listSelector: string,
): Promise<number> {
  return page.evaluate(
    ([item, list]) => {
      const itemBox = document.querySelector(item)?.getBoundingClientRect()
      const listElement = document.querySelector(list)
      // Both are on the page once the keys have moved
      if (itemBox === undefined || listElement === null) {
        return Number.NaN
      }
      const listBottom =
        listElement.getBoundingClientRect().top +
        listElement.clientTop +
        listElement.clientHeight
      return Math.round(listBottom - itemBox.bottom)
    },
    [itemSelector, listSelector] as const,
  )
}

// protects=the item the keys move to stands clear of its list's foot fade, its ring and its mark whole (the review of the
// slice's fades: the vertical tabs and the upward combobox brought the item to their foot, under the 32px fade);
// fails_when=a list that reveals the keyed item lines its foot up with the list's foot; no_claim=an item a pointer
// presses or hovers, which must not scroll under the pointer
test('the tab and the row the arrow keys move to stand clear of their list’s foot fade', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openWhole(page, '/specimens/tabs--scrollable')
  const rooms: number[] = []

  // Act
  const verticalList = '[role="tablist"][aria-orientation="vertical"]'
  await page.locator(`${verticalList} [role="tab"]`).first().focus()
  // Each tab down the column, by the arrow key
  for (let press = 0; press < 6; press += 1) {
    await page.keyboard.press('ArrowDown')
    rooms.push(
      await roomUnderItem(
        page,
        `${verticalList} [role="tab"]:focus`,
        verticalList,
      ),
    )
  }
  await openWhole(page, '/specimens/combobox--upward-list-add-chip')
  await page.getByPlaceholder('pad, gap, fade').fill('pad')
  // Each row up and down the open list, by the arrow keys
  for (const key of [
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
    'ArrowDown',
  ]) {
    await page.keyboard.press(key)
    rooms.push(
      await roomUnderItem(
        page,
        '[role="option"][aria-selected="true"]',
        '[role="listbox"]',
      ),
    )
  }

  // Assert
  expect(rooms.filter((room) => !(room >= 32))).toEqual([])
})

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
