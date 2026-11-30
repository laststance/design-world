import { expect, test } from '@playwright/test'

test('the Components index lists both entries with their definitions', async ({
  page,
}) => {
  // Arrange
  const componentsPath = '/atlas/components'

  // Act
  await page.goto(componentsPath)
  const list = page.locator('#blume-content article').getByRole('list')

  // Assert
  await expect(list.getByRole('link')).toHaveText(['Drawer', 'Modal'])
  await expect(
    list.getByText(
      'A modal is a dialog that takes over the screen and blocks the page behind it until the reader answers or closes it.',
    ),
  ).toBeVisible()
})

test('a link on the Components index opens the entry', async ({ page }) => {
  // Arrange
  await page.goto('/atlas/components')

  // Act
  await page
    .locator('#blume-content article')
    .getByRole('link', { name: 'Drawer' })
    .click()

  // Assert
  await expect(page).toHaveURL('/atlas/components/drawer')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Drawer' }),
  ).toBeVisible()
})

test('the Atlas index lists the live area with its number of entries', async ({
  page,
}) => {
  // Arrange
  const atlasPath = '/atlas'

  // Act
  await page.goto(atlasPath)
  const list = page.locator('#blume-content article').getByRole('list')

  // Assert
  await expect(list.getByRole('link')).toHaveText(['Components'])
  await expect(list.getByText('2 entries', { exact: true })).toBeVisible()
})

test('the home page lists what is live, a link to the Components area', async ({
  page,
}) => {
  // Arrange
  const homePath = '/'

  // Act
  await page.goto(homePath)
  const list = page.locator('#blume-content article').getByRole('list')

  // Assert
  await expect(list.getByRole('link')).toHaveText(['Components'])
  await expect(list.getByRole('link', { name: 'Components' })).toHaveAttribute(
    'href',
    '/atlas/components',
  )
  await expect(list.getByText('Atlas · 2 entries')).toBeVisible()
})

test("a press on a row's definition opens the entry: the whole row is the link's target", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components')
  const definition = page.getByText(
    'A drawer is a panel anchored to an edge of the screen that slides in over or beside the page while the page behind it stays in view.',
  )
  const box = await definition.boundingBox()

  // Act
  await page.mouse.click(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  )

  // Assert
  await expect(page).toHaveURL('/atlas/components/drawer')
})
