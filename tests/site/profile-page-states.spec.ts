import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The profile page's cell "At 1280 px" says how many columns of posts it draws at the reader's width (the design review
 * of the pull request of #1038, #1039, #1041 and #1045, #1056; DESIGN.md, "Words that tell a reader what to do, or what
 * a part draws, are true at the reader's width"): it said three columns, and a window under 40rem draws two.
 */

/** The specimen page of the profile at three widths. */
const PROFILE_STATES = '/specimens/profile-page--states'

/**
 * Counts the columns a grid of posts draws: the distinct left edges of its posts.
 *
 * @param posts - The posts of one profile.
 * @returns The number of columns they stand in.
 */
async function columnsOf(posts: Locator): Promise<number> {
  const lefts = await posts.evaluateAll((items) =>
    items.map((item) => Math.round(item.getBoundingClientRect().left)),
  )
  return new Set(lefts).size
}

// Each width with the columns its window draws and the words that say them: under 40rem the cell has room for two
for (const { width, columns, words } of [
  {
    width: 342,
    columns: 2,
    words:
      'Identity in a side column, posts beside it: three columns at 1280 px, two in a window this narrow.',
  },
  {
    width: 390,
    columns: 2,
    words:
      'Identity in a side column, posts beside it: three columns at 1280 px, two in a window this narrow.',
  },
  {
    width: 768,
    columns: 3,
    words: 'Identity in a side column, three columns of posts beside it.',
  },
  {
    width: 1280,
    columns: 3,
    words: 'Identity in a side column, three columns of posts beside it.',
  },
]) {
  test(`the profile's At 1280 px cell says the ${String(columns)} columns of posts it draws, at ${String(width)}px (#1056)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, PROFILE_STATES)
    const cell = page
      .locator('section.cell')
      .filter({ has: page.getByRole('heading', { name: 'At 1280 px' }) })

    // Act
    const drawn = await columnsOf(cell.locator('.posts .post'))
    const note = (await cell.locator('.note').innerText())
      .replace(/\s+/gu, ' ')
      .trim()

    // Assert
    expect(drawn).toBe(columns)
    expect(note).toBe(words)
  })
}
