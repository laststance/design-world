import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual review of #133 measured on `activity-feed--workspace` (L6 of #199): the top of the feed's first
 * row before and after "Simulate 2 new items", which moved by 56 px while the banner was inserted above the list. The
 * banner has a slot of its own now, 44 px tall in every state of the feed, so nothing under it moves.
 */

/** The page of the specimen. */
const SPECIMEN_PAGE = '/specimens/activity-feed--workspace'

/** The widths the review measured: the stage's own window, a phone and a laptop. */
const WIDTHS = [342, 390, 1280] as const

/**
 * Opens the specimen page and waits until its island has run and the feed has loaded.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('[data-feed-phase]')).toHaveText('Loaded')
}

/**
 * Finds a button by its exact words.
 *
 * @param page - The specimen page.
 * @param name - The button's words.
 * @returns The button.
 */
function buttonNamed(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true })
}

/**
 * Finds the banner of new items, which stands in the slot.
 *
 * @param page - The specimen page.
 * @returns The banner button.
 */
function bannerOf(page: Page): Locator {
  return page.locator('[data-new-items-banner]')
}

/**
 * Finds the slot that holds the banner's place.
 *
 * @param page - The specimen page.
 * @returns The slot, whatever stands in it.
 */
function slotOf(page: Page): Locator {
  return page.locator('[data-new-items-slot]')
}

/**
 * Reads the top of an element measured from the top of the page's own title. The specimen's document scrolls inside its
 * `main`, and a click on a button far down the page scrolls it, so a distance from the title is the one that does not
 * change with the scroll: a move of the element is what is left.
 *
 * @param element - The element.
 * @returns The distance from the top of the title to the top of the element, in px.
 */
async function topUnderTitle(element: Locator): Promise<number> {
  return element.evaluate((target) => {
    const title = document.querySelector('h1')
    // A page without a title is not the specimen
    if (title === null) {
      throw new Error('The page has no title.')
    }
    return (
      target.getBoundingClientRect().top - title.getBoundingClientRect().top
    )
  })
}

/**
 * Finds the first row of the feed.
 *
 * @param page - The specimen page.
 * @returns The first row.
 */
function firstRowOf(page: Page): Locator {
  return page
    .locator('section[aria-labelledby="feed-heading"] li[data-event-id]')
    .first()
}

/**
 * Finds the row of filter chips, which stands above the slot.
 *
 * @param page - The specimen page.
 * @returns The group of chips.
 */
function chipsOf(page: Page): Locator {
  return page.getByRole('group', { name: 'Filter events' })
}

/**
 * Reads the box of the slot as the page lays it out now.
 *
 * @param page - The specimen page.
 * @returns The top (from the top of the title) and the height, in px.
 */
async function slotBox(page: Page): Promise<{ top: number; height: number }> {
  const slot = slotOf(page)
  return {
    top: await topUnderTitle(slot),
    height: await slot.evaluate(
      (element) => element.getBoundingClientRect().height,
    ),
  }
}

// One group of tests for each width the review measured
for (const width of WIDTHS) {
  test.describe(`in a window ${String(width)}px wide`, () => {
    test.use({ viewport: { width, height: width < 700 ? 844 : 800 } })

    test(
      `the first row stays where it is when 2 new items arrive, and the banner stands where "Up to date" stood, at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const rowBefore = await topUnderTitle(firstRowOf(page))
        const slotBefore = await slotBox(page)
        await expect(slotOf(page)).toHaveText('Up to date')

        // Act
        await buttonNamed(page, 'Simulate 2 new items').click()
        await expect(bannerOf(page)).toBeVisible()
        const rowAfter = await topUnderTitle(firstRowOf(page))
        const slotAfter = await slotBox(page)
        const bannerTop = await topUnderTitle(bannerOf(page))
        const bannerHeight = await bannerOf(page).evaluate(
          (banner) => banner.getBoundingClientRect().height,
        )

        // Assert
        expect(Math.abs(rowAfter - rowBefore)).toBeLessThanOrEqual(1)
        expect(slotBefore.height).toBe(44)
        expect(slotAfter).toEqual(slotBefore)
        expect(bannerHeight).toBe(44)
        expect(Math.abs(bannerTop - slotBefore.top)).toBeLessThanOrEqual(1)
      },
    )

    test(
      `Show puts the 2 new rows at the top of the list, the slot goes back to "Up to date" and the list stays where it was, at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const rowBefore = await topUnderTitle(firstRowOf(page))
        await buttonNamed(page, 'Simulate 2 new items').click()
        await expect(bannerOf(page)).toBeVisible()

        // Act
        await bannerOf(page).click()

        // Assert
        await expect(bannerOf(page)).toHaveCount(0)
        await expect(slotOf(page)).toHaveText('Up to date')
        await expect(page.locator('li[data-event-id]')).toHaveCount(8)
        await expect(page.locator('li[data-event-id]').first()).toHaveAttribute(
          'data-event-id',
          'n1-1',
        )
        expect(
          Math.abs((await topUnderTitle(firstRowOf(page))) - rowBefore),
        ).toBeLessThanOrEqual(1)
        expect((await slotBox(page)).height).toBe(44)
      },
    )
  })
}

test.describe('with a keyboard in a laptop window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test(
    'Enter on the banner shows the new rows, puts the focus on the first of them, and the slot says "Up to date" again',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await buttonNamed(page, 'Simulate 2 new items').focus()
      await page.keyboard.press('Enter')
      await expect(bannerOf(page)).toBeVisible()
      // The focus is on Simulate; the three filter chips come before the banner
      for (let stop = 0; stop < 4; stop += 1) {
        await pressTab(page)
      }

      // Act
      await expect(bannerOf(page)).toBeFocused()
      await page.keyboard.press('Enter')

      // Assert
      await expect(page.locator('[data-event-id="n1-1"]')).toBeFocused()
      await expect(slotOf(page)).toHaveText('Up to date')
      await expect(page.getByRole('status')).toHaveText(
        'Showed 2 new items at the top of the feed.',
      )
    },
  )

  test(
    'while a reload is on its way the slot keeps its place and its 44px, and so do the chips above it',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const chipsTop = await topUnderTitle(chipsOf(page))
      const loaded = await slotBox(page)

      // Act
      await buttonNamed(page, 'Reload feed').click()
      await expect(page.locator('[data-feed-phase]')).toHaveText('Loading')
      const loading = await slotBox(page)
      await expect(page.locator('[data-feed-phase]')).toHaveText('Loaded')

      // Assert
      expect(loading).toEqual(loaded)
      expect(loaded.height).toBe(44)
      expect(
        Math.abs((await topUnderTitle(chipsOf(page))) - chipsTop),
      ).toBeLessThanOrEqual(1)
    },
  )

  test(
    'a failed first load shows the error panel under a slot that is still 44px tall at the same place',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const loaded = await slotBox(page)

      // Act
      await buttonNamed(page, 'Make the next load fail').click()
      await buttonNamed(page, 'Reload feed').click()
      await expect(page.locator('[data-error-panel]')).toBeVisible()

      // Assert
      expect(await slotBox(page)).toEqual(loaded)
    },
  )

  test(
    'with new items waiting, Load earlier keeps the banner in its slot, dimmed, and it is pressable again when the load ends',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await buttonNamed(page, 'Simulate 2 new items').click()
      await expect(bannerOf(page)).toBeVisible()
      const waiting = await slotBox(page)

      // Act
      await buttonNamed(page, 'Load earlier events').click()
      await expect(page.locator('[data-feed-phase]')).toHaveText(
        'Loading earlier',
      )
      const duringLoad = await slotBox(page)
      await expect(bannerOf(page)).toHaveAttribute('aria-disabled', 'true')
      await expect(page.locator('[data-feed-phase]')).toHaveText('New items')

      // Assert
      expect(duringLoad).toEqual(waiting)
      await expect(bannerOf(page)).toHaveAttribute('aria-disabled', 'false')
      await expect(page.locator('li[data-event-id]')).toHaveCount(9)
    },
  )
})

test.describe('with less motion asked for', () => {
  test.use({
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
  })

  test('the banner that arrives in the slot runs no transition', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    await buttonNamed(page, 'Simulate 2 new items').click()
    await expect(bannerOf(page)).toBeVisible()
    const transition = await bannerOf(page).evaluate((banner) => {
      const style = getComputedStyle(banner)
      return {
        duration: style.transitionDuration,
        animations: banner.getAnimations().length,
      }
    })

    // Assert
    expect(transition).toEqual({ duration: '0s', animations: 0 })
  })
})

test.describe('on a touch phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a tap on Simulate 2 new items moves nothing under the finger, and a tap on the banner shows the rows with the list in the same place', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const rowBefore = await topUnderTitle(firstRowOf(page))

    // Act
    await buttonNamed(page, 'Simulate 2 new items').tap()
    await expect(bannerOf(page)).toBeVisible()
    const rowWaiting = await topUnderTitle(firstRowOf(page))
    await bannerOf(page).tap()

    // Assert
    await expect(page.locator('li[data-event-id]').first()).toHaveAttribute(
      'data-event-id',
      'n1-1',
    )
    expect(Math.abs(rowWaiting - rowBefore)).toBeLessThanOrEqual(1)
    expect(
      Math.abs((await topUnderTitle(firstRowOf(page))) - rowBefore),
    ).toBeLessThanOrEqual(1)
    await expect(slotOf(page)).toHaveText('Up to date')
  })

  test('the banner is 44px tall and as wide as the card, so a finger finds it where "Up to date" was', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const quiet = await slotBox(page)
    await buttonNamed(page, 'Simulate 2 new items').tap()
    await expect(bannerOf(page)).toBeVisible()

    // Act
    const banner = await bannerOf(page).boundingBox()
    const card = await page
      .locator('section[aria-labelledby="feed-heading"]')
      .boundingBox()

    // Assert
    expect(banner?.height).toBe(44)
    expect(quiet.height).toBe(44)
    // The card's padding (12px on a phone) and its 1px border stand on each side of the slot
    expect(banner?.width).toBe((card?.width ?? 0) - 2 - 24)
  })
})

test.describe('axe on every state the feed reaches', () => {
  test('axe finds no violation in the loaded feed with "Up to date" in the slot', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('axe finds no violation with the banner of new items in the slot', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    await buttonNamed(page, 'Simulate 2 new items').click()
    await expect(bannerOf(page)).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('axe finds no violation with the banner dimmed while Load earlier is on its way', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    await buttonNamed(page, 'Simulate 2 new items').click()
    await buttonNamed(page, 'Load earlier events').click()
    await expect(bannerOf(page)).toHaveAttribute('aria-disabled', 'true')

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('axe finds no violation when the first load failed and the error panel stands in place of the list', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    await buttonNamed(page, 'Make the next load fail').click()
    await buttonNamed(page, 'Reload feed').click()
    await expect(page.locator('[data-error-panel]')).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('axe finds no violation when a page of older events failed and the rows stay above the error panel', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    await buttonNamed(page, 'Make the next load fail').click()
    await buttonNamed(page, 'Load earlier events').click()
    await expect(page.locator('[data-error-panel]')).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('axe finds no violation when the Mentions chip matches nothing and the panel says so', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    await buttonNamed(page, 'Mentions').click()
    await expect(page.locator('[data-filtered-empty]')).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
})
