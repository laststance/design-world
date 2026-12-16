import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'

/**
 * A list whose removed items leave their rooms (the hook of `specimens/shared/use-held-rooms.ts`) lets the rooms
 * go only when the reader is done with it: when a mouse that pressed leaves the list, or at a finger's next press outside
 * it. The list's box keeps the height it had for the press, so that the rooms closing up moves nothing below it
 * (`DESIGN.md`, "A press holds in every state of its specimen"). A timer of 1.5 seconds let a finger's rooms go before,
 * and WebKit let them go too when the page scrolled under the point a finger touched (a leave of a mouse): the press
 * sweep's finger found the advanced search's next field 108px up (#914), the rule editor's "Value of rule 7" 122px up
 * and the resource list's next Remove 66px up (#920).
 */

/** The page of the advanced search specimen. */
const SEARCH_PAGE = '/specimens/property-filter--form-and-query-line'

/** The field of the advanced search's form that stands right under its applied filters on a phone and on a laptop. */
const FIELD_BELOW = 'All of these words'

/** Longer than any pause a finger takes between two presses, and than the 1.5 seconds of the old timer, in ms. */
const LONG_PAUSE_MS = 5_000

/**
 * Opens a specimen page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where an element stands in the page. The read lays the page out first, and it needs no frame, which a held clock
 * would never draw.
 *
 * @param element - The element.
 * @returns Its top, in px from the window's top.
 */
async function topOf(element: Locator): Promise<number> {
  return element.evaluate((node) => node.getBoundingClientRect().top)
}

/** A list of removable items, as a finger meets it on a phone. */
interface HeldList {
  /** The specimen page. */
  readonly address: string
  /** What the reader does first so that the list has items, if it has none on arrival. */
  readonly fill?: (page: Page) => Promise<void>
  /** The Remove button the finger taps. */
  readonly remove: (page: Page) => Locator
  /** A Remove button of the same list after the one tapped, which the finger aims at next. */
  readonly next: (page: Page) => Locator
}

/** The four lists that hold the rooms of their removed items. */
const HELD_LISTS: readonly HeldList[] = [
  {
    address: SEARCH_PAGE,
    remove: (page) =>
      page.getByRole('button', { name: 'Remove design', exact: true }),
    next: (page) => page.locator('[data-chip-remove]').last(),
  },
  {
    address: '/specimens/applied-filters--catalogue',
    fill: async (page): Promise<void> => {
      // Each value's check box adds its chip, in the fixed order of the groups
      for (const value of ['Lamps', 'Oak', 'White']) {
        await page.getByRole('checkbox', { name: value, exact: true }).click()
      }
    },
    remove: (page) =>
      page.getByRole('button', { name: 'Remove filter: Lamps', exact: true }),
    next: (page) =>
      page.getByRole('button', { name: 'Remove filter: White', exact: true }),
  },
  {
    address: '/specimens/rule-editor--smart-folder',
    remove: (page) =>
      page.getByRole('button', { name: 'Remove rule 1', exact: true }),
    next: (page) =>
      page.locator('[data-editor] [data-focus-key$=":remove"]').last(),
  },
  {
    address: '/specimens/list--resource-list-with-undo',
    remove: (page) =>
      page.getByRole('button', { name: /^Remove Notes on tide tables/u }),
    next: (page) =>
      page.getByRole('button', { name: /^Remove Colour contrast checker/u }),
  },
]

// A finger in a phone's window, in every project
test.describe('with a finger in a phone window', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  // One test for each list that holds rooms
  for (const list of HELD_LISTS) {
    // protects=a finger that removes an item and waits finds the next item's Remove where it stood, and its next press elsewhere lets the room go with nothing below the list moving (#920: the rule editor's "Value of rule 7" 122px up, the resource list's next Remove 66px up); fails_when=a timer lets the room go, or the list's box grows shorter when it does; no_claim=a mouse, which lets the rooms go as it leaves
    test(`${list.address}: a finger that removes an item finds the next one where it stood however long it waits, and its press elsewhere moves nothing below the list`, async ({
      page,
    }) => {
      // Arrange
      await page.clock.install()
      await openSpecimen(page, list.address)
      await list.fill?.(page)
      // The page's timers stand still from here, and run only as far as the test turns them
      await holdThePageClock(page)
      const heading = page.getByRole('heading', { level: 1 }).first()
      const states = page.getByRole('heading', {
        name: 'States',
        exact: true,
        level: 2,
      })
      const nextBefore = await topOf(list.next(page))
      await list.remove(page).tap()
      await expect(page.locator('[data-room]')).toHaveCount(1)

      // Act
      await turnThePageClock(page, LONG_PAUSE_MS)
      const roomsAfterPause = await page.locator('[data-room]').count()
      const nextAfterPause = await topOf(list.next(page))
      const statesBefore = await topOf(states)
      await heading.tap()

      // Assert
      expect(roomsAfterPause).toBe(1)
      expect(Math.abs(nextAfterPause - nextBefore)).toBeLessThanOrEqual(1)
      await expect(page.locator('[data-room]')).toHaveCount(0)
      expect(
        Math.abs((await topOf(states)) - statesBefore),
      ).toBeLessThanOrEqual(1)
    })
  }

  // protects=a finger that removes every applied filter, then taps the field under them, finds the field where it stood as the list lets the chips' rooms go (#914: 108px higher in WebKit); fails_when=the applied filters grow shorter when their rooms go; no_claim=Clear all, which lets the room go from above the list
  test('a finger that removes every applied filter and taps the field below finds it where it stood as the list lets the rooms go', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, SEARCH_PAGE)
    const field = page.getByLabel(FIELD_BELOW, { exact: true })
    const removes = page.locator('[data-chip-remove]')
    await expect(removes).toHaveCount(7)
    // Each tap leaves its chip's room, so the next chip's Remove stands where it was
    for (let left = 7; left > 0; left -= 1) {
      await removes.first().tap()
      await expect(removes).toHaveCount(left - 1)
    }
    await expect(page.locator('[data-room]')).toHaveCount(7)
    // The field stands in the middle of the window, as the press sweep brings a control before it presses: a field at the
    // window's foot is scrolled into view by its focus
    await field.evaluate((element) => {
      element.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
    await expect(page.locator('[data-room]')).toHaveCount(7)
    const fieldBefore = await topOf(field)

    // Act
    await field.tap()

    // Assert
    await expect(page.locator('[data-room]')).toHaveCount(0)
    await expect(page.getByText('No filter is applied yet.')).toBeVisible()
    expect(Math.abs((await topOf(field)) - fieldBefore)).toBeLessThanOrEqual(1)
    await expect(field).toBeFocused()
  })
})

// A mouse in a laptop's window
test.describe('with a mouse in a laptop window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  // protects=a mouse that removes every applied filter and goes down to the field under them finds the field where it stood as the list lets the chips' rooms go on its leaving (#914); fails_when=the applied filters grow shorter when the pointer leaves them; no_claim=Clear all, which lets the room go from above the list
  test("a mouse that removes every applied filter and goes down to the field below finds it where it stood when the list lets the chips' rooms go", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, SEARCH_PAGE)
    const field = page.getByLabel(FIELD_BELOW, { exact: true })
    const removes = page.locator('[data-chip-remove]')
    await expect(removes).toHaveCount(7)
    // Each click leaves its chip's room while the pointer stays over the list
    for (let left = 7; left > 0; left -= 1) {
      await removes.first().click()
      await expect(removes).toHaveCount(left - 1)
    }
    await expect(page.locator('[data-room]')).toHaveCount(7)
    await expect(field).toBeInViewport()
    const fieldBefore = await topOf(field)

    // Act
    await field.hover()

    // Assert
    await expect(page.locator('[data-room]')).toHaveCount(0)
    await expect(page.getByText('No filter is applied yet.')).toBeVisible()
    expect(Math.abs((await topOf(field)) - fieldBefore)).toBeLessThanOrEqual(1)
  })
})
