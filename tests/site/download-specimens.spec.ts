import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The windows the two download specimens are looked at in: a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/**
 * Opens a specimen's page in a window and waits until its specimen has painted.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 * @param size - The window's size.
 */
async function openSpecimen(
  page: Page,
  address: string,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Counts the lines a box's words stand on: the distinct heights of the rows that its text nodes occupy, in steps of
 * four pixels so that a glyph beside the words does not make a second line.
 *
 * @param box - The box whose words are counted.
 * @returns The number of lines.
 */
async function linesOf(box: Locator): Promise<number> {
  return box.evaluate((element) => {
    const tops = new Set<number>()
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    // Each run of text of the box, with the rows it occupies
    for (
      let node = walker.nextNode();
      node !== null;
      node = walker.nextNode()
    ) {
      const range = document.createRange()
      range.selectNodeContents(node)
      // Each row the run takes: a run that breaks has a rectangle for each line
      for (const rectangle of range.getClientRects()) {
        tops.add(Math.round(rectangle.top / 4))
      }
    }
    return tops.size
  })
}

// A button's label breaks over two lines in a cell that is too narrow, and a reader sees it at one width only
for (const size of WINDOWS) {
  test(`${String(size.width)} px: every download button of the platform cards, and each one in its key of states, keeps its label on one line`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/card--platform-downloads', size)
    const buttons = page.locator('.pd-btn .pd-in')

    // Act
    const lines = await Promise.all(
      (await buttons.all()).map(async (label) => linesOf(label)),
    )

    // Assert
    expect(lines).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1])
  })

  test(`${String(size.width)} px: the announcement pill in the key of states stands in as many lines as the hero's own`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, '/specimens/hero--platform-download', size)
    const heroPill = page.locator('.hp-hero .hp-announce')
    const samplePill = page.locator('.hp-sample .hp-announce')

    // Act
    // In whole pixels: Firefox lays a box out in sixtieths of a pixel (44.000030517578125 for a 44px pill), and the lines of
    // a pill differ by a line's height, not by a fraction
    const heroHeight = Math.round((await heroPill.boundingBox())?.height ?? 0)
    const sampleHeight = Math.round(
      (await samplePill.boundingBox())?.height ?? -1,
    )

    // Assert
    expect(sampleHeight).toBe(heroHeight)
  })
}
