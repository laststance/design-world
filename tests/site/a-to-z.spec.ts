import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { entryStates } from './content-state.ts'
import { swappedIn } from './page-swap.ts'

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
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/components/drawer')
  await expect(page).toHaveURL('/atlas/components/drawer')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

test('a kind stands under its own letter as a pointer to its entry: "Multiply" under M points to Blend mode and opens it', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/a-z')
  const sectionM = page.locator('section[aria-labelledby="letter-m"]')
  const pointer = sectionM.getByRole('link', { name: 'Multiply → Blend mode' })

  // Act
  await expect(pointer).toBeVisible()
  await expect(pointer).toHaveAttribute('href', '/atlas/color/blend-mode')
  await pointer.click()

  // Assert
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/color/blend-mode')
  await expect(page).toHaveURL('/atlas/color/blend-mode')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Blend mode' }),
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
  // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
  await swappedIn(page, '/atlas/a-z')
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

/**
 * Gives the lengths of an even split of a group's names into three lists, the longer first, which is how the page splits
 * them (the unit test of `a-to-z.ts` holds the split itself): 7 names stand 3, 2 and 2.
 *
 * @param nameCount - The number of names in the group.
 * @returns How many names each column holds, none of them 0.
 */
function evenColumnLengths(nameCount: number): number[] {
  const shortLength = Math.floor(nameCount / 3)
  const longerCount = nameCount % 3
  return [0, 1, 2]
    .map((column) => shortLength + (column < longerCount ? 1 : 0))
    .filter((length) => length > 0)
}

test('at 1280 px the names of the largest group read down three columns in alphabetical order, each a list of its own, and each column goes on with the name after the last of the one before', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/atlas/a-z')

  // Act
  const largest = await largestGroupOf(page)
  const placed = await namesOf(largest)
  const columns = columnsOf(placed)
  const listCount = await largest.locator('ul').count()

  // Assert
  const names = placed.map(({ name }) => name)
  const lengths = evenColumnLengths(names.length)
  expect(columns).toHaveLength(3)
  // One list for each column: the browser's own columns, never one grid whose rows the columns share
  expect(listCount).toBe(3)
  // The first column holds the group's first names down to its length, the next column goes on from the name after
  expect(columns.map((column) => column.length)).toEqual(lengths)
  expect(columns.flat()).toEqual(names)
  // Read down the columns, from the left, the names are in the page's alphabet
  expect(columns.flat()).toEqual(names.toSorted(ALPHABET.compare))
})

// Below 55rem of the list's width the lists stand one after another, which reads as one column of the whole group
for (const width of [390, 768]) {
  test(`at ${String(width)} px the names of the largest group stand in one column, in the order of the markup`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/atlas/a-z')

    // Act
    const placed = await namesOf(await largestGroupOf(page))
    const columns = columnsOf(placed)

    // Assert
    expect(columns).toHaveLength(1)
    expect(columns[0]).toEqual(placed.map(({ name }) => name))
    expect(columns[0]).toEqual(columns[0]?.toSorted(ALPHABET.compare))
  })
}

/** One row of the page as the browser draws it. */
interface MeasuredRow {
  readonly name: string
  /** The row's own height in px, to a tenth. */
  readonly height: number
  /** Whether the area stands under the name, or the name itself runs over two lines. */
  readonly wrapsItself: boolean
  /** How far the row's bottom lies below its link's: 0 where the link fills the row. */
  readonly gapUnderLink: number
}

/**
 * Measures every row of the A to Z index: its height, whether its own words wrap in it, and whether its link fills it.
 *
 * @param page - The browser's page, on the A to Z index.
 * @returns The rows, in the order of the markup.
 */
async function measuredRowsOf(page: Page): Promise<MeasuredRow[]> {
  return page.locator('[data-a-to-z-page] .a-to-z-row').evaluateAll((items) => {
    // A part of a row, which every row has
    const partOf = (item: Element, selector: string): Element => {
      const part = item.querySelector(selector)
      // A row without its name, its area or its link is a page that is wrong
      if (part === null) {
        throw new Error(`a row has no ${selector}`)
      }
      return part
    }
    return items.map((item) => {
      const name = partOf(item, '.a-to-z-name')
      const nameBox = name.getBoundingClientRect()
      const noteBox = partOf(item, '.a-to-z-note').getBoundingClientRect()
      const linkBox = partOf(item, 'a').getBoundingClientRect()
      const rowBox = item.getBoundingClientRect()
      return {
        name: name.textContent,
        height: Math.round(rowBox.height * 10) / 10,
        wrapsItself: noteBox.top - nameBox.top > 10 || nameBox.height > 30,
        gapUnderLink: rowBox.bottom - linkBox.bottom,
      }
    })
  })
}

// A card: protects = a row is as high as its own words need (the review's H2-10: a name that wrapped made its neighbours in
// the other columns as high as itself, 70px among 45px rows at 1280, and the rhythm of the columns broke); fails_when = a
// row is taller than one line when neither its name nor its area wraps in it, or one-line rows stand at different
// heights, at 390 (one column, where a wrap has no neighbour), 768 or 1280; no_claim = where the hairlines of two columns
// meet (they need not: the rows of two columns have their own heights).
for (const width of [390, 768, 1280]) {
  test(`at ${String(width)} px a row is taller than one line only when its own name or area wraps, and every one-line row is as high as the others`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/atlas/a-z')

    // Act
    const rows = await measuredRowsOf(page)
    const oneLineHeights = new Set(
      rows
        .filter(({ wrapsItself }) => !wrapsItself)
        .map(({ height }) => height),
    )

    // Assert
    // A page without a wrapped row would pass on nothing: the longest names wrap at 390 and at 1280
    if (width !== 768) {
      expect(
        rows.filter(({ wrapsItself }) => wrapsItself).length,
      ).toBeGreaterThan(0)
    }
    // A row is taller than 60px exactly when it wraps itself: no neighbour stretches it
    expect(
      rows
        .filter(({ height, wrapsItself }) => height > 60 !== wrapsItself)
        .map(({ name, height }) => `${name}: ${String(height)}px`),
    ).toEqual([])
    // Every one-line row is one height
    expect([...oneLineHeights]).toHaveLength(1)
    // The link fills its row, so that no hairline stands short of the row's end
    expect(
      rows
        .filter(({ gapUnderLink }) => Math.abs(gapUnderLink) > 0.5)
        .map(({ name }) => name),
    ).toEqual([])
  })
}

test('a link in the second and in the third column scrolls to just under the top bar and takes the focus into view, as one in the first does', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/atlas/a-z')
  const largest = await largestGroupOf(page)

  // Act
  // Halfway down each column: a link below the window, whichever column it stands in
  for (const column of [1, 2]) {
    const list = largest.locator('ul').nth(column)
    const link = list
      .locator('li')
      .nth(Math.floor((await list.locator('li').count()) / 2))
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
