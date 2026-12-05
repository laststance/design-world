import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { entryStates } from './content-state.ts'

/** Every entry as its file describes it: the index lists each one by its title. */
const ENTRIES = entryStates()

/** The order of the page's alphabet: letters before case, digits as numbers (`compareRows` of `a-to-z.ts`). */
const ALPHABET = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

/** One name of a group as the browser draws it: what it says and where its row stands in the window. */
interface PlacedName {
  readonly name: string
  readonly left: number
  readonly top: number
}

/**
 * Finds the group that has the most names. It is the group in which a column that reads wrong, or a wrapped name, shows
 * most.
 *
 * @param page - The browser's page, on the A to Z index.
 * @returns The group's section; the first of two of a size.
 */
async function largestGroupOf(page: Page): Promise<Locator> {
  const headingId = await page
    .locator('[data-a-to-z-page] section.a-to-z-group')
    .evaluateAll(
      (groups) =>
        groups
          .reduce((most, group) =>
            group.querySelectorAll('li').length >
            most.querySelectorAll('li').length
              ? group
              : most,
          )
          .getAttribute('aria-labelledby') ?? '',
    )
  return page.locator(`section[aria-labelledby="${headingId}"]`)
}

/**
 * Reads the names of a group in the order of the markup, each with where its row stands in the window.
 *
 * @param group - The group's section.
 * @returns The group's names.
 */
async function namesOf(group: Locator): Promise<PlacedName[]> {
  return group.locator('li').evaluateAll((rows) =>
    rows.map((row) => {
      const box = row.getBoundingClientRect()
      return {
        name: row.querySelector('.a-to-z-name')?.textContent ?? '',
        left: Math.round(box.left),
        top: Math.round(box.top),
      }
    }),
  )
}

/**
 * Splits a group's names into the columns the browser drew, the leftmost first, each from its top to its bottom.
 *
 * @param placed - The group's names with where their rows stand.
 * @returns The names of each column.
 */
function columnsOf(placed: readonly PlacedName[]): string[][] {
  const byLeft = Map.groupBy(placed, ({ left }) => left)
  return [...byLeft.entries()]
    .toSorted(([first], [second]) => first - second)
    .map(([, names]) =>
      names
        .toSorted((first, second) => first.top - second.top)
        .map(({ name }) => name),
    )
}

test('the A to Z index lists every entry once under its own letter, and each row opens its entry', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/a-z')
  const entryRows = page.locator('[data-a-to-z-page] [data-kind="entry"]')

  // Act
  const titles = await entryRows
    .locator('.a-to-z-name')
    .evaluateAll((names) => names.map((name) => name.textContent))
  const addresses = await entryRows
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))

  // Assert
  await expect(entryRows).toHaveCount(ENTRIES.length)
  expect(titles.toSorted()).toEqual(
    ENTRIES.map(({ title }) => title).toSorted(),
  )
  expect(addresses.toSorted()).toEqual(
    ENTRIES.map(({ address }) => address).toSorted(),
  )
})

test('an other name stands under its own letter as a pointer to its entry: "slide-over" under S points to Drawer and opens it', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/a-z')
  const sectionS = page.locator('section[aria-labelledby="letter-s"]')
  const pointer = sectionS.getByRole('link', { name: 'slide-over → Drawer' })

  // Act
  await expect(pointer).toBeVisible()
  await expect(pointer).toHaveAttribute('href', '/atlas/components/drawer')
  await pointer.click()

  // Assert
  await expect(page).toHaveURL('/atlas/components/drawer')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

test('the letters at the top link to the letters’ groups, and only the letters that have a name are there', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/a-z')
  const letters = page.getByRole('navigation', { name: 'Jump to a letter' })
  const lettersWithAName = await page
    .locator('[data-a-to-z-page] section h2')
    .evaluateAll((headings) => headings.map((heading) => heading.id))

  // Act
  await letters.getByRole('link', { name: 'D', exact: true }).click()

  // Assert
  await expect(page).toHaveURL('/atlas/a-z#letter-d')
  await expect(page.locator('#letter-d')).toBeInViewport()
  const linkTargets = await letters
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
  expect(linkTargets).toEqual(lettersWithAName.map((id) => `#${id}`))
  // A letter of A to Z that the page has no group for, whatever the catalog holds today, is no link: the letters never
  // offer a group that is empty (the loop is empty while every letter has a name, and `a-to-z.test.ts` holds that case)
  const lettersWithNoGroup = [...'abcdefghijklmnopqrstuvwxyz'].filter(
    (letter) => !lettersWithAName.includes(`letter-${letter}`),
  )
  expect(
    linkTargets.filter((target) =>
      lettersWithNoGroup.some((letter) => target === `#letter-${letter}`),
    ),
  ).toEqual([])
})

test('the Atlas index leads to the A to Z index with "Browse all entries"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas')

  // Act
  await page.getByRole('link', { name: 'Browse all entries' }).click()

  // Assert
  await expect(page).toHaveURL('/atlas/a-z')
  await expect(
    page.getByRole('heading', { level: 1, name: 'A to Z' }),
  ).toBeVisible()
})

test('the A to Z index has no horizontal overflow at 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const overflows: number[] = []

  // Act
  // The three widths the site is designed for
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/atlas/a-z')
    overflows.push(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
  }

  // Assert
  expect(overflows.map((overflow) => Math.max(overflow, 0))).toEqual([0, 0, 0])
})

// The two widths where the names stand in columns: two from 36rem of the list and three from 55rem
for (const { width, columnCount } of [
  { width: 768, columnCount: 2 },
  { width: 1280, columnCount: 3 },
]) {
  test(`the names of the largest group read down each column in alphabetical order, and each column goes on with the name after the last of the one before (${width} px, ${columnCount} columns)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/atlas/a-z')

    // Act
    const placed = await namesOf(await largestGroupOf(page))
    const columns = columnsOf(placed)

    // Assert
    const names = placed.map(({ name }) => name)
    const rows = Math.ceil(names.length / columnCount)
    expect(columns).toHaveLength(columnCount)
    // The first column holds the group's first names down to its row count, the next column goes on from the name after
    expect(columns).toEqual(
      Array.from({ length: columnCount }, (_, column) =>
        names.slice(column * rows, (column + 1) * rows),
      ),
    )
    // Read down the columns, from the left, the names are in the page's alphabet
    expect(columns.flat()).toEqual(names.toSorted(ALPHABET.compare))
  })

  test(`every link reaches the bottom of its row, so that no hairline stands short of the row's end (${width} px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/atlas/a-z')

    // Act
    const rows = await page
      .locator('[data-a-to-z-page] .a-to-z-row')
      .evaluateAll((items) =>
        items.map((item) => {
          const link = item.querySelector('a')?.getBoundingClientRect()
          const row = item.getBoundingClientRect()
          return {
            name: item.querySelector('.a-to-z-name')?.textContent ?? '',
            height: row.height,
            gapUnderLink: row.bottom - (link?.bottom ?? 0),
          }
        }),
      )

    // Assert
    // A name that wraps makes its row taller than its neighbours' names need; a page without one would pass on nothing
    expect(rows.filter(({ height }) => height > 60).length).toBeGreaterThan(0)
    expect(
      rows
        .filter(({ gapUnderLink }) => Math.abs(gapUnderLink) > 0.5)
        .map(({ name }) => name),
    ).toEqual([])
  })
}

test('at 390 px the names stand in one column, in the order of the markup', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas/a-z')

  // Act
  const placed = await namesOf(await largestGroupOf(page))
  const columns = columnsOf(placed)

  // Assert
  expect(columns).toHaveLength(1)
  expect(columns[0]).toEqual(placed.map(({ name }) => name))
})

test('a link in the second and in the third column scrolls to just under the top bar and takes the focus into view, as one in the first does', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/atlas/a-z')
  const largest = await largestGroupOf(page)
  const rows = Math.ceil((await largest.locator('li').count()) / 3)

  // Act
  // Halfway down each column: a link below the window, whichever column it stands in
  for (const column of [1, 2]) {
    const link = largest
      .locator('li')
      .nth(column * rows + Math.floor(rows / 2))
      .getByRole('link')
    await page.evaluate(() => {
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
    await link.evaluate((element) => {
      element.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
    const topAfterScroll = await link.evaluate((element) =>
      Math.round(element.getBoundingClientRect().top),
    )
    const isCovered = await link.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const found = document.elementFromPoint(box.left + 20, box.top + 10)
      return !element.contains(found)
    })
    await page.evaluate(() => {
      window.scrollTo({ top: 0, behavior: 'instant' })
    })
    await link.focus()

    // Assert
    // The top bar is 64px high and the page keeps 8px under it (`scroll-padding-top` of `theme.css`)
    expect(topAfterScroll).toBe(72)
    expect(isCovered).toBe(false)
    await expect(link).toBeInViewport({ ratio: 1 })
    expect(
      await link.evaluate((element) => element.getBoundingClientRect().top),
    ).toBeGreaterThanOrEqual(64)
  }
})
