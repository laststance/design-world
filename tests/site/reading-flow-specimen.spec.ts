import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/*
 * The reading flow page writes the names of a CSS property and its values in words, in its headings and in the label of
 * its box (`DESIGN.md`, "A code token stays whole on its line"): `reading-flow` and `grid-rows` are the names a reader
 * copies, and the stage of a phone, 342px, broke the label's "grid-rows" at its hyphen, "grid-" over "rows" (#1041).
 */

/** The widths a name of the page is read at: the phone's stage, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** A name the page holds whole, and the number of lines it stands on. */
interface LinesOfName {
  readonly name: string
  readonly lines: number
}

/**
 * Opens the reading flow specimen on its own page at a width and waits until it has run and its faces are there.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/specimens/reading-flow--grid-rows')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads each name that a part of the page holds whole (`.whole`) and the number of lines its boxes stand on.
 *
 * @param part - The heading, the label or the page whose names are read.
 * @returns Each name's words and its count of lines, in the page's order.
 */
async function linesOfNames(part: Locator): Promise<LinesOfName[]> {
  return part.locator('.whole').evaluateAll((names) =>
    names.map((name) => ({
      name: (name.textContent ?? '').replace(/\s+/gu, ' ').trim(),
      lines: new Set(
        [...name.getClientRects()].map((rect) => Math.round(rect.top)),
      ).size,
    })),
  )
}

// The phone's stage, a phone, a tablet and a laptop
for (const width of WIDTHS) {
  test(`the reading flow page holds reading-flow and grid-rows whole in its headings and its box's label, each on one line, at ${String(width)} px (#1041)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, width)
    const headings = page.locator('.sp h2.state')

    // Act
    const without = await linesOfNames(headings.filter({ hasText: 'Without' }))
    const withValue = await linesOfNames(
      headings.filter({ hasText: /^\s*With / }),
    )
    const label = await linesOfNames(page.locator('.sp label.pick'))
    const everyName = await linesOfNames(page.locator('.sp'))

    // Assert
    expect(without).toEqual([{ name: 'reading-flow', lines: 1 }])
    expect(withValue).toEqual([
      { name: 'reading-flow:', lines: 1 },
      { name: 'grid-rows', lines: 1 },
    ])
    expect(label).toEqual([
      { name: 'reading-flow:', lines: 1 },
      { name: 'grid-rows', lines: 1 },
    ])
    // A name the page shows stands on one line; one in a note this browser does not show stands on none
    expect(everyName.filter(({ lines }) => lines > 1)).toEqual([])
    expect(everyName.filter(({ lines }) => lines === 1).length).toBeGreaterThan(
      10,
    )
  })
}

test('the box of the reading flow page still turns the property on when its label is pressed, with its words held whole (#1041)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 342)
  const box = page.getByRole('checkbox', {
    name: 'Apply reading-flow: grid-rows',
  })

  // Act
  await page.locator('.sp label.pick .whole').last().click()

  // Assert
  await expect(box).toBeChecked()
})
