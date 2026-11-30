import { expect, test } from '@playwright/test'

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

test('on a phone the top bar and the entry page offer targets at least 44 px high', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  const controls = [
    page.getByRole('link', { name: 'Design World', exact: true }).first(),
    page.getByRole('button', { name: 'Menu' }),
    page.getByRole('button', { name: 'Search' }).first(),
    page.getByRole('link', { name: 'GitHub', exact: true }),
    page.getByRole('button', { name: 'Copy page' }),
    page.getByRole('link', { name: 'Report a problem' }),
    page.getByRole('tab', { name: 'Push' }),
    page.getByRole('button', { name: 'Accessibility tree' }),
    page.getByRole('link', { name: 'Open in a new tab' }),
    page.getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' }),
    page.getByRole('button', { name: 'Copy the Prompt for Push' }),
  ]

  // Act
  const heights: number[] = []
  for (const control of controls) {
    const box = await control.boundingBox()
    heights.push(Math.round(box?.height ?? 0))
  }

  // Assert
  expect(heights).toEqual([44, 44, 44, 44, 44, 44, 44, 44, 44, 44, 44])
})

test('on a phone the rows of the menu are targets 44 px high', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.locator('#blume-nav-drawer')

  // Act
  const drawerRow = await menu
    .getByRole('link', { name: 'Drawer', exact: true })
    .boundingBox()
  const modalRow = await menu
    .getByRole('link', { name: 'Modal', exact: true })
    .boundingBox()

  // Assert
  expect([
    Math.round(drawerRow?.height ?? 0),
    Math.round(modalRow?.height ?? 0),
  ]).toEqual([44, 44])
})

test('on a phone the buttons inside a specimen are targets 44 px high', async ({
  page,
}) => {
  // Arrange
  await page.goto('/specimens/modal--confirm')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Act
  const cancel = await page
    .getByRole('button', { name: 'Cancel' })
    .boundingBox()
  const confirm = await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete' })
    .boundingBox()

  // Assert
  expect([
    Math.round(cancel?.height ?? 0),
    Math.round(confirm?.height ?? 0),
  ]).toEqual([44, 44])
})

test('on a phone the text shown when the clipboard refuses has a Close 44 px high', async ({
  page,
}) => {
  // Arrange
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => Promise.reject(new Error('refused')),
      },
    })
  })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page
    .getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' })
    .click()
  const close = await page
    .locator('.copy-by-hand')
    .getByRole('button', { name: 'Close' })
    .boundingBox()

  // Assert
  expect(Math.round(close?.height ?? 0)).toBe(44)
})
