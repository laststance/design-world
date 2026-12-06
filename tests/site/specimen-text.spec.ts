import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'
import { fromPage } from './specimen-text.ts'

/**
 * The smallest size of text that a reader of a specimen is meant to read: the label step of the site's type scale
 * (`DESIGN.md`, "Type": nothing goes below 13px).
 */
const TEXT_FLOOR_PX = 13

/** The widths a specimen is read at: the stage's narrowest window, a phone, a tablet and a laptop. */
const WIDTHS_PX = [342, 390, 768, 1280]

/** The time a test that opens a part of the specimens' pages allows for each page: its load, its island and four reads. */
const MS_PER_PAGE = 8_000

/** The specimens' pages: bare documents of a fake application, without the site's top bar. */
const SPECIMEN_PAGE = /^\/specimens\//u

/**
 * Opens a specimen's page and waits until it is whole: its island runs, the page says so, and the faces it asks for have
 * loaded (a word measured in a fallback face would be the wrong text).
 *
 * @param page - The browser's page.
 * @param address - The address to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Sets the window to a width and waits for two frames, so that a page that lays itself out by its width (a container
 * query, a script that reads the window) has done so before the text is read.
 *
 * @param page - The browser's page, with a specimen on it.
 * @param widthPx - The window's width.
 */
async function resizeTo(page: Page, widthPx: number): Promise<void> {
  await page.setViewportSize({ width: widthPx, height: 844 })
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

// Every specimen's page, in parts of ten, each a test of its own so that the part that fails names itself. The pages come
// from the build's own files, so a specimen is under the rule from the build that first writes it.
const SPECIMEN_ADDRESSES = withOpenStates(
  builtAddresses('.html').filter((address) => SPECIMEN_PAGE.test(address)),
)

// Each part of ten pages gets a test of its own
for (const part of pagesInParts(SPECIMEN_ADDRESSES)) {
  test(
    `no text of the specimens ${part.name} is drawn under 13px at 342, 390, 768 and 1280px`,
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      // The test opens each page of its part once and reads it four times, so the time it has grows with the part
      test.setTimeout(MS_PER_PAGE * part.addresses.length)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const small: string[] = []

      // Act
      // Each page, at each width: the text that a reader sees, drawn under the floor
      for (const address of part.addresses) {
        await openWhole(page, address)
        // Each width in turn, on the page that is open
        for (const widthPx of WIDTHS_PX) {
          await resizeTo(page, widthPx)
          const found = await fromPage(page, TEXT_FLOOR_PX)
          small.push(
            ...found.map(
              (line) => `${address} at ${String(widthPx)}px: ${line}`,
            ),
          )
        }
      }

      // Assert
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('small text', { body: small.join('\n') })
      expect(small).toEqual([])
    },
  )
}

test(
  'the read of small text reports a 12px paragraph, text of an SVG drawn at half its size, text of a picture hidden from the tree and text under a transform or a scale, and passes 13px, the give of a press, hidden text and a picture that says why its text is small',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setContent(`
      <style>
        body { margin: 24px; font: 16px sans-serif; }
        .clipped { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); font-size: 9px; }
      </style>
      <p style="font-size: 13px">Thirteen pixels is the floor.</p>
      <p style="font-size: 12px">Twelve pixels is under it.</p>
      <div aria-hidden="true"><span style="font-size: 11px">A picture hidden from the tree is read all the same.</span></div>
      <svg viewBox="0 0 200 50" width="100" height="25"><text x="0" y="20" font-size="14">Half size</text></svg>
      <svg viewBox="0 0 100 50" width="200" height="100"><text x="0" y="20" font-size="14">Double size</text></svg>
      <div style="transform: scale(0.5); transform-origin: top left"><span>Sixteen pixels drawn at half</span></div>
      <div style="scale: 0.5; transform-origin: top left"><span>Scaled by the property</span></div>
      <p style="font-size: 13px; scale: 0.96; transform-origin: top left">A pinned press's give.</p>
      <p style="font-size: 16px; scale: 0.75; transform-origin: top left">A floating label shrunk to a size.</p>
      <p style="font-size: 9px; display: none">Removed from the page.</p>
      <p style="font-size: 9px; visibility: hidden">Hidden but in its place.</p>
      <p class="clipped">Only for a screen reader.</p>
      <div data-small-text="a wireframe of a page, drawn small to show where its parts stand"><p style="font-size: 8px">A wireframe's line.</p></div>
      <div data-small-text="tiny"><p style="font-size: 8px">A reason that is no reason.</p></div>
    `)

    // Act
    const found = await fromPage(page, TEXT_FLOOR_PX)

    // Assert
    expect(found).toEqual([
      '12px "Twelve pixels is under i" in <p>',
      '11px "A picture hidden from th" in <span>',
      '7px "Half size" in <text>',
      '8px "Sixteen pixels drawn at " in <span>',
      '8px "Scaled by the property" in <span>',
      '12px "A floating label shrunk " in <p>',
      '"A reason that is no reas" in <p> is small on purpose (data-small-text) but gives no reason of 20 characters or more',
    ])
  },
)
