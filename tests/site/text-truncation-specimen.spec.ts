import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The widths the boxes must hold their control at: the phone's stage, a phone and a laptop. */
const WIDTHS = [342, 390, 1280] as const

/** The three cards whose text is cut and opened by Show more, by their headings. */
const CUT_BOXES = [
  'Truncated: one line',
  'Truncated: two lines',
  'Truncated: middle',
] as const

/** Where a box's control stood and stands, and what two presses at one point did. */
interface PressReading {
  readonly heading: string
  readonly box: string
  readonly openedAt: string
  readonly isOpen: boolean
  readonly isClosedAgain: boolean
}

/**
 * Opens the text truncation specimen on its own page at a width and waits until it has run and its faces are there.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/specimens/text-truncation--states')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads the box of a shown label on the page.
 *
 * @param label - The label.
 * @returns Its box, in px; no place at all when it is not shown.
 */
async function boxOf(
  label: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await label.boundingBox()
  return box ?? { x: Number.NaN, y: Number.NaN, width: 0, height: 0 }
}

/**
 * Says where a shown label stands, to the whole px.
 *
 * @param label - The label.
 * @returns Its left and top edges, as `left,top`.
 */
async function placeOf(label: Locator): Promise<string> {
  const box = await boxOf(label)
  return `${String(Math.round(box.x))},${String(Math.round(box.y))}`
}

/**
 * Presses a cut box's Show more at its middle, reads where Show less stands, and presses again at the same point.
 *
 * @param page - The page with the specimen open.
 * @param heading - The heading of the box's card.
 * @returns Where Show more stood, where Show less stands after the press, and whether each press did its part.
 */
async function pressTwiceAtOnePoint(
  page: Page,
  heading: string,
): Promise<PressReading> {
  const card = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: heading }) })
  const more = card.getByText('Show more', { exact: true })
  await more.scrollIntoViewIfNeeded()
  const box = await boxOf(more)
  const pointX = box.x + box.width / 2
  const pointY = box.y + box.height / 2
  const before = await placeOf(more)
  await page.mouse.click(pointX, pointY)
  const openedAt = await placeOf(card.getByText('Show less', { exact: true }))
  const isOpen = await card
    .locator('details')
    .evaluate((details) => details.hasAttribute('open'))
  await page.mouse.click(pointX, pointY)
  const isClosedAgain = await card
    .locator('details')
    .evaluate((details) => !details.hasAttribute('open'))
  return { heading, box: before, openedAt, isOpen, isClosedAgain }
}

// One test for each width, so that the shard reporter deals them out
for (const width of WIDTHS) {
  test(`Show less stands where Show more stood in each cut box, and a second press at the same point closes it, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, width)
    const readings: PressReading[] = []

    // Act
    // Each cut box, pressed twice at one point
    for (const heading of CUT_BOXES) {
      readings.push(await pressTwiceAtOnePoint(page, heading))
    }

    // Assert
    expect(
      readings.map(
        (reading) =>
          `${reading.heading}: ${reading.box} to ${reading.openedAt}, opened ${String(reading.isOpen)}, closed again ${String(reading.isClosedAgain)}`,
      ),
    ).toEqual(
      readings.map(
        (reading) =>
          `${reading.heading}: ${reading.box} to ${reading.box}, opened true, closed again true`,
      ),
    )
  })
}

test('Enter on a focused Show more opens the box with Show less in its place, and Enter again closes it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 1280)
  const card = page
    .locator('section')
    .filter({
      has: page.getByRole('heading', { name: 'Truncated: two lines' }),
    })
  const before = await placeOf(card.getByText('Show more', { exact: true }))
  await card.locator('summary').focus()

  // Act
  await page.keyboard.press('Enter')
  const openedAt = await placeOf(card.getByText('Show less', { exact: true }))
  await page.keyboard.press('Enter')

  // Assert
  expect(openedAt).toBe(before)
  await expect(card.getByText('Show more', { exact: true })).toBeVisible()
})
