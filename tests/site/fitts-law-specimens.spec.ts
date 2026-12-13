import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The windows the drawings must hold in: the stage's own window on a phone, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** The three places of the magic corners' target, by the words of their choice. */
const PLACES = [
  'Middle of the screen',
  'On the right edge',
  'In the top right corner',
] as const

/** A box in a drawing's own units, or on the page in px. */
interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Opens one specimen on its own page at a width and waits until it has run and its faces are there: a label that the
 * face sizes is read at the site's face, never the machine's.
 *
 * @param page - The page.
 * @param variantId - The variant's id.
 * @param width - The window's width, in px.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads the box of a part of the drawing on show, in the drawing's own units.
 *
 * @param page - The page with the magic corners open.
 * @param part - The part's selector inside the drawing (`text`, `.tgt`).
 * @returns The part's box.
 */
async function partOfShownDrawing(page: Page, part: string): Promise<Box> {
  return page
    .locator(`svg.pic:visible ${part}`)
    .evaluate((element: SVGGraphicsElement) => {
      const box = element.getBBox()
      return { x: box.x, y: box.y, width: box.width, height: box.height }
    })
}

/**
 * Reads the `viewBox` of the drawing on show: what the drawing shows.
 *
 * @param page - The page with the magic corners open.
 * @returns The `viewBox`.
 */
async function viewOfShownDrawing(page: Page): Promise<Box> {
  return page
    .locator('svg.pic:visible')
    .evaluate((drawing: SVGSVGElement) => {
      const view = drawing.viewBox.baseVal
      return { x: view.x, y: view.y, width: view.width, height: view.height }
    })
}

/**
 * Tells whether a box reaches past another on any side.
 *
 * @param inner - The box that should lie inside.
 * @param outer - The box it should lie in.
 * @returns Whether a side of `inner` lies outside `outer`.
 */
function leaves(inner: Box, outer: Box): boolean {
  return (
    inner.x < outer.x ||
    inner.y < outer.y ||
    inner.x + inner.width > outer.x + outer.width ||
    inner.y + inner.height > outer.y + outer.height
  )
}

/**
 * Tells whether two boxes share some ground.
 *
 * @param first - One box.
 * @param second - The other box.
 * @returns Whether they overlap.
 */
function overlaps(first: Box, second: Box): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  )
}

/**
 * Names how the label of the drawing on show fails: it leaves the drawing, or lies over the target it names.
 *
 * @param page - The page with the magic corners open.
 * @param place - The place of the target, which each line names.
 * @returns One line for each fault, none when the label shows whole and clear of the target.
 */
async function labelFaults(page: Page, place: string): Promise<string[]> {
  const words = await partOfShownDrawing(page, 'text')
  const target = await partOfShownDrawing(page, '.tgt')
  const view = await viewOfShownDrawing(page)
  const span = `x ${words.x.toFixed(1)} to ${(words.x + words.width).toFixed(1)}`
  return [
    ...(leaves(words, view) ? [`${place}: the label leaves (${span})`] : []),
    ...(overlaps(words, target)
      ? [`${place}: the label lies over the target (${span})`]
      : []),
  ]
}

/**
 * Reads where a part of a sample board stands on the page.
 *
 * @param part - The part.
 * @returns Its box, in px.
 */
async function boxOnPage(part: Locator): Promise<Box> {
  const box = await part.boundingBox()
  return box ?? { x: Number.NaN, y: Number.NaN, width: 0, height: 0 }
}

// One test for each width, so that the shard reporter deals them out
for (const width of WIDTHS) {
  test(`each label of the magic corners' drawings shows whole inside its drawing and clear of the target, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'fitts-law--magic-corners', width)
    const faults: string[] = []

    // Act
    // Each place of the target, chosen as a reader chooses it
    for (const place of PLACES) {
      await page.getByText(place, { exact: true }).click()
      faults.push(...(await labelFaults(page, place)))
    }

    // Assert
    expect(faults).toEqual([])
  })
}

test("the key's Target shown sample draws the dashed line from Start to the target, as the live board does", async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'fitts-law--targets', 1280)
  const sample = page.locator('[data-sample="target-shown"]')
  const line = sample.locator('line')
  await expect(line).toHaveCount(1)

  // Act
  const dashes = await line.evaluate(
    (element) => getComputedStyle(element).strokeDasharray,
  )
  const ends = await boxOnPage(line)
  const start = await boxOnPage(sample.locator(':scope > span').nth(0))
  const target = await boxOnPage(sample.locator(':scope > span').nth(1))

  // Assert
  expect(dashes).not.toBe('none')
  expect(Math.abs(ends.x - (start.x + start.width / 2))).toBeLessThan(2)
  expect(
    Math.abs(ends.y + ends.height - (start.y + start.height / 2)),
  ).toBeLessThan(2)
  expect(
    Math.abs(ends.x + ends.width - (target.x + target.width / 2)),
  ).toBeLessThan(2)
  expect(Math.abs(ends.y - (target.y + target.height / 2))).toBeLessThan(2)
})
