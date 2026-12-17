import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { entryStates } from './content-state.ts'
import { swappedIn, swappedOut } from './page-swap.ts'
import { recordedVariants } from './recorded-variants.ts'
import { pressTab } from './tab-key.ts'
import { islandShowsItsList, showEveryVariant } from './variants-show-more.ts'

/** Every variant as its file describes it: the build lists one tile for each. */
const VARIANTS = recordedVariants()

/**
 * A short list of the Variants index, for a test that leaves the page by a tile: Firefox's work to leave the page grows
 * with the tiles it shows (its Reader View check, the view transition's picture of the content that leaves, the swap),
 * and leaving all 635 kept a loaded runner on the index past a read's 5 s (#881). The Effects area keeps nine, Elevation's
 * two among them.
 */
const SHORT_LIST = '?area=effects'

/** The area of each entry, by the entry's id (the last part of its address). */
const AREA_OF_ENTRY = new Map(
  entryStates().map(({ address, area }) => [address.split('/').at(-1), area]),
)

/**
 * Opens the Variants index and shows every tile the address's filters keep, past the first window, once its island
 * shows the address's list ({@link showEveryVariant} waits for it: an island that has not started would leave the
 * toggles looking pressable and doing nothing).
 *
 * @param page - The browser's page.
 * @param search - The query the address carries, with its `?`; none for the plain page.
 */
async function openVariants(page: Page, search = ''): Promise<void> {
  await page.goto(`/variants${search}`)
  await showEveryVariant(page)
}

/**
 * Serves the Variants index with a script halfway down its list, which the parser waits for: the rest of a long page
 * that a slow line or a busy machine has not read yet, while the island above the list starts.
 *
 * @param page - The browser's page, before it opens the Variants index.
 * @param scriptCame - Settles when the script may come and the parser go on; one that never settles holds the rest of
 *   the list back for good.
 */
async function holdTheListHalfway(
  page: Page,
  scriptCame: Promise<void>,
): Promise<void> {
  await page.route(
    (url) => url.pathname === '/variants',
    async (route) => {
      const html = await (await route.fetch()).text()
      const tiles = [...html.matchAll(/<li class="variants-tile"/gu)]
      const half = tiles[Math.floor(tiles.length / 2)]?.index ?? html.length
      await route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `${html.slice(0, half)}<script src="/hold-the-parser.js"></script>${html.slice(half)}`,
      })
    },
  )
  await page.route('**/hold-the-parser.js', async (route) => {
    await scriptCame
    await route.fulfill({ contentType: 'text/javascript', body: '' })
  })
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
 * Picks an area that has a variant and none of a platform, so that the two together match nothing.
 *
 * @param platform - The platform to leave out.
 * @returns The area's id.
 * @throws When every area that has a variant has one of the platform.
 */
function areaWithoutPlatform(platform: string): string {
  const areasWithVariants = new Set(
    VARIANTS.map(({ entry }) => AREA_OF_ENTRY.get(entry)),
  )
  const areasWithPlatform = new Set(
    VARIANTS.filter((variant) => variant.platform === platform).map(
      ({ entry }) => AREA_OF_ENTRY.get(entry),
    ),
  )
  const area = [...areasWithVariants].find(
    (candidate) => candidate !== undefined && !areasWithPlatform.has(candidate),
  )
  // A page whose every area has the platform could not show the empty state through these two filters
  if (area === undefined) {
    throw new Error(`Every area that has a variant has a ${platform} one.`)
  }
  return area
}

test('the Variants index lists every variant once, as a tile, the newest first', async ({
  page,
}) => {
  // Arrange
  const addedOf = new Map(VARIANTS.map(({ id, added }) => [id, added]))
  const newestDay = VARIANTS.map(({ added }) => added)
    .toSorted()
    .at(-1)

  // Act
  await openVariants(page)
  const ids = await shownIds(page)
  const days = ids.map((id) => addedOf.get(id) ?? '')

  // Assert
  expect(ids.toSorted()).toEqual(VARIANTS.map(({ id }) => id).toSorted())
  // The first tile is a variant of the newest day, and the day never rises from one tile to the next
  expect(days[0]).toBe(newestDay)
  expect(days).toEqual(days.toSorted().toReversed())
})

test('a tile shows the variant’s still with its title and one meta line, and opens its entry on that variant', async ({
  page,
}) => {
  // Arrange
  await openVariants(page, SHORT_LIST)
  const tile = page.locator('[data-variant-id="elevation--levels"]')

  // Act
  await expect(tile.getByText('Elevation', { exact: true })).toBeVisible()
  await expect(
    tile.getByText('Six named levels by shadow, by film and by tint', {
      exact: true,
    }),
  ).toBeVisible()
  // The meta line is three parts, drawn apart by a separator that stands only between two parts on one line
  await expect(tile.getByText('Effects', { exact: true })).toBeVisible()
  await expect(tile.getByText('original', { exact: true })).toBeVisible()
  await expect(tile.getByText('web', { exact: true })).toBeVisible()
  await expect(tile.locator('img')).toHaveAttribute(
    'src',
    '/stills/elevation--levels.png',
  )
  await tile.getByRole('link').click()

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/effects/elevation')
  await expect(page).toHaveURL(
    '/atlas/effects/elevation?variant=elevation--levels',
  )
  await expect(
    page.getByRole('heading', { level: 1, name: 'Elevation' }),
  ).toBeVisible()
  // Elevation's second tab: the address chose it, not the order
  await expect(
    page.getByRole('tab', {
      name: 'Six named levels by shadow, by film and by tint',
    }),
  ).toHaveAttribute('aria-selected', 'true')
})

// protects=a reader of /variants sees the order the page names, the newest first (the reviews' pr554-dr-101, pr554-wd-101,
// pr554-mi-101: no tile showed its day, and the next day's tiles started at A again with nothing to say why);
// fails_when=a tile shows no day, another day than its variant's, or a day under its meta line that a window cuts;
// no_claim=the words of the day, which `variants-index-view.test.ts` holds
for (const width of [390, 768, 1280] as const) {
  test(`at ${String(width)}px every tile shows the day its variant was added, under its meta line, as a time of that day`, async ({
    page,
  }) => {
    // Arrange
    const addedOf = Object.fromEntries(
      VARIANTS.map(({ id, added }) => [id, added]),
    )
    await page.setViewportSize({ width, height: 900 })
    await openVariants(page)

    // Act
    const days = await page
      .locator('[data-variant-tile]:visible')
      .evaluateAll((tiles) =>
        tiles.map((tile) => {
          const day = tile.querySelector('time')
          const meta = tile.querySelector('.variants-meta')
          const dayBox = day?.getBoundingClientRect()
          return {
            id: tile.getAttribute('data-variant-id') ?? '',
            day: day?.getAttribute('datetime') ?? 'no day',
            isUnderTheMetaLine:
              dayBox !== undefined &&
              meta !== null &&
              dayBox.height > 0 &&
              dayBox.top >= meta.getBoundingClientRect().bottom,
          }
        }),
      )
    const drawerPush = page.locator('[data-variant-id="drawer--push"] time')

    // Assert
    expect(days.length).toBe(VARIANTS.length)
    expect(
      days.filter(
        ({ id, day, isUnderTheMetaLine }) =>
          day !== addedOf[id] || !isUnderTheMetaLine,
      ),
    ).toEqual([])
    await expect(drawerPush).toBeVisible()
    await expect(drawerPush).toHaveText('Dec 2, 2026')
  })
}

test('the whole tile is the link’s target: a press on its picture opens the entry', async ({
  page,
}) => {
  // Arrange
  await openVariants(page, SHORT_LIST)
  const tile = page.locator('[data-variant-id="elevation--levels"]')

  // Act
  await tile.locator('img').click()

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/effects/elevation')
  await expect(page).toHaveURL(
    '/atlas/effects/elevation?variant=elevation--levels',
  )
})

test('the controls list only what a variant has, each value with the number of variants it shows', async ({
  page,
}) => {
  // Arrange
  const desktopCount = VARIANTS.filter(
    ({ platform }) => platform === 'desktop',
  ).length
  const originalCount = VARIANTS.filter(
    ({ origin }) => origin === 'original',
  ).length

  // Act
  await openVariants(page)

  // Assert
  await expect(
    page.getByRole('button', { name: `All ${VARIANTS.length}` }).first(),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.getByRole('button', { name: `Desktop ${desktopCount}` }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: `Original ${originalCount}` }),
  ).toBeVisible()
})

test('a press on a platform keeps its variants, writes the choice into the address and says how many are left', async ({
  page,
}) => {
  // Arrange
  const mobile = VARIANTS.filter(({ platform }) => platform === 'mobile')
  await openVariants(page)

  // Act
  await page.getByRole('button', { name: /^Mobile/u }).click()

  // Assert
  expect((await shownIds(page)).toSorted()).toEqual(
    mobile.map(({ id }) => id).toSorted(),
  )
  await expect(page).toHaveURL('/variants?platform=mobile')
  await expect(page.getByRole('button', { name: /^Mobile/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('status').filter({ hasText: 'of' })).toHaveText(
    `${mobile.length} variants of ${VARIANTS.length}`,
  )
})

test('the list of areas keeps the variants of the entries in one area, and "All areas" brings the rest back', async ({
  page,
}) => {
  // Arrange
  const inLayout = VARIANTS.filter(
    ({ entry }) => AREA_OF_ENTRY.get(entry) === 'layout',
  )
  await openVariants(page)
  const areas = page.getByRole('combobox', { name: 'Area' })

  // Act
  await areas.selectOption('layout')
  const idsInLayout = await shownIds(page)
  await areas.selectOption('')
  await showEveryVariant(page)

  // Assert
  expect(idsInLayout.toSorted()).toEqual(
    inLayout.map(({ id }) => id).toSorted(),
  )
  await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
    VARIANTS.length,
  )
  await expect(page).toHaveURL('/variants')
})

test('the three filters narrow one another, and "Clear filters" gives every variant back', async ({
  page,
}) => {
  // Arrange
  const desktopInLayout = VARIANTS.filter(
    ({ platform, entry, origin }) =>
      platform === 'desktop' &&
      origin === 'original' &&
      AREA_OF_ENTRY.get(entry) === 'layout',
  )
  await openVariants(page)

  // Act
  await page.getByRole('button', { name: /^Original/u }).click()
  await page.getByRole('button', { name: /^Desktop/u }).click()
  await page.getByRole('combobox', { name: 'Area' }).selectOption('layout')
  const idsNarrowed = await shownIds(page)
  const addressNarrowed = page.url()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await showEveryVariant(page)

  // Assert
  expect(idsNarrowed.toSorted()).toEqual(
    desktopInLayout.map(({ id }) => id).toSorted(),
  )
  expect(addressNarrowed).toContain(
    '/variants?origin=original&platform=desktop&area=layout',
  )
  await expect(page).toHaveURL('/variants')
  await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
    VARIANTS.length,
  )
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(
    0,
  )
})

test('a filter that matches nothing says "0 variants" and offers "Clear filters", which brings every variant back', async ({
  page,
}) => {
  // Arrange
  const area = areaWithoutPlatform('mobile')
  await openVariants(page, `?platform=mobile&area=${area}`)

  // Act
  const none = page.getByText('No variant matches these filters.')
  const zero = page.getByText(`0 variants of ${VARIANTS.length}`, {
    exact: true,
  })
  await expect(none).toBeVisible()
  await expect(zero).toBeVisible()
  const countBefore = await page.locator('[data-variant-tile]:visible').count()
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await showEveryVariant(page)

  // Assert
  expect(countBefore).toBe(0)
  await expect(zero).toHaveCount(0)
  await expect(none).toHaveCount(0)
  await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
    VARIANTS.length,
  )
})

test('an address that carries filters opens on the same list, with each control showing its choice, and keeps it on reload', async ({
  page,
}) => {
  // Arrange
  const original = VARIANTS.filter(
    ({ origin, platform }) => origin === 'original' && platform === 'desktop',
  )

  // Act
  await openVariants(page, '?origin=original&platform=desktop')
  const idsOnOpening = await shownIds(page)
  await page.reload()
  await islandShowsItsList(page)
  const idsAfterReload = await shownIds(page)

  // Assert
  expect(idsOnOpening.toSorted()).toEqual(
    original.map(({ id }) => id).toSorted(),
  )
  expect(idsAfterReload).toEqual(idsOnOpening)
  await expect(page.getByRole('button', { name: /^Desktop/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    page.getByRole('button', { name: /^Original/u }),
  ).toHaveAttribute('aria-pressed', 'true')
})

// protects=a reader of a filtered address on a slow line or a busy machine sees only the tiles the address keeps, those
// that arrive after the island has started too (#710: the island hid the tiles the parser had read, took the head line's
// marks away, and the tiles still to come stayed on screen, unfiltered, until the next press);
// fails_when=the island takes the tiles over before the parser has read the whole list, or the wait of this file passes
// while the list is still arriving;
// no_claim=how long the page takes to arrive
test('a filtered address whose list is still arriving when the island starts shows only the tiles it keeps, the late ones too', async ({
  page,
}) => {
  // Arrange
  const keptIds = VARIANTS.filter(
    ({ origin, platform }) => origin === 'original' && platform === 'desktop',
  ).map(({ id }) => id)
  let letTheRestCome = (): void => undefined
  await holdTheListHalfway(
    page,
    new Promise<void>((resolve) => {
      letTheRestCome = resolve
    }),
  )

  // Act
  await page.goto('/variants?origin=original&platform=desktop', {
    waitUntil: 'commit',
  })
  // The parser has reached the held script, halfway down the list, and the island has rendered the address's filters:
  // its count line is no longer the server's. A page held halfway never has its load event, so this waits for the page
  // as `goto` does, within the test's own limit
  await page
    .locator('[data-variant-tile]')
    .nth(Math.floor(VARIANTS.length / 2) - 1)
    .waitFor({ state: 'attached' })
  await page
    .getByText(`${keptIds.length} variants of ${VARIANTS.length}`, {
      exact: true,
    })
    .waitFor()
  const whileArriving = {
    tilesRead: await page.locator('[data-variant-tile]').count(),
    islandsWaitingForReact: await page.locator('astro-island[ssr]').count(),
    originMark: await page.locator('html').getAttribute('data-variants-origin'),
    tilesShownThatTheAddressRulesOut: (await shownIds(page)).filter(
      (id) => !keptIds.includes(id),
    ),
  }
  letTheRestCome()
  // The parser has read the rest of the page, every tile with it
  await page.waitForLoadState('domcontentloaded')
  await islandShowsItsList(page)
  const idsOnceArrived = await shownIds(page)

  // Assert
  expect(idsOnceArrived.toSorted()).toEqual(keptIds.toSorted())
  // Halfway down the list the island has started (the `ssr` wait would read here), and the marks still hide the tiles
  // the address rules out (the wait of this file would not)
  expect(whileArriving).toEqual({
    tilesRead: Math.floor(VARIANTS.length / 2),
    islandsWaitingForReact: 0,
    originMark: 'original',
    tilesShownThatTheAddressRulesOut: [],
  })
})

// protects=a reader who presses a filter while a long list is still arriving sees the tiles follow at once, those still
// to come too (#730: the tiles followed only once the whole list had come, seconds later on a slow line);
// fails_when=the island leaves the marks of the opening address while the parser is in the list, so that the tiles read
// so far and the late ones show what the press ruled out; no_claim=how long the page takes to arrive
test('a filter pressed while the list is still arriving shows on every tile at once, and on the tiles still to come', async ({
  page,
}) => {
  // Arrange
  const trialIds = VARIANTS.filter(({ origin }) => origin === 'trial').map(
    ({ id }) => id,
  )
  let letTheRestCome = (): void => undefined
  await holdTheListHalfway(
    page,
    new Promise<void>((resolve) => {
      letTheRestCome = resolve
    }),
  )
  await page.goto('/variants', { waitUntil: 'commit' })
  // The parser has reached the held script, halfway down the list, and the island renders the address's filters. A page
  // held halfway never has its load event, so this waits for the page as `goto` does, within the test's own limit
  await page
    .locator('[data-variant-tile]')
    .nth(Math.floor(VARIANTS.length / 2) - 1)
    .waitFor({ state: 'attached' })
  await page.locator('[data-variants-filters][data-filters-live]').waitFor()

  // Act
  await page.getByRole('button', { name: /^Trial/u }).click()
  await page
    .getByText(`${trialIds.length} variants of ${VARIANTS.length}`, {
      exact: true,
    })
    .waitFor()
  const whileArriving = {
    tilesRead: await page.locator('[data-variant-tile]').count(),
    tilesShownThatThePressRulesOut: (await shownIds(page)).filter(
      (id) => !trialIds.includes(id),
    ),
  }
  letTheRestCome()
  await page.waitForLoadState('domcontentloaded')
  await islandShowsItsList(page)
  const idsOnceArrived = await shownIds(page)

  // Assert
  expect(whileArriving).toEqual({
    tilesRead: Math.floor(VARIANTS.length / 2),
    tilesShownThatThePressRulesOut: [],
  })
  expect(idsOnceArrived.toSorted()).toEqual(trialIds.toSorted())
  await expect(page.getByRole('button', { name: /^Trial/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

// protects=a reader of a filtered address on a slow line never sees the controls say "All 635" over the tiles the
// address keeps (#730, the visual reviews of 2026-12-11: 13 s of "All 635" over 45 trial tiles); fails_when=the server's
// controls show while the island's script has not come, or the island's own controls do not show once it has;
// no_claim=how long the island's script takes to come
test("a filtered address whose island has not come shows no control that the tiles contradict, and the island's own controls once it comes", async ({
  page,
}) => {
  // Arrange
  const trialIds = VARIANTS.filter(({ origin }) => origin === 'trial').map(
    ({ id }) => id,
  )
  let letTheIslandCome = (): void => undefined
  const islandCame = new Promise<void>((resolve) => {
    letTheIslandCome = resolve
  })
  // The island's own module waits, as on a slow line: the page and its style are whole
  await page.route('**/_astro/VariantFilters.*.js', async (route) => {
    await islandCame
    await route.continue()
  })

  // Act
  await page.goto('/variants?origin=trial', { waitUntil: 'domcontentloaded' })
  const beforeTheIsland = {
    idsShown: (await shownIds(page)).toSorted(),
    allIsShown: await page
      .locator('.variants-chip')
      .filter({ hasText: /^All/u })
      .first()
      .isVisible(),
    countIsShown: await page.locator('.variants-count').isVisible(),
  }
  letTheIslandCome()
  await page.locator('[data-variants-filters][data-filters-live]').waitFor()
  await islandShowsItsList(page)

  // Assert
  expect(beforeTheIsland).toEqual({
    idsShown: trialIds.toSorted(),
    allIsShown: false,
    countIsShown: false,
  })
  await expect(page.getByRole('button', { name: /^Trial/u })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Trial/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(
    page.getByText(`${trialIds.length} variants of ${VARIANTS.length}`, {
      exact: true,
    }),
  ).toBeVisible()
})

// protects=a test that asks for every tile of a long list gets them all, never the list as it stood before the island
// took it over (#720: `showEveryVariant` waited for no `astro-island[ssr]` and looked once for "Show more", which React
// had not rendered yet, so it returned at once);
// fails_when=`showEveryVariant` returns before the island shows the address's list;
// no_claim=what the island shows, which the test above holds
test('showEveryVariant does not return on a page whose island has started while its list is still arriving', async ({
  page,
}) => {
  // Arrange
  const web = VARIANTS.filter(({ platform }) => platform === 'web')
  // A page built wrong: its list stops halfway for good, so the island never takes the tiles over
  await holdTheListHalfway(page, new Promise<void>(() => undefined))
  await page.goto('/variants?platform=web', { waitUntil: 'commit' })
  // The island has rendered the address's filters (the `ssr` wait and its one look for "Show more" would end here). A
  // page held halfway never has its load event, so this waits for the page as `goto` does, within the test's own limit
  await page
    .getByText(`${web.length} variants of ${VARIANTS.length}`, { exact: true })
    .waitFor()

  // Act
  const helperReturns = showEveryVariant(page)

  // Assert
  await expect(helperReturns).rejects.toThrow(/toHaveAttribute/u)
  // The list is longer than one window of 120 tiles, so "Show more" is what the helper would have had to press
  expect(web.length).toBeGreaterThan(120)
})

test('a value the page does not offer in the address is left out, so that a mistyped link shows every variant', async ({
  page,
}) => {
  // Arrange
  const search = '?origin=nowhere&area=nowhere'

  // Act
  await openVariants(page, search)

  // Assert
  await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
    VARIANTS.length,
  )
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(
    0,
  )
})

test('Back from an entry that a tile opened returns to the list with its filters kept', async ({
  page,
}) => {
  // Arrange
  const desktop = VARIANTS.filter(({ platform }) => platform === 'desktop')
  await openVariants(page, '?platform=desktop')
  const [firstId = ''] = await shownIds(page)

  // Act
  await page.locator(`[data-variant-id="${firstId}"]`).getByRole('link').click()
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedOut(page, '/variants')
  await expect(page).toHaveURL(new RegExp(`\\?variant=${firstId}$`, 'u'))
  await page.goBack()
  await islandShowsItsList(page)

  // Assert
  await expect(page).toHaveURL('/variants?platform=desktop')
  // The list takes its filters from the address once the page is back and its island has run
  await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
    desktop.length,
  )
  expect((await shownIds(page)).toSorted()).toEqual(
    desktop.map(({ id }) => id).toSorted(),
  )
  await expect(page.getByRole('button', { name: /^Desktop/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('the keyboard reaches every control in turn and presses a toggle with Space and with Enter', async ({
  page,
}) => {
  // Arrange
  await openVariants(page)
  // The Platform group stands on the three platforms a variant runs on, so that its toggles do not change with the
  // origins a build holds (a find or a trial adds a toggle to the Origin group)
  const platformToggles = page
    .getByRole('group', { name: 'Platform' })
    .getByRole('button')
  await platformToggles.first().focus()

  // Act
  await pressTab(page)
  const afterOneTab = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('Space')
  const addressAfterSpace = page.url()
  await pressTab(page)
  const afterTwoTabs = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('Enter')

  // Assert
  expect(afterOneTab).toContain('Web')
  expect(addressAfterSpace).toContain('/variants?platform=web')
  expect(afterTwoTabs).toContain('Desktop')
  await expect(page).toHaveURL('/variants?platform=desktop')
  // Enter on the next toggle takes the choice from the one Space made
  await expect(page.getByRole('button', { name: /^Desktop/u })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: /^Web/u })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
})

test('the keyboard chooses an area: a letter typed on the list picks the area that begins with it, and the tiles follow', async ({
  page,
}) => {
  // Arrange
  const inLayout = VARIANTS.filter(
    ({ entry }) => AREA_OF_ENTRY.get(entry) === 'layout',
  )
  await openVariants(page)
  await page.getByRole('combobox', { name: 'Area' }).focus()

  // Act
  await page.keyboard.type('Layout')

  // Assert
  await expect(page).toHaveURL('/variants?area=layout')
  expect((await shownIds(page)).toSorted()).toEqual(
    inLayout.map(({ id }) => id).toSorted(),
  )
})

test('the list of areas is a pill in every engine: 999px corners, no native look, a chevron of its own and the pill’s height', async ({
  page,
}) => {
  // Arrange
  await openVariants(page)
  const areas = page.getByRole('combobox', { name: 'Area' })

  // Act
  const look = await areas.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      radius: style.borderTopLeftRadius,
      appearance: style.appearance,
      hasChevron: style.backgroundImage.startsWith('url('),
      height: element.getBoundingClientRect().height,
      isTouch: matchMedia('(any-pointer: coarse)').matches,
    }
  })

  // Assert
  expect(look.radius).toBe('999px')
  expect(look.appearance).toBe('none')
  expect(look.hasChevron).toBe(true)
  // 40px for a pointer (`--hit-mouse`, the pill's height since #178), 44px on a screen a finger presses
  expect(look.height).toBe(look.isTouch ? 44 : 40)
})

test('the longest area name ends before the chevron begins, so that words and chevron never overlap', async ({
  page,
}) => {
  // Arrange
  await openVariants(page)
  const areas = page.getByRole('combobox', { name: 'Area' })

  // Act
  const room = await areas.evaluate(async (element) => {
    await document.fonts.ready
    // The list as wide as its words need: its own `min-width` would leave room that hides a padding too small
    element.style.minWidth = '0'
    element.style.width = 'auto'
    const style = getComputedStyle(element)
    const canvas = document.createElement('canvas').getContext('2d')
    // The two things the measure needs: a canvas to measure words with, and the select's options
    if (canvas === null || !(element instanceof HTMLSelectElement)) {
      throw new Error('no canvas, or the Area list is no select')
    }
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const widestWords = Math.max(
      ...[...element.options].map(
        (option) => canvas.measureText(option.text).width,
      ),
    )
    return {
      wordsEnd: parseFloat(style.paddingLeft) + widestWords,
      // The chevron is 12px wide and stands 16px in from the pill's end (`select.pill` of `theme.css`)
      chevronStart: element.getBoundingClientRect().width - 16 - 12,
    }
  })

  // Assert
  expect(room.wordsEnd).toBeLessThanOrEqual(room.chevronStart)
})

test('the chevron stays on the list of areas under the pointer, where a pointer hovers, and the list takes a shade lighter', async ({
  page,
}) => {
  // Arrange
  await openVariants(page)
  const areas = page.getByRole('combobox', { name: 'Area' })
  const canHover = await page.evaluate(
    () => matchMedia('(hover: hover)').matches,
  )

  // Act
  await areas.hover()

  // Assert
  // The shade eases in over a moment, so the colour is read until it has arrived: `--line-2` under a hovering pointer,
  // `--s4` on a touch screen, which keeps no hover
  await expect
    .poll(async () =>
      areas.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(canHover ? 'rgb(58, 58, 58)' : 'rgb(46, 46, 46)')
  expect(
    await areas.evaluate((element) =>
      getComputedStyle(element).backgroundImage.startsWith('url('),
    ),
  ).toBe(true)
})

test('the list of areas keeps the double ring of the focus mark when the keyboard reaches it: a 2px black shadow inside a 2px white outline', async ({
  page,
}) => {
  // Arrange
  await openVariants(page)
  // The last toggle of the Platform group, whichever platform a build ends it with (Mobile, then Terminal): the list of
  // areas is the next stop after it
  await page
    .getByRole('group', { name: 'Platform' })
    .getByRole('button')
    .last()
    .focus()

  // Act
  await pressTab(page)

  // Assert
  const areas = page.getByRole('combobox', { name: 'Area' })
  await expect(areas).toBeFocused()
  const ring = await areas.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      shadow: style.boxShadow,
      outline: `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor}`,
    }
  })
  expect(ring).toEqual({
    shadow: 'rgb(0, 0, 0) 0px 0px 0px 2px',
    outline: '2px solid rgb(255, 255, 255)',
  })
})

test('a long list shows its first 120 tiles and "Show more" under them, which shows 120 more and moves the focus to the first of them', async ({
  page,
}) => {
  // Arrange
  await page.goto('/variants')
  await islandShowsItsList(page)
  const tiles = page.locator('[data-variant-tile]:visible')
  const more = page
    .locator('[data-variants-more]')
    .getByRole('button', { name: 'Show more' })
  const countAtFirst = await tiles.count()

  // Act
  await more.focus()
  await page.keyboard.press('Enter')

  // Assert
  expect(countAtFirst).toBe(120)
  await expect(tiles).toHaveCount(240)
  // The first tile the press brought has the focus: the reader goes on where the list went on
  const focusedTile = await page.evaluate(
    () =>
      document.activeElement
        ?.closest('[data-variant-tile]')
        ?.getAttribute('data-variant-id') ?? null,
  )
  const ids = await tiles.evaluateAll((shown) =>
    shown.map((tile) => tile.getAttribute('data-variant-id') ?? ''),
  )
  expect(focusedTile).toBe(ids[120])
})

test('a filtered address paints only the tiles it keeps from the first frame, before the island has started', async ({
  page,
}) => {
  // Arrange
  const desktop = VARIANTS.filter(({ platform }) => platform === 'desktop')
  // The island's script never comes, so what shows is what the head line and the page's style alone paint
  await page.route('**/_astro/*.js', async (route) => {
    await route.abort()
  })

  // Act
  await page.goto('/variants?platform=desktop')
  const ids = await shownIds(page)

  // Assert
  expect(ids.toSorted()).toEqual(desktop.map(({ id }) => id).toSorted())
  await expect(page.locator('html')).toHaveAttribute(
    'data-variants-platform',
    'desktop',
  )
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on a toggle filters the tiles and a tap on "Clear filters" gives them back', async ({
    page,
  }) => {
    // Arrange
    const desktop = VARIANTS.filter(({ platform }) => platform === 'desktop')
    await openVariants(page)

    // Act
    await page.getByRole('button', { name: /^Desktop/u }).tap()
    const idsFiltered = await shownIds(page)
    await page.getByRole('button', { name: 'Clear filters' }).tap()
    await showEveryVariant(page)

    // Assert
    expect(idsFiltered.toSorted()).toEqual(
      desktop.map(({ id }) => id).toSorted(),
    )
    await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
      VARIANTS.length,
    )
  })

  test('a tap on a tile opens its entry on that variant', async ({ page }) => {
    // Arrange
    await openVariants(page, SHORT_LIST)

    // Act
    await page
      .locator('[data-variant-id="elevation--levels"]')
      .getByRole('link')
      .tap()

    // Assert
    // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
    await swappedIn(page, '/atlas/effects/elevation')
    await expect(page).toHaveURL(
      '/atlas/effects/elevation?variant=elevation--levels',
    )
  })

  test('the page has no horizontal overflow at 390 px, with a filter chosen as well', async ({
    page,
  }) => {
    // Arrange
    await openVariants(page, '?platform=web')

    // Act
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )

    // Assert
    expect(overflow).toBeLessThanOrEqual(0)
  })
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('the page lists every variant, and says that the filters do not answer', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/variants')

    // Act
    const notice = page.getByText(
      'Part of this page did not load: the filters may not answer.',
    )

    // Assert
    await expect(notice).toBeVisible()
    await expect(page.locator('[data-variant-tile]:visible')).toHaveCount(
      VARIANTS.length,
    )
  })
})

test('switching Origin from All to Trial at 1280px keeps the Area select and tile grid steady without a vertical jump', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/variants')
  await islandShowsItsList(page)
  const positions = async (): Promise<{ areaTop: number; gridTop: number }> =>
    page.evaluate(() => ({
      areaTop: Math.round(
        (
          document.querySelector('#variants-area') ?? document.body
        ).getBoundingClientRect().top,
      ),
      gridTop: Math.round(
        (
          document.querySelector('.variants-grid') ?? document.body
        ).getBoundingClientRect().top,
      ),
    }))
  const before = await positions()

  // Act
  await page.getByRole('button', { name: /^Trial/u }).click()
  await expect(page).toHaveURL('/variants?origin=trial')
  const after = await positions()
  const countPaddingLeft = await page
    .locator('.variants-chip[aria-pressed="true"] .variants-chip-count')
    .first()
    .evaluate((element) => getComputedStyle(element).paddingLeft)

  // Assert
  expect(after.areaTop).toBe(before.areaTop)
  expect(after.gridTop).toBe(before.gridTop)
  expect(countPaddingLeft).toBe('0px')
})

/**
 * Reads where every control of the Variants filters stands: each pill of Origin and of Platform and the list of areas,
 * in the page's order, as `left,top width×height` to a tenth of a pixel.
 *
 * @param page - The browser's page, on the Variants index.
 * @returns One box for each control.
 */
async function filterBoxes(page: Page): Promise<string[]> {
  return page
    .locator('[data-variants-filters] .variants-chip, #variants-area')
    .evaluateAll((controls) =>
      controls.map((control) => {
        const box = control.getBoundingClientRect()
        return `${box.left.toFixed(1)},${box.top.toFixed(1)} ${box.width.toFixed(1)}×${box.height.toFixed(1)}`
      }),
    )
}

/** The pills a reader presses on the Variants index, in turn, each with its group and its words without the count. */
const FILTER_PRESSES = [
  { group: 'Origin', label: 'Found' },
  { group: 'Platform', label: 'Desktop' },
  { group: 'Platform', label: 'Mobile' },
  { group: 'Platform', label: 'Terminal' },
  { group: 'Platform', label: 'Web' },
  { group: 'Origin', label: 'Original' },
  { group: 'Origin', label: 'Trial' },
  { group: 'Platform', label: 'All' },
  { group: 'Origin', label: 'All' },
] as const

// Each window is a test of its own
for (const width of [390, 768, 1024, 1280, 1440] as const) {
  // protects=a press on a filter pill leaves that pill and every other control of the filters where they stood, so that
  // a reader who presses again where they pressed hits the same pill (#1037, the reviews' v1-mi-752: at 1280px the
  // Origin pills on Platform's line changed the digits of their counts and slid Web 55px off the pointer);
  // fails_when=a count's digits change a pill's width, or the list of areas' width; no_claim=the tiles under the
  // filters, which the press filters
  test(`a press on any filter pill of the Variants index leaves every pill and the list of areas where they stood: ${String(width)}px (#1037)`, async ({
    page,
  }, testInfo) => {
    // Arrange
    const hasTouch = testInfo.project.use.hasTouch === true
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/variants')
    await expect(page.locator('[data-variants-filters]')).toHaveAttribute(
      'data-filters-live',
      '',
    )
    const moves: string[] = []

    // Act
    // Each press is read on its own: the boxes before it, then once the pill says it is chosen
    for (const { group, label } of FILTER_PRESSES) {
      const pill = page
        .getByRole('group', { name: group })
        .getByRole('button', { name: new RegExp(`^${label} \\d+$`, 'u') })
      const before = await filterBoxes(page)
      const { x, y } = await pill.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
      })
      // A finger taps; a mouse clicks where it rests
      await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
      await expect(pill).toHaveAttribute('aria-pressed', 'true')
      const after = await filterBoxes(page)
      const moved = after.filter((box, index) => box !== before[index]).length
      moves.push(`${group} ${label}: ${String(moved)} moved`)
    }

    // Assert
    expect(moves).toEqual([
      'Origin Found: 0 moved',
      'Platform Desktop: 0 moved',
      'Platform Mobile: 0 moved',
      'Platform Terminal: 0 moved',
      'Platform Web: 0 moved',
      'Origin Original: 0 moved',
      'Origin Trial: 0 moved',
      'Platform All: 0 moved',
      'Origin All: 0 moved',
    ])
  })
}
