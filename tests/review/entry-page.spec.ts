import { expect, test } from '@playwright/test'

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
      'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.',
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
    'Modal: blocks the page behind it until it is closed',
  )
  await nearEntries.getByRole('link', { name: 'Modal' }).click()

  // Assert
  await expect(page).toHaveURL('/atlas/components/modal')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Modal' }),
  ).toBeVisible()
})

test('the Drawer page lists its three variants with their credit, reason and Prompt', async ({
  page,
}) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const variants = page.locator('[data-entry-first-screen]')

  // Assert
  await expect(variants.getByRole('heading', { level: 3 })).toHaveText([
    'Inline',
    'Overlay',
    'Push',
  ])
  await expect(
    variants.getByText(
      "The page stays in view but dimmed, so the drawer has the reader's whole attention.",
    ),
  ).toBeVisible()
  await expect(
    variants.getByText(
      'Open the details in a drawer from the right that pushes the list narrower instead of covering it. Keep the list usable while the drawer is open, close it on Escape and on its close button, and return focus to the row that opened it.',
    ),
  ).toBeVisible()
})

test('the Drawer page lists its three sources to read, each with what to look for and its state', async ({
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
  await expect(read.getByText('Not yet opened by the owner')).toHaveCount(3)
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

test('the Drawer page shows its own Prompt', async ({ page }) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const prompt = page.getByRole('region', { name: 'Prompt', exact: true })

  // Assert
  await expect(
    prompt.getByText(
      'Open the details in a drawer anchored to the right edge. Keep the page behind it in view, close it with Escape and with a visible close button, and return focus to the control that opened it.',
    ),
  ).toBeVisible()
})

test('the Drawer page lists its four checks', async ({ page }) => {
  // Arrange
  const drawerPath = '/atlas/components/drawer'

  // Act
  await page.goto(drawerPath)
  const checks = page
    .getByRole('region', { name: 'Check', exact: true })
    .getByRole('listitem')

  // Assert
  await expect(checks).toHaveText([
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
    'The drawer has a visible close button with an accessible name.',
    'Everything in the drawer can be reached and left with the keyboard alone.',
  ])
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
  context,
}) => {
  // Arrange
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/atlas/components/drawer')

  // Act
  await page.getByRole('button', { name: 'Copy page' }).click()
  await expect(page.getByRole('button', { name: 'Copied!' })).toBeVisible()
  const copied = await page.evaluate(async () => navigator.clipboard.readText())

  // Assert
  expect(copied.startsWith('---\ntitle: Drawer\n')).toBe(true)
})
