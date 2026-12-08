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

// One test for each width so overlapping initials stay completely uncovered at every avatar size
for (const width of [390, 768, 1280]) {
  test(`at ${String(width)} px every overlapping face keeps both initials wholly to the left of the next circle at 44, 36 and 28 px`, async ({
    page,
  }) => {
    // Arrange
    await openAvatarGroup(page, width)

    // Act
    const clipped = await page.evaluate(() => {
      const faults: string[] = []
      // Every avatar stack that shows visible initials (excluding the blank same-colour ring demo)
      for (const stack of document.querySelectorAll('.sp .stack')) {
        const avatars = Array.from(stack.children).filter((child) =>
          child.matches('.av:not(.same):not(.cnt)'),
        )
        // Compare each covered avatar's text glyph right edge against the left edge of its next sibling
        for (const avatar of avatars) {
          const next = avatar.nextElementSibling
          const nextCircle =
            next?.matches('details.more') === true
              ? next.querySelector('summary.chip')
              : next
          const textNode = avatar.firstChild
          // Skip uncovered trailing circles or non-text children
          if (nextCircle === null || textNode === null) {
            continue
          }
          const range = document.createRange()
          range.selectNodeContents(textNode)
          const textRect = range.getBoundingClientRect()
          const nextRect = nextCircle.getBoundingClientRect()
          // Initials must finish before the next avatar's outer border begins
          if (textRect.right > nextRect.left) {
            faults.push(
              `${avatar.textContent.trim()} (${String(Math.round(avatar.getBoundingClientRect().width))}px): right ${textRect.right.toFixed(1)} > next left ${nextRect.left.toFixed(1)}`,
            )
          }
        }
      }
      return faults
    })

    // Assert
    expect(clipped).toEqual([])
  })
}

test('the Rest card names the made-up Project Orchard and the Empty card spans the full row at 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const widths: number[] = []
  const gridWidths: number[] = []

  // Act
  // Check both multi-column widths where an odd half-width card would stand alone
  for (const width of [768, 1280]) {
    await openAvatarGroup(page, width)
    const emptyBox = await page
      .locator('section.cell', { hasText: 'Empty' })
      .boundingBox()
    const gridBox = await page.locator('.sp .grid').boundingBox()
    widths.push(Math.round(emptyBox?.width ?? 0))
    gridWidths.push(Math.round(gridBox?.width ?? 0))
  }

  // Assert
  await expect(
    page.getByText('Project Orchard, 7 collaborators.'),
  ).toBeVisible()
  expect(widths).toEqual(gridWidths)
})
