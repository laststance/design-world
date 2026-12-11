import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * The product listing's catalogue (`/specimens/product-listing-page--catalog`) keeps three promises that the visual
 * reviews of #612 found broken (issue #673). Its "Loading, space reserved" rows say that rows as tall as the real cards
 * stand in their place, and they were 21px shorter (`pr612-mi-103`: 225.7px against 247px at 768). Clear filters stood
 * in the filters' full amber with no filter on, as bright as the chosen chips, offering an action with nothing to clear
 * (`pr612-dr-104`). And the empty result of New and Gift wrap still offered page 2 and said "Page 2 of 2" under
 * "0 products on this page" (`pr612-dr-105`). Each test reads what a reader sees in the specimen's own page.
 */

const CATALOGUE = '/specimens/product-listing-page--catalog'

/** The windows a reserved row must hold in: the entry page's stage on a phone (the page drawn as the stage frames it), a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 576, address: `${CATALOGUE}?framed=1` },
  { width: 390, height: 844, address: CATALOGUE },
  { width: 768, height: 1024, address: CATALOGUE },
  { width: 1280, height: 720, address: CATALOGUE },
] as const

/**
 * Opens the catalogue in a window of the given size and waits until its specimen runs.
 *
 * @param page - The browser's page.
 * @param viewport - The window's size and the address to open in it.
 */
async function openCatalogue(
  page: Page,
  viewport: { width: number; height: number; address: string },
): Promise<void> {
  await page.setViewportSize({
    width: viewport.width,
    height: viewport.height,
  })
  await page.goto(viewport.address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the height of the listing's first card and of the first row that holds a card's place while a page loads.
 *
 * It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @returns Both heights in px, to a tenth of a pixel; 0 for a part the page has lost.
 */
function readCardHeights(): { card: number; reserved: number } {
  const card = document.querySelector('.sp .results .items a.card')
  const reserved = document.querySelector('.sp .items.sk .card')
  return {
    card: Math.round((card?.getBoundingClientRect().height ?? 0) * 10) / 10,
    reserved:
      Math.round((reserved?.getBoundingClientRect().height ?? 0) * 10) / 10,
  }
}

/**
 * Reads how Clear filters looks: the colour of its words and of its cross, and the size of its target.
 *
 * @param clear - The Clear filters button beside the filters.
 * @returns The words' colour, the cross's stroke, and the button's width and height in px.
 */
async function readClearLook(clear: Locator): Promise<{
  words: string
  cross: string
  width: number
  height: number
}> {
  return clear.evaluate((button) => {
    const box = button.getBoundingClientRect()
    const cross = button.querySelector('svg')
    return {
      words: getComputedStyle(button).color,
      cross: cross === null ? '' : getComputedStyle(cross).stroke,
      width: Math.round(box.width),
      height: Math.round(box.height),
    }
  })
}

/**
 * Reads the words the pager's note draws ("Page 2 of 2"), which its `::before` writes.
 *
 * It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @returns The note's drawn words as CSS gives them (`"Page 2 of 2"`), or `null` when no box draws the note.
 */
function readDrawnPagerNote(): string | null {
  const note = document.querySelector('.sp .pgnote')
  // A note with no box on the page says nothing to a reader
  if (note === null || note.getClientRects().length === 0) {
    return null
  }
  return getComputedStyle(note, '::before').content
}

/**
 * Finds the chip that draws one filter's check box.
 *
 * @param page - The browser's page.
 * @param name - The filter's words, whole.
 * @returns The chip's label.
 */
function filterChip(page: Page, name: string): Locator {
  return page
    .locator('form.filters label.pick')
    .filter({ hasText: new RegExp(`^${name}$`, 'u') })
}

// Each window in turn, a test of its own so that the one that fails names its width
for (const viewport of WINDOWS) {
  test(`a loading row of the catalogue is as tall as the card it holds the place of at ${String(viewport.width)}px, so nothing below moves when the goods arrive`, async ({
    page,
  }) => {
    // Arrange
    await openCatalogue(page, viewport)

    // Act
    const heights = await page.evaluate(readCardHeights)

    // Assert
    expect(heights.card).toBeGreaterThan(100)
    expect(
      heights.reserved - heights.card,
      `a reserved row ${String(heights.reserved)}px against a card ${String(heights.card)}px`,
    ).toBeCloseTo(0, 1)
  })
}

test("Clear filters stands quiet in grey while no filter is on, and takes the filters' amber with a 44px target once a filter is on", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openCatalogue(page, WINDOWS[3])
  const clear = page.locator('form.filters button.clear')
  const atRest = await readClearLook(clear)

  // Act
  await filterChip(page, 'New').click()
  const filterOn = await readClearLook(clear)

  // Assert
  await expect(clear).toBeVisible()
  expect(atRest).toEqual({
    words: 'rgb(179, 179, 179)',
    cross: 'rgb(179, 179, 179)',
    width: filterOn.width,
    height: 44,
  })
  expect(filterOn.words).toBe('rgb(245, 165, 36)')
  expect(filterOn.cross).toBe('rgb(245, 165, 36)')
  expect(filterOn.width).toBeGreaterThanOrEqual(44)
  expect(filterOn.height).toBe(44)
})

test('the empty result of New and Gift wrap shows no pager, so it neither offers page 2 nor says "Page 2 of 2" under no products', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openCatalogue(page, WINDOWS[3])
  const pager = page.locator('fieldset.pager')
  await pager.locator('label.pick').filter({ hasText: /^2$/u }).click()

  // Act
  await filterChip(page, 'New').click()
  await filterChip(page, 'Gift wrap').click()
  const drawnNote = await page.evaluate(readDrawnPagerNote)

  // Assert
  await expect(
    page.getByText('No products match these filters.', { exact: true }),
  ).toBeVisible()
  await expect(pager).toBeHidden()
  expect(drawnNote).toBeNull()
})

test('a filter that leaves products on page 2 keeps the pager and its "Page 2 of 2"', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openCatalogue(page, WINDOWS[3])
  const pager = page.locator('fieldset.pager')
  await pager.locator('label.pick').filter({ hasText: /^2$/u }).click()

  // Act
  await filterChip(page, 'Gift wrap').click()
  const drawnNote = await page.evaluate(readDrawnPagerNote)

  // Assert
  await expect(page.getByText('Tin kettle', { exact: true })).toBeVisible()
  await expect(pager).toBeVisible()
  expect(drawnNote).toBe('"Page 2 of 2"')
})
