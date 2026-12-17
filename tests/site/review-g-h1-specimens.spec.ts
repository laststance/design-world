import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { holdThePageClock } from './page-clock.ts'

/**
 * Four findings of the visual reviews of sets G and H1 that stand on four specimens (`pr266-dr-2`, `pr245-mi-5`,
 * `pr235-mi-3` and `pr235-dr-1`): a row that broke so that one box stood alone, a spinner of a state key that never
 * ends, three curves that stood two and one, and the names of real people in a note.
 */

/**
 * Opens a specimen on its own page in a window of the given width and waits until its island has run, so that nothing
 * is read from an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 * @param width - The window's width in pixels.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads the top of each box that matches a selector, rounded to whole pixels, in the order of the page.
 *
 * @param page - The page.
 * @param selector - A CSS selector of the boxes.
 * @returns The tops, one for each box.
 */
async function topsOf(page: Page, selector: string): Promise<number[]> {
  return page
    .locator(selector)
    .evaluateAll((boxes) =>
      boxes.map((box) => Math.round(box.getBoundingClientRect().top)),
    )
}

// Each width of a phone, a tablet and a laptop in turn
for (const width of [342, 390, 768, 1280]) {
  test(`the day, month and year boxes of the personal details form stand in one row at ${String(width)}px, in the form and in the key's sample`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'form--personal-details-step', width)

    // Act
    const formTops = await topsOf(page, '#pd-year, #pd-month, #pd-day')
    const sampleTops = await topsOf(page, '.pd-sample .pd-date .pd-input')

    // Assert
    expect(new Set(formTops).size).toBe(1)
    expect(formTops).toHaveLength(3)
    expect(new Set(sampleTops).size).toBe(1)
    expect(sampleTops).toHaveLength(3)
  })
}

test('the state key of the combo button runs no animation that never ends, and the live button still spins while it works', async ({
  page,
}) => {
  // Arrange
  // Publishing lasts a timer of 1200 ms, which the test holds from before the press, so that the spinner it reads still
  // turns: on the wall's clock a stall could pass the work before the read (#1081)
  await page.clock.install()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openSpecimen(page, 'combo-button--option-with-consequence', 1280)
  await holdThePageClock(page)

  // Act
  const atLoad = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations === Infinity,
        ).length,
  )
  await page.getByRole('button', { name: 'Publish now' }).click()
  const whileWorking = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations === Infinity,
        ).length,
  )

  // Assert
  expect(atLoad).toBe(0)
  expect(whileWorking).toBe(1)
})

// Each width of a phone, a tablet and a laptop in turn
for (const width of [342, 390, 768, 1280]) {
  test(`the three curves of asymmetric easing stand in one row or in one column at ${String(width)}px, never two and one`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'asymmetric-easing--two-panels', width)

    // Act
    const tops = await topsOf(page, '.curve-fig')

    // Assert
    expect(tops).toHaveLength(3)
    expect([1, 3]).toContain(new Set(tops).size)
  })
}

test('the three curves of asymmetric easing stand in one row at 1280px and one under another at 342px', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'asymmetric-easing--two-panels', 1280)

  // Act
  const wideTops = await topsOf(page, '.curve-fig')
  await openSpecimen(page, 'asymmetric-easing--two-panels', 342)
  const narrowTops = await topsOf(page, '.curve-fig')

  // Assert
  expect(new Set(wideTops).size).toBe(1)
  expect(new Set(narrowTops).size).toBe(3)
})

test('the simulation note of the trip shares specimen names no author of the method, in its words and in its accessibility tree', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'categorical-palette--trip-shares', 1280)

  // Act
  const words = await page.locator('body').innerText()
  const tree = await page.locator('body').ariaSnapshot()

  // Assert
  expect(words).toContain('a published physiologically-based model')
  expect(words).not.toMatch(/Machado|Oliveira|Fernandes/u)
  expect(tree).not.toMatch(/Machado|Oliveira|Fernandes/u)
})
