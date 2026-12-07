import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts } from './built-pages.ts'
import {
  readDisclosureFaults,
  readShapeFaults,
  shapesFromPage,
} from './specimen-shapes.ts'

/**
 * The shapes of a specimen (`DESIGN.md`, "Sizes, states and words in a specimen", the rules "A box inside a rounded box
 * takes the outer radius minus the distance between their edges" and "A disclosure shows whether it is open or closed by a
 * drawn marker"). This file opens every specimen page at 342, 390, 768 and 1280px and fails on a surface that is as round
 * as, or rounder than, the surface that holds it (or rounder than the holder's radius less the gap, where the gap is
 * narrower than that radius), and on a `summary` that draws no marker, draws a character, draws the same marker open and
 * closed, or eases its marker under a reader's reduced-motion setting (the reviews of #218, #264 and #272).
 */

/** The specimens' pages, from the review build's own files, so that a specimen is under the rules from the build that first writes it. */
const SPECIMEN_PAGES = builtAddresses('.html').filter((address) =>
  address.startsWith('/specimens/'),
)

/** The time a test that opens a part of the specimens allows for each page: its load, and its reads at four widths. */
const MS_PER_PAGE = 20_000

/** The time a specimen has to start running: its script comes from the build, and a loaded machine is slow to run it. */
const SPECIMEN_READY_MS = 15_000

/** The widths the specimens are read at: the stage's phone width, a phone's, a tablet's and a laptop's. */
const WIDTHS_PX: readonly number[] = [342, 390, 768, 1280]

/** The height of every window: tall enough for a phone held upright. */
const WINDOW_HEIGHT_PX = 844

/**
 * Opens a specimen page and reads it with one of the reads at each width.
 *
 * @param page - The browser's page.
 * @param address - The specimen's page, from the build's own files.
 * @param read - What to read at each width: {@link readShapeFaults} or {@link readDisclosureFaults}.
 * @param countOf - How many things a reading looked at: its surfaces compared, or its summaries read.
 * @returns How many things the read looked at in all, and one line for each fault, with the address and the width.
 */
async function readSpecimen<Reading extends { readonly faults: string[] }>(
  page: Page,
  address: string,
  read: () => Reading,
  countOf: (reading: Reading) => number,
): Promise<{ looked: number; faults: string[] }> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute(
    'data-specimen-ready',
    '',
    { timeout: SPECIMEN_READY_MS },
  )
  let looked = 0
  const faults: string[] = []
  // Each width: the window is resized and the page lays out again
  for (const width of WIDTHS_PX) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    // Two frames, so that a container query and a grid have settled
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
    const reading = await shapesFromPage(page, read)
    looked += countOf(reading)
    faults.push(
      ...reading.faults.map(
        (fault) => `${address} at ${String(width)}px: ${fault}`,
      ),
    )
  }
  return { looked, faults }
}

// One test for each part of the specimens, so that the parts run side by side
for (const part of pagesInParts(SPECIMEN_PAGES)) {
  test(
    `no surface of a specimen is as round as the surface that holds it, or off the concentric corner of a narrow gap, at 342, 390, 768 and 1280 px (${part.name})`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      test.setTimeout(part.addresses.length * MS_PER_PAGE)
      const found: string[] = []
      let compared = 0

      // Act
      for (const address of part.addresses) {
        const reading = await readSpecimen(
          page,
          address,
          readShapeFaults,
          ({ compared: surfaces }) => surfaces,
        )
        compared += reading.looked
        found.push(...reading.faults)
      }

      // Assert
      expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
      // A read that compared nothing would pass on a build whose surfaces it cannot see
      expect(compared).toBeGreaterThan(0)
      // The full list is kept with the run, since an assertion's own message is cut short
      await test.info().attach('problems', { body: found.join('\n') })
      expect(found).toEqual([])
    },
  )
}

// A window that asks for reduced motion, where an ease that stands outside `no-preference` shows
test.describe('in a window that asks for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  // One test for each part of the specimens, so that the parts run side by side
  for (const part of pagesInParts(SPECIMEN_PAGES)) {
    test(
      `every disclosure of a specimen draws a marker that differs open and closed, and eases it only where motion is welcome, at 342, 390, 768 and 1280 px (${part.name})`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        test.setTimeout(part.addresses.length * MS_PER_PAGE)
        const found: string[] = []

        // Act
        for (const address of part.addresses) {
          const reading = await readSpecimen(
            page,
            address,
            readDisclosureFaults,
            ({ shown }) => shown,
          )
          found.push(...reading.faults)
        }

        // Assert
        expect(SPECIMEN_PAGES.length).toBeGreaterThan(300)
        // The full list is kept with the run, since an assertion's own message is cut short
        await test.info().attach('problems', { body: found.join('\n') })
        expect(found).toEqual([])
      },
    )
  }
})

// The reads are tried here on pages that are wrong in one way each, so that a read that finds nothing can be told from a
// page that has nothing to find (as `specimen-fit.spec.ts` does for the fit)

/**
 * A holder drawn as a surface with a corner radius, a padding and a border of 1px, holding `inner`.
 *
 * @param radius - The holder's corner radius, in px.
 * @param padding - The holder's padding, in px.
 * @param inner - What the holder holds.
 * @returns The page, with no margin on the body.
 */
function holderOf(radius: number, padding: number, inner: string): string {
  return `<body style="margin: 0"><div class="holder" style="box-sizing: border-box; width: 300px; padding: ${String(padding)}px; border: 1px solid #888; border-radius: ${String(radius)}px; background: #141414">${inner}</div></body>`
}

/**
 * A held surface: an empty box with a ground and a corner radius.
 *
 * @param radius - The corner radius, as a CSS length.
 * @param extra - More style or attributes, written as the rest of the tag.
 * @returns The box's markup.
 */
function heldOf(radius: string, extra = ''): string {
  return `<div class="held" ${extra} style="height: 40px; border-radius: ${radius}; background: #333"></div>`
}

test(
  'the shape measure names a surface as round as its holder far from it, one rounder than its holder near it, one over the concentric corner of a narrow gap, one rounder than a holder it fills, one under the floor of 2px, one inside a box that keeps its own shape and one that says it keeps its own shape and gives no reason',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const pages = {
      // 12px in 12px with 24px of padding and 1px of border round it
      asRoundFarOff: holderOf(12, 24, heldOf('12px')),
      // 16px in 8px with 4px of padding and 1px of border
      rounderNear: holderOf(8, 4, heldOf('16px')),
      // The concentric corner of a 20px holder with 9px between the edges is 11px
      overTheConcentricCorner: holderOf(20, 8, heldOf('14px')),
      // A box that fills a 12px holder to its edge (no border, no padding) takes at most the holder's own 12px
      rounderThanWhatItFills: `<body style="margin: 0"><div class="holder" style="width: 300px; border-radius: 12px; background: #141414">${heldOf('16px')}</div></body>`,
      // A 6px holder with 5px between the edges: the concentric corner is 1px, which the floor makes 2px
      underTheFloor: holderOf(6, 4, heldOf('4px')),
      // A mark with no reason written in it exempts nothing
      ownShapeWithNoReason: holderOf(8, 4, heldOf('16px', 'data-own-shape=""')),
      // A device that keeps its own corner is not held to its holder, but what it holds is held to it
      insideAnOwnShape: holderOf(
        12,
        24,
        `<div class="device" data-own-shape="a phone's own corner, which belongs to the device" style="padding: 4px; border-radius: 20px; background: #222">${heldOf('18px')}</div>`,
      ),
    }

    // Act
    const readings: Record<string, unknown> = {}
    // Each page is read in turn
    for (const [name, html] of Object.entries(pages)) {
      await page.setContent(html)
      readings[name] = await shapesFromPage(page, readShapeFaults)
    }

    // Assert
    expect(readings).toEqual({
      asRoundFarOff: {
        compared: 1,
        faults: [
          'div.held (12px) in div.holder (12px), 25px in: takes under 12px',
        ],
      },
      rounderNear: {
        compared: 1,
        faults: [
          'div.held (16px) in div.holder (8px), 5px in: takes at most 3px',
        ],
      },
      overTheConcentricCorner: {
        compared: 1,
        faults: [
          'div.held (14px) in div.holder (20px), 9px in: takes at most 11px',
        ],
      },
      rounderThanWhatItFills: {
        compared: 1,
        faults: [
          'div.held (16px) in div.holder (12px), 0px in: takes at most 12px',
        ],
      },
      underTheFloor: {
        compared: 1,
        faults: [
          'div.held (4px) in div.holder (6px), 5px in: takes at most 2px',
        ],
      },
      ownShapeWithNoReason: {
        compared: 1,
        faults: [
          'div.held (16px) in div.holder (8px), 5px in: takes at most 3px',
        ],
      },
      insideAnOwnShape: {
        compared: 1,
        faults: [
          'div.held (18px) in div.device (20px), 4px in: takes at most 16px',
        ],
      },
    })
  },
)

test(
  "the shape measure passes a concentric corner, a smaller surface far from its holder, a capsule, a circle, a flush surface that fills the holder's corner, a box that lies outside its holder, a square holder, a surface with no fill or border and a box that says it keeps its own shape",
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    const pages = {
      // 20px holder, 8px padding and 1px of border: 11px is the concentric corner
      concentric: holderOf(20, 8, heldOf('11px')),
      smallerFarOff: holderOf(16, 24, heldOf('8px')),
      capsule: holderOf(20, 8, heldOf('999px')),
      circle: holderOf(
        20,
        8,
        '<div class="held" style="width: 40px; height: 40px; border-radius: 50%; background: #333"></div>',
      ),
      // A box that fills a 12px holder to its edge (no border, no padding) takes the holder's own 12px
      flush: `<body style="margin: 0"><div class="holder" style="width: 300px; border-radius: 12px; background: #141414">${heldOf('12px')}</div></body>`,
      // A badge on a corner stands partly outside its holder
      outside: holderOf(
        8,
        24,
        '<div class="held" style="position: relative; left: 290px; width: 40px; height: 40px; border-radius: 8px; background: #333"></div>',
      ),
      // The nearest holder with a rounded corner is the one above the square one
      squareHolder: holderOf(
        8,
        24,
        '<div class="square" style="padding: 24px; background: #222"><div class="held" style="height: 40px; border-radius: 6px; background: #333"></div></div>',
      ),
      noFill: holderOf(
        8,
        4,
        '<div class="held" style="height: 40px; border-radius: 16px"></div>',
      ),
      // A 6px holder with 5px between the edges: the concentric corner is 1px, which the floor makes 2px
      floorOfTwo: holderOf(6, 4, heldOf('2px')),
      ownShape: holderOf(
        8,
        4,
        heldOf(
          '16px',
          'data-own-shape="the bad example of a nested corner, drawn on purpose"',
        ),
      ),
    }

    // Act
    const readings: Record<string, unknown> = {}
    // Each page is read in turn
    for (const [name, html] of Object.entries(pages)) {
      await page.setContent(html)
      readings[name] = await shapesFromPage(page, readShapeFaults)
    }

    // Assert
    expect(readings).toEqual({
      concentric: { compared: 1, faults: [] },
      smallerFarOff: { compared: 1, faults: [] },
      capsule: { compared: 0, faults: [] },
      circle: { compared: 0, faults: [] },
      flush: { compared: 1, faults: [] },
      outside: { compared: 0, faults: [] },
      squareHolder: { compared: 1, faults: [] },
      noFill: { compared: 0, faults: [] },
      floorOfTwo: { compared: 1, faults: [] },
      ownShape: { compared: 0, faults: [] },
    })
  },
)

/** Two states of a disclosure's marker, as a page's style rules: what the marker looks like closed and open. */
const MARKER_STYLE = `<style>
  details { margin: 8px; }
  summary { min-height: 44px; }
  .chev { list-style: none; }
  .chev::after { content: ''; display: inline-block; width: 8px; height: 8px; border-right: 2px solid #eee; border-bottom: 2px solid #eee; transform: rotate(45deg); }
  .turns::after { transform: rotate(45deg); }
  details[open] > .turns::after { transform: rotate(225deg); }
  @media (prefers-reduced-motion: no-preference) { .eased::after { transition: transform 200ms; } }
  .eased::after { transform: rotate(45deg); }
  details[open] > .eased::after { transform: rotate(225deg); }
  .plus { list-style: none; }
  .plus::after { content: '+'; }
  details[open] > .plus::after { content: '-'; }
  .always::after { transition: transform 200ms; }
  details[open] > .always::after { transform: rotate(225deg); }
  .swap .closed, details[open] > .swap .open { display: inline; }
  .swap .open, details[open] > .swap .closed { display: none; }
</style>`

/** One drawn mark that is the same in both states, as a page's markup. */
const CHEVRON_SVG =
  '<svg class="mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" stroke="#eee" fill="none"/></svg>'

test(
  'the disclosure measure names a summary with no marker, one that marks itself with a character, one whose marker is the same open and closed, and one that eases its marker under reduced motion',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setContent(`${MARKER_STYLE}
      <details><summary style="display: flex">Flex</summary>Body</details>
      <details><summary style="list-style: none">Bare</summary>Body</details>
      <details><summary class="plus">Character</summary>Body</details>
      <details><summary class="chev">Same</summary>Body</details>
      <details><summary class="chev turns always">Eased</summary>Body</details>`)

    // Act
    const reading = await shapesFromPage(page, readDisclosureFaults)

    // Assert
    expect(reading).toEqual({
      shown: 5,
      faults: [
        'summary "Flex" shows no marker',
        'summary "Bare" shows no marker',
        'summary.plus "Character" marks itself with a character (summary.plus::after), not a drawing',
        'summary.chev "Same" has the same marker open and closed',
        'summary.chev.turns.always "Eased" turns its marker (summary.chev.turns.always::after) under reduced motion',
      ],
    })
  },
)

test(
  "the disclosure measure passes the browser's own triangle, a picture that turns, a chevron drawn by borders that turns only where motion is welcome and a pair of pictures one of which shows in each state",
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 800, height: 600 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setContent(`${MARKER_STYLE}
      <style>details[open] > .picture .mark { transform: rotate(180deg); }</style>
      <details><summary>Triangle</summary>Body</details>
      <details><summary class="picture" style="list-style: none">Picture ${CHEVRON_SVG}</summary>Body</details>
      <details><summary class="chev eased">Drawn</summary>Body</details>
      <details><summary class="swap" style="list-style: none">Pair <span class="closed">${CHEVRON_SVG}</span><span class="open"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 8l4-4 4 4" stroke="#eee" fill="none"/></svg></span></summary>Body</details>`)

    // Act
    const reading = await shapesFromPage(page, readDisclosureFaults)

    // Assert
    expect(reading).toEqual({ shown: 4, faults: [] })
  },
)
