import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The page of the widow specimen, whose two samples of a paragraph on the web are real wrapping text. */
const WIDOW_PAGE = '/specimens/widow--columns'

/** The stage's phone window, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/**
 * Opens the widow specimen in a window of a given width and waits until it has run.
 *
 * @param page - The page.
 * @param width - The window's width in CSS px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(WIDOW_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the words that stand on the last line of each flowed sample, as the browser wrapped them.
 *
 * @param page - The page with the widow specimen open.
 * @returns One entry for each sample: its `text-wrap-style` and the words of its last line.
 */
async function lastLinesOf(
  page: Page,
): Promise<{ wrap: string; lastLine: string[] }[]> {
  return page.locator('.lines').evaluateAll((samples) =>
    samples.map((sample) => {
      const words: { word: string; top: number }[] = []
      const walker = document.createTreeWalker(sample, NodeFilter.SHOW_TEXT)
      // Each word of the sample with the line it stands on
      for (
        let node = walker.nextNode();
        node !== null;
        node = walker.nextNode()
      ) {
        // Each word of the text node
        for (const match of node.textContent?.matchAll(/\S+/gu) ?? []) {
          const range = document.createRange()
          range.setStart(node, match.index)
          range.setEnd(node, match.index + match[0].length)
          const rect = range.getClientRects()[0]
          // A word has a box once the text is laid out
          if (rect !== undefined) {
            words.push({ word: match[0], top: Math.round(rect.top) })
          }
        }
      }
      const lastTop = Math.max(...words.map(({ top }) => top))
      return {
        wrap: getComputedStyle(sample).textWrapStyle,
        lastLine: words
          .filter(({ top }) => top === lastTop)
          .map(({ word }) => word),
      }
    }),
  )
}

// Each window gets a test of its own
for (const width of WIDTHS) {
  // protects=the sample of one word on the last line draws one word, as its heading says, and the tied sample two, in the three engines; fails_when=the document's text-wrap-style: pretty pulls "of" (Chromium) or five words (WebKit) down to the last line of the first sample; no_claim=the columns drawn by hand above them
  test(`at ${String(width)} px the web sample ends on one word and the sample with the no-break space on two`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, width)

    // Act
    const samples = await lastLinesOf(page)

    // Assert
    expect(samples).toEqual([
      { wrap: 'auto', lastLine: ['toast.'] },
      { wrap: 'auto', lastLine: ['of', 'toast.'] },
    ])
  })
}
