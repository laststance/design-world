import { expect, test } from '@playwright/test'

import { decisionStates } from './content-state.ts'

/** Every decision as its file describes it: the index lists each one. */
const DECISIONS = decisionStates()

test('the Decisions index lists every decision once, the newest first, each with its question as a link', async ({
  page,
}) => {
  // Arrange
  const newestFirst = DECISIONS.toSorted((first, second) =>
    (second.date ?? '9999-12-31').localeCompare(first.date ?? '9999-12-31'),
  )

  // Act
  await page.goto('/decisions')
  const links = page.locator('[data-decisions-page]').getByRole('link')

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Decisions' }),
  ).toBeVisible()
  await expect(links).toHaveCount(DECISIONS.length)
  // The days of the rows never rise from one row to the next
  const days = await page
    .locator('[data-decisions-page] time')
    .evaluateAll((times) => times.map((time) => time.getAttribute('datetime')))
  const datedFirst = newestFirst
    .map(({ date }) => date)
    .filter((date) => date !== undefined)
  expect(days).toEqual(datedFirst)
})

test('a row of the Decisions index gives the day, what the decision compares and checks, its question and its sentence', async ({
  page,
}) => {
  // Arrange
  await page.goto('/decisions')
  const row = page.locator('[data-decision-id="drawer-over-or-beside"]')

  // Act
  const time = row.locator('time')

  // Assert
  await expect(time).toHaveAttribute('datetime', '2026-12-03')
  await expect(time).toHaveText('Dec 3, 2026')
  await expect(
    row.getByText('2 variants · 6 checks', { exact: true }),
  ).toBeVisible()
  await expect(
    row.getByRole('heading', {
      level: 2,
      name: 'A drawer over the page or beside it?',
    }),
  ).toBeVisible()
  await expect(
    row.getByText(
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use, so the choice follows what the reader does with the list meanwhile.',
    ),
  ).toBeVisible()
})

test('a press on a row’s sentence opens the decision: the whole row is the link’s target', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/decisions')
  const sentence = page
    .locator('[data-decision-id="drawer-over-or-beside"]')
    .getByText('An overlay drawer takes the page away')
  const box = await sentence.boundingBox()

  // Act
  // The row's link lies over its sentence, so the press is made at the sentence's place
  await page.mouse.click(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  )

  // Assert
  await expect(page).toHaveURL('/decisions/drawer-over-or-beside')
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'A drawer over the page or beside it?',
    }),
  ).toBeVisible()
})

test('the top bar links the Decisions index and marks it as the section on screen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/atlas')

  // Act
  await page
    .locator('[data-blume-header]')
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Decisions' })
    .click()

  // Assert
  await expect(page).toHaveURL('/decisions')
  await expect(
    page
      .locator('[data-blume-header]')
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('link', { name: 'Decisions' }),
  ).toHaveAttribute('aria-current', 'true')
})

test('the Decisions index has no horizontal overflow at 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const overflows: number[] = []

  // Act
  // The three widths the site is designed for
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/decisions')
    overflows.push(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
  }

  // Assert
  expect(overflows.map((overflow) => Math.max(overflow, 0))).toEqual([0, 0, 0])
})
