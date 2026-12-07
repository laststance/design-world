import type { Page } from '@playwright/test'

/**
 * The height of an entry's definition set in two lines: two lines of 17px letters at a line height of 1.65 (`DESIGN.md`,
 * "The entry page"). The first-screen figures of `DESIGN.md` ("The first screen": the view starts at 304px, the whole stage
 * is in the first screen from 831px high) are the Drawer's, whose definition runs two lines on a machine whose letters are as
 * wide as this one's.
 */
const TWO_LINES_PX = 56.09

/**
 * Reads how many px an entry's definition runs beyond two lines on this machine.
 *
 * It exists because the Drawer's definition (132 letters at the 512px measure) stands at the edge between two lines and
 * three: the runner's letters are a little wider than a laptop's, set it in three lines, and the stage under it stood 28px
 * lower, so that a test with the figures of two lines read a page that was not wrong. A test of the first screen adds this
 * to its figure, and reads the page for what it promises: where the stage stands under the definition.
 *
 * Called by `tests/site/first-screen.spec.ts`, `tests/site/touch-laptop.spec.ts` and `tests/site/touch-tablet.spec.ts`.
 *
 * @param page - The page of an entry, once it has loaded.
 * @returns 0 for a definition of two lines, 28 for three, and so on: the height of its lines beyond two, rounded to a pixel.
 *
 * @example
 * ```ts
 * await page.goto('/atlas/components/drawer')
 * await definitionExtraPx(page) // => 0 on a laptop, 28 on the runner
 * ```
 */
export async function definitionExtraPx(page: Page): Promise<number> {
  const heightPx = await page
    .locator('#blume-content article > h1 + p')
    .evaluate((definition) => definition.getBoundingClientRect().height)
  return Math.round(heightPx - TWO_LINES_PX)
}
