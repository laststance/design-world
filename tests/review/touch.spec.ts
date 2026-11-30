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
    heights.push(box?.height ?? 0)
  }

  // Assert
  expect(heights).toHaveLength(11)
  expect(heights.filter((height) => height < 44)).toEqual([])
})

for (const path of [
  '/',
  '/atlas',
  '/atlas/components',
  '/atlas/components/drawer',
  '/atlas/components/modal',
]) {
  test(`on a phone every link and button of ${path} is at least 44 px high, or its row is`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })

    // Act
    await page.goto(path)
    const targets = await page
      .locator('body')
      .locator('a, button, summary, [role="tab"]')
      .evaluateAll((elements) =>
        elements
          .filter((element) => element.checkVisibility())
          .map((element) => ({
            words: element.textContent.trim(),
            // A row of an index is a press on its link wherever it is pressed
            height: (
              element.closest('.link-rows > li') ?? element
            ).getBoundingClientRect().height,
          })),
      )

    // Assert
    expect(targets.length).toBeGreaterThan(5)
    expect(targets.filter(({ height }) => height < 44)).toEqual([])
  })
}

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
  expect(drawerRow?.height).toBeGreaterThanOrEqual(44)
  expect(modalRow?.height).toBeGreaterThanOrEqual(44)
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
  expect(cancel?.height).toBeGreaterThanOrEqual(44)
  expect(confirm?.height).toBeGreaterThanOrEqual(44)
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
  expect(close?.height).toBeGreaterThanOrEqual(44)
})
