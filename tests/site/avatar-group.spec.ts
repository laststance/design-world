import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The page of the Avatar group specimen, which the tests open on its own. */
const AVATAR_PAGE = '/specimens/avatar-group--states'

/**
 * Opens the page at a width and waits until its document is ready.
 *
 * @param page - The page.
 * @param width - The window's width.
 */
async function openAvatarGroup(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 1400 })
  await page.goto(AVATAR_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// One test for each width the specimen has to hold at
for (const width of [390, 768, 1280]) {
  test(`at ${String(width)} px the "+3" of every count chip stands within 1 px of the middle of its circle, in the rest row, the four chip states and the open state`, async ({
    page,
  }) => {
    // Arrange
    await openAvatarGroup(page, width)

    // Act
    const chips = await page.locator('summary.chip').evaluateAll((summaries) =>
      summaries.map((summary) => {
        // The glyph box of the visible words "+3", whether they stand in a span of their own or bare in the chip
        const walker = document.createTreeWalker(summary, NodeFilter.SHOW_TEXT)
        const words = document.createRange()
        // Each text node of the chip, until the one that says how many are hidden
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          // The words of the count are the ones whose box is read
          if (node.textContent?.trim() === '+3') {
            words.selectNodeContents(node)
          }
        }
        const text = words.getBoundingClientRect()
        const circle = summary.getBoundingClientRect()
        return {
          offsetX: Math.abs(
            text.left + text.width / 2 - (circle.left + circle.width / 2),
          ),
          offsetY: Math.abs(
            text.top + text.height / 2 - (circle.top + circle.height / 2),
          ),
        }
      }),
    )

    // Assert
    expect(chips).toHaveLength(6)
    // Every chip of the page, in every state it is drawn in
    for (const chip of chips) {
      expect(chip.offsetX).toBeLessThan(1)
      expect(chip.offsetY).toBeLessThan(1)
    }
  })
}

test('the count chip is still named "+3 more collaborators" in the accessibility tree, though its visible words stand in a span of their own', async ({
  page,
}) => {
  // Arrange
  await openAvatarGroup(page, 1280)

  // Act
  const chip = page.locator('details.more').first()

  // Assert
  await expect(chip).toMatchAriaSnapshot('- group: +3 more collaborators')
})
