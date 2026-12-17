import { expect, test } from '@playwright/test'

import { holdThePageClock } from './page-clock.ts'

test('the Drawer page shows its name and its one-sentence definition', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
  await expect(
    page.getByText(
      'A drawer is a panel anchored to an edge of the screen; it slides in over or beside the page while the page behind it stays in view.',
      { exact: true },
    ),
  ).toBeVisible()
})

test('the Drawer page lists its other names as plain text under "Also called"', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const otherNames = page
    .locator('dt', { hasText: 'Also called' })
    .locator('+ dd')

  // Assert
  await expect(otherNames).toBeVisible()
  await expect(otherNames).toHaveText('side panel, slide-over, side sheet')
  await expect(otherNames.locator('a, button')).toHaveCount(0)
})

test('the Blend mode page lists Multiply and Screen as plain text under "Kinds" and keeps them out of "Also called", since a blend mode is not also called Multiply', async ({
  page,
}) => {
  // Arrange
  const blendModePath = '/atlas/color/blend-mode'

  // Act
  await page.goto(blendModePath)
  const otherNames = page
    .locator('dt', { hasText: 'Also called' })
    .locator('+ dd')
  const kinds = page.locator('dt', { hasText: 'Kinds' }).locator('+ dd')

  // Assert
  await expect(otherNames).toBeVisible()
  await expect(otherNames).toHaveText('mix-blend-mode, Layer blending')
  await expect(kinds).toBeVisible()
  await expect(kinds).toHaveText('Multiply, Screen')
  await expect(kinds.locator('a, button')).toHaveCount(0)
})

test('the Tooltip page shows "Help tag" under "Also called" and never "Tool tip", the title written with a space', async ({
  page,
}) => {
  // Arrange
  const tooltipPath = '/atlas/components/tooltip'

  // Act
  await page.goto(tooltipPath)
  const otherNames = page
    .locator('dt', { hasText: 'Also called' })
    .locator('+ dd')

  // Assert
  await expect(otherNames).toBeVisible()
  await expect(otherNames).toHaveText('Help tag')
})

test('the Menu page, whose one other name is its plural, shows no "Also called" at all', async ({
  page,
}) => {
  // Arrange
  const menuPath = '/atlas/components/menu'

  // Act
  await page.goto(menuPath)

  // Assert
  await expect(
    page.getByRole('heading', { level: 1, name: 'Menu' }),
  ).toBeVisible()
  await expect(page.locator('dt', { hasText: 'Also called' })).toHaveCount(0)
})

// protects=a reader who knows a design system sees on the entry page that the system has no such thing, so that they do
// not look for it there (#833); fails_when=the page leaves out a system read to have none, links such a row, sets it in
// another grey, or says it of an entry nobody looked for in every system; no_claim=the copy, which the unit tests hold
test('the Toast page says under "In design systems" that Apple\'s guidelines and Primer have no equivalent, each a row with no link in the second grey, and the Drawer page says it of no system (#833)', async ({
  page,
}) => {
  // Arrange
  const rowsWithNoEquivalent = page
    .locator('[data-entry-system-names] li')
    .filter({ hasText: 'No equivalent' })

  // Act
  await page.goto('/atlas/components/toast')
  const toastRows = await rowsWithNoEquivalent.allTextContents()
  const toastLinks = await rowsWithNoEquivalent.locator('a').count()
  const toastColour = await rowsWithNoEquivalent
    .first()
    .getByText('No equivalent')
    .evaluate((words) => getComputedStyle(words).color)
  await expect(rowsWithNoEquivalent.first()).toBeVisible()
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('[data-entry-system-names]')).toBeVisible()
  const drawerRows = await rowsWithNoEquivalent.count()

  // Assert
  expect(toastRows.map((row) => row.replaceAll(/\s+/gu, ' ').trim())).toEqual([
    'Apple Human Interface Guidelines No equivalent',
    'Primer No equivalent',
  ])
  expect(toastLinks).toBe(0)
  expect(toastColour).toBe('rgb(182, 182, 182)')
  expect(drawerRows).toBe(0)
})

test('"Not the same as" on the Drawer page names Modal with the difference, and its link opens Modal', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  const nearEntries = page
    .locator('dt', { hasText: 'Not the same as' })
    .locator('+ dd')

  // Act
  await expect(nearEntries).toHaveText(
    'Modal always blocks the page; a drawer need not',
  )
  await nearEntries.getByRole('link', { name: 'Modal' }).click()

  // Assert
  await expect(page).toHaveURL('/atlas/components/modal')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Modal' }),
  ).toBeVisible()
})

test('the Drawer page lists its four variants below the first screen, in its order, with their credit and reason', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const variants = page.getByRole('region', { name: 'Variants', exact: true })

  // Assert
  await expect(variants.getByRole('heading', { level: 3 })).toHaveText([
    'Overlay',
    'Push',
    'Inline',
    'Secondary drawer on an edge handle',
  ])
  await expect(
    variants.getByText(
      "The page stays in view but dimmed, so the drawer has the reader's whole attention.",
    ),
  ).toBeVisible()
})

test('each row of the Variants section links the Drawer page on that variant', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  const variants = page.getByRole('region', { name: 'Variants', exact: true })

  // Act
  const hrefs = await variants
    .getByRole('heading', { level: 3 })
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))

  // Assert
  expect(hrefs).toEqual([
    '/atlas/components/drawer?variant=drawer--overlay',
    '/atlas/components/drawer?variant=drawer--push',
    '/atlas/components/drawer?variant=drawer--inline',
    '/atlas/components/drawer?variant=drawer--edge-handle',
  ])
})

test('the Drawer page lists its three sources to read, each with what to look for', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const read = page.getByRole('region', { name: 'Read', exact: true })

  // Assert
  await expect(read.getByRole('link')).toHaveText([
    'Side sheets ↗',
    'Dialog (Modal) Pattern ↗',
    'The Dialog element ↗',
  ])
  await expect(read.getByRole('link', { name: 'Side sheets' })).toHaveAttribute(
    'href',
    'https://m3.material.io/components/side-sheets/overview',
  )
  await expect(
    read.getByText('the difference between a standard and a modal side sheet'),
  ).toBeVisible()
})

test('the Drawer page leaves the See section out while it has no place to see', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)

  // Assert
  await expect(
    page.getByRole('heading', { level: 2, name: 'Read' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 2, name: 'See' }),
  ).toHaveCount(0)
})

test('the Drawer page says what it is used for in the first screen, under the label Used for, and nowhere else', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'
  const usedFor =
    'A list of orders, a set of filters or the menu of a small screen opens a panel from the screen edge, and the page stays in sight behind it. The person reads or edits one row in context, without losing their place in the list. Because the page remains usable, a drawer fits a quick look better than a decision that must be answered first.'

  // Act
  await page.goto(drawerPath)
  const side = page.locator('.first-screen-side')

  // Assert
  await expect(side.getByText('Used for', { exact: true })).toBeVisible()
  await expect(side.getByText(usedFor)).toBeVisible()
  await expect(page.getByText(usedFor)).toHaveCount(1)
})

test('the Drawer page has no copy control of its own: its one control that copies is the page\'s "Copy page"', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const copyButtons = page.getByRole('button', { name: /^Copy/u })

  // Assert
  await expect(copyButtons).toHaveCount(1)
  await expect(copyButtons).toHaveText('Copy page')
  await expect(
    page.getByRole('heading', { level: 2, name: 'Prompt' }),
  ).toHaveCount(0)
})

test('the Drawer page lists its four checks on the first screen, once, with no Check section below', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const checks = page
    .locator('.first-screen-side')
    .getByRole('list')
    .getByRole('listitem')

  // Assert
  await expect(checks).toHaveText([
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
    'Everything in the drawer can be reached and left with the keyboard alone.',
  ])
  await expect(
    page.getByRole('region', { name: 'Check', exact: true }),
  ).toHaveCount(0)
})

test('the Drawer page offers "Copy page" and a "Report a problem" link that opens a GitHub issue about it', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)

  // Assert
  await expect(page.getByRole('button', { name: 'Copy page' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Report a problem' }),
  ).toHaveAttribute(
    'href',
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Drawer&body=Page%3A%20%2Fatlas%2Fcomponents%2Fdrawer%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('"Copy page" copies the Markdown copy of the Drawer page', async ({
  page,
}) => {
  // Arrange
  // Blume's flash of the label stands for a timer of 1.5 s, which the test holds from the page's first moment: on the
  // wall's clock a stall of a second and a gap of an expect's looks can pass the flash (#716, #1081)
  await page.clock.install()
  await page.goto('/atlas/components/drawer')
  await holdThePageClock(page)
  const markdownCopy = await (
    await page.request.get('/atlas/components/drawer.md')
  ).text()

  // Act
  await page.getByRole('button', { name: 'Copy page' }).click()
  await expect(page.getByRole('button', { name: 'Copied!' })).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied.startsWith('---\ntitle: Drawer\n')).toBe(true)
  expect(copied.trimEnd()).toBe(markdownCopy.trimEnd())
})
