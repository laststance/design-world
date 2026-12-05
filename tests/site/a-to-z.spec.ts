import { expect, test } from '@playwright/test'

import { entryStates } from './content-state.ts'

/** Every entry as its file describes it: the index lists each one by its title. */
const ENTRIES = entryStates()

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
  // No entry begins with X or Y, so the letters never offer a group that is empty
  expect(linkTargets).not.toContain('#letter-x')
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
