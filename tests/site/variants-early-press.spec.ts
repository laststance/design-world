import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { entryStates } from './content-state.ts'
import { recordedVariants } from './recorded-variants.ts'
import { islandShowsItsList } from './variants-show-more.ts'

/** Every variant as its file describes it: the build lists one tile for each. */
const VARIANTS = recordedVariants()

/** The area of each entry, by the entry's id (the last part of its address). */
const AREA_OF_ENTRY = new Map(
  entryStates().map(({ address, area }) => [address.split('/').at(-1), area]),
)

/**
 * Holds the filters' island back, as a slow line does: the page, its tiles, its style and the server's controls are
 * whole, and the island's own module waits until the test lets it come.
 *
 * @param page - The browser's page, before it opens the Variants index.
 * @returns The function that lets the island's module come.
 */
async function holdTheIsland(page: Page): Promise<() => void> {
  let letTheIslandCome = (): void => undefined
  const islandMayCome = new Promise<void>((resolve) => {
    letTheIslandCome = resolve
  })
  await page.route('**/_astro/VariantFilters.*.js', async (route) => {
    await islandMayCome
    await route.continue()
  })
  return (): void => {
    letTheIslandCome()
  }
}

/**
 * Waits until the router has swapped in the page of a path: the page's own mark of the page on screen (`data-page-path`,
 * which `page-moves-line.ts` writes once the swap has ended), bounded by the test's limit alone. The swap of the Variants
 * index's 635 tiles outran an `expect`'s 5 s on a loaded iPad runner (#1101), so no read waits for it by an `expect`.
 *
 * The tests of a move of the router call it before they read the page it brings.
 *
 * @param page - The browser's page.
 * @param path - The path of the page the router brings.
 *
 * @example
 * ```ts
 * await swappedIn(page, '/variants')
 * ```
 */
async function swappedIn(page: Page, path: string): Promise<void> {
  await page.waitForFunction(
    (expected) => document.documentElement.dataset.pagePath === expected,
    path,
  )
}

/**
 * Lists the ids of the tiles on screen, in the order they stand.
 *
 * @param page - The browser's page, on the Variants index.
 * @returns The variants' ids.
 */
async function shownIds(page: Page): Promise<string[]> {
  return page
    .locator('[data-variant-tile]:visible')
    .evaluateAll((tiles) =>
      tiles.map((tile) => tile.getAttribute('data-variant-id') ?? ''),
    )
}

/**
 * Reads the query of the page's address.
 *
 * @param page - The browser's page.
 * @returns The query, with its `?`, or an empty string.
 */
function searchOf(page: Page): string {
  return new URL(page.url()).search
}

// protects=a reader on a slow line who presses a filter that stands drawn before its island has come gets the filter
// (#882, the visual reviews' pr860-dr-101: a tap on Trial at 2.3 s left All pressed and the whole list, and the island
// came at 5.8 s with nothing of the tap); fails_when=a press on the server's chip does nothing until the island comes, or
// the island comes with "All" pressed; no_claim=how long the island takes to come
test('a press on Trial before the filters’ island has come is kept: the list shows only the trials at once, and the island comes with Trial pressed at ?origin=trial', async ({
  page,
}) => {
  // Arrange
  const trialIds = VARIANTS.filter(({ origin }) => origin === 'trial')
    .map(({ id }) => id)
    .toSorted()
  const letTheIslandCome = await holdTheIsland(page)
  await page.goto('/variants', { waitUntil: 'domcontentloaded' })
  const controls = page.locator('[data-variants-filters]')

  // Act
  await expect(controls).not.toHaveAttribute('data-filters-live')
  await page.getByRole('button', { name: /^Trial/u }).click()
  const beforeTheIsland = {
    search: searchOf(page),
    idsShown: (await shownIds(page)).toSorted(),
    isIslandLive: await controls.evaluate((root) =>
      root.hasAttribute('data-filters-live'),
    ),
  }
  letTheIslandCome()
  await expect(controls).toHaveAttribute('data-filters-live')
  await islandShowsItsList(page)

  // Assert
  expect(beforeTheIsland).toEqual({
    search: '?origin=trial',
    idsShown: trialIds,
    isIslandLive: false,
  })
  await expect(page.getByRole('button', { name: /^Trial/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    page.getByRole('button', { name: /^All/u }).first(),
  ).toHaveAttribute('aria-pressed', 'false')
  expect(searchOf(page)).toBe('?origin=trial')
  expect((await shownIds(page)).toSorted()).toEqual(trialIds)
})

// protects=an area picked from the list before the island has come is not lost either (#882); fails_when=the server's
// list of areas changes its value and nothing else, and the island comes with "All areas"; no_claim=the phone's own
// picker, which Playwright drives through the element
test('an area picked before the filters’ island has come is kept: the list shows only that area’s variants at once, and the island comes with the area chosen', async ({
  page,
}) => {
  // Arrange
  const layoutIds = VARIANTS.filter(
    ({ entry }) => AREA_OF_ENTRY.get(entry) === 'layout',
  )
    .map(({ id }) => id)
    .toSorted()
  const letTheIslandCome = await holdTheIsland(page)
  await page.goto('/variants', { waitUntil: 'domcontentloaded' })
  const controls = page.locator('[data-variants-filters]')
  const areas = page.getByLabel('Area', { exact: true })

  // Act
  await expect(controls).not.toHaveAttribute('data-filters-live')
  await areas.selectOption('layout')
  const beforeTheIsland = {
    search: searchOf(page),
    idsShown: (await shownIds(page)).toSorted(),
  }
  letTheIslandCome()
  await expect(controls).toHaveAttribute('data-filters-live')
  await islandShowsItsList(page)

  // Assert
  expect(beforeTheIsland).toEqual({
    search: '?area=layout',
    idsShown: layoutIds,
  })
  await expect(areas).toHaveValue('layout')
  expect(searchOf(page)).toBe('?area=layout')
  expect((await shownIds(page)).toSorted()).toEqual(layoutIds)
})

// protects=a reader who presses Back from the Variants index on a slow line, and taps a filter before the page Back goes
// to has swapped in, lands on that page with its own address (#892, CodeRabbit's review of #890: the early press wrote
// ?origin=trial over the entry's ?variant=drawer--push); fails_when=the line writes an early press into an address that
// is no longer the index's; no_claim=how long the router takes to bring the page in
test('a press on Trial once Back has put the entry’s address in the bar, before the router swaps the entry in, leaves the entry its own address', async ({
  page,
}) => {
  // Arrange
  await holdTheIsland(page)
  await page.goto('/atlas/components/drawer?variant=drawer--push')
  // The router brings the index in, so that Back is a move of the router's and not a load of the browser's
  await page.evaluate(() => {
    document.querySelector<HTMLAnchorElement>('a[href="/variants"]')?.click()
  })
  await swappedIn(page, '/variants')
  await expect(page.locator('[data-variants-filters]')).toBeVisible()
  let letTheEntryCome = (): void => undefined
  const entryMayCome = new Promise<void>((resolve) => {
    letTheEntryCome = resolve
  })
  await page.route(
    (url) => url.pathname === '/atlas/components/drawer',
    async (route) => {
      await entryMayCome
      await route.continue()
    },
  )

  // Act
  await page.evaluate(() => {
    history.back()
  })
  // Back has put the entry's address in the bar, and the index stands on screen until the entry comes
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/atlas/components/drawer')
  await page.getByRole('button', { name: /^Trial/u }).click()
  const whileTheEntryComes = new URL(page.url()).search
  letTheEntryCome()
  await swappedIn(page, '/atlas/components/drawer')
  await expect(page.locator('[data-variants-filters]')).toHaveCount(0)

  // Assert
  expect(whileTheEntryComes).toBe('?variant=drawer--push')
  expect(new URL(page.url()).search).toBe('?variant=drawer--push')
})
