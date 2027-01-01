import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { swappedIn } from './page-swap.ts'
import { islandShowsItsList } from './variants-show-more.ts'

/** What the picture of the page that leaves holds, read as the router swaps the next page in. */
interface LeavingPicture {
  /** Whether the content column itself is named, as one picture. */
  readonly isColumnWhole: boolean
  /** How many parts of the column are named in its place. */
  readonly parts: number
  /** From the top of the highest named box to the foot of the lowest, in windows. */
  readonly spanInWindows: number
}

/**
 * Notes, as the router swaps the next page in, the boxes of the content column the browser took its picture of: the
 * old page still stands, its names given. Read with {@link leavingPictureOf} once the next page has come.
 *
 * @param page - The browser's page, on the page the reader is about to leave.
 */
async function noteTheLeavingPicture(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.addEventListener(
      'astro:before-swap',
      () => {
        const column = document.querySelector('#blume-content')
        // The picture of the content: the column's own name, or the names of its parts (a shared title and the stage's
        // view are pictures of their own, which move to the next page)
        const named = [
          ...(column === null ? [] : [column]),
          ...(column?.querySelectorAll('*') ?? []),
        ].filter((element) =>
          /^page-(content|part-\d+)$/u.test(
            getComputedStyle(element).viewTransitionName,
          ),
        )
        const boxes = named.map((element) => element.getBoundingClientRect())
        const top = Math.min(...boxes.map((box) => box.top))
        const foot = Math.max(...boxes.map((box) => box.bottom))
        const picture = {
          isColumnWhole: column !== null && named.includes(column),
          parts: named.filter((element) => element !== column).length,
          spanInWindows: Math.round(((foot - top) / innerHeight) * 10) / 10,
        }
        Object.assign(window, { leavingPicture: JSON.stringify(picture) })
      },
      { once: true },
    )
  })
}

/**
 * Reads what {@link noteTheLeavingPicture} noted.
 *
 * @param page - The browser's page, on the page the reader reached.
 * @returns What the picture held.
 */
async function leavingPictureOf(page: Page): Promise<LeavingPicture> {
  const noted = await page.evaluate(() =>
    String(Reflect.get(window, 'leavingPicture') ?? 'null'),
  )
  return JSON.parse(noted)
}

// protects=a press on a tile of a long Variants index opens the entry without the browser drawing the whole list first
// (#900: WebKit drew a picture of the column, 66 windows tall at 1280 by 720 with every tile shown, and a press waited
// 600ms on it); fails_when=the page that leaves is a picture of more than the window shows and a window above and below
// it; no_claim=how long the press takes, which no runner's clock can hold (scripts/specimens/measure-tile-press.ts measures it on
// the whole list, which this test leaves alone: Firefox's own work to leave 635 tiles outlasts a read on a loaded
// runner, #898)
test('a tile pressed on the Variants index, a column of many windows, leaves a picture of what the window shows, never of the whole list', async ({
  page,
}) => {
  // Arrange
  await page.goto('/variants')
  await islandShowsItsList(page)
  // A tile halfway down the first window of tiles, with tiles above and below the window
  const tile = page.locator('[data-variant-tile]:visible').nth(60)
  await tile.scrollIntoViewIfNeeded()
  const address = await tile.getByRole('link').getAttribute('href')
  await noteTheLeavingPicture(page)

  // Act
  await tile.locator('img').click()
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, new URL(address ?? '', 'http://localhost').pathname)
  await expect(page).toHaveURL(address ?? '')
  const picture = await leavingPictureOf(page)

  // Assert
  expect(picture.isColumnWhole).toBe(false)
  expect(picture.parts).toBeGreaterThan(0)
  expect(picture.spanInWindows).toBeLessThanOrEqual(3)
})

// protects=a page of a few windows leaves as it always did, its whole column one picture (DESIGN.md, "Focus and motion");
// fails_when=a short page leaves in parts or with no picture; no_claim=the look of the move, which the videos of the pull
// request judge
test('an entry of a few windows leaves as one picture of its whole column', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await noteTheLeavingPicture(page)

  // Act
  await page.evaluate(() => {
    document.querySelector<HTMLAnchorElement>('a[href="/variants"]')?.click()
  })
  await swappedIn(page, '/variants')
  await expect(page).toHaveURL('/variants')
  const picture = await leavingPictureOf(page)

  // Assert
  expect(picture.isColumnWhole).toBe(true)
  expect(picture.parts).toBe(0)
})
