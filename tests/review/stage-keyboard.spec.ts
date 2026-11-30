import { expect, test } from '@playwright/test'

test('from the page, Tab passes the stage in one stop: "Operate the specimen", then the copy control', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page
    .locator('.stage-bar')
    .getByRole('link', { name: 'Open in a new tab' })
    .focus()

  // Act
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('button', { name: 'Operate the specimen' }),
  ).toBeFocused()
  await page.keyboard.press('Tab')

  // Assert
  await expect(
    page.getByRole('button', { name: 'Copy prompt for Overlay + 4 checks' }),
  ).toBeFocused()
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('"Skip the specimen" precedes the stage and moves on to the Prompt and the checks', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await page.getByRole('link', { name: 'Report a problem' }).focus()

  // Act
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip the specimen' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.locator('#drawer-first-screen-prompt')).toBeFocused()
})

test('with the keyboard alone: "Operate the specimen" enters, Escape closes the drawer, the next Escape returns to the button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  const frame = page.frameLocator('iframe.stage-frame')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  await operate.focus()

  // Act
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('button', { name: 'Close' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(frame.getByRole('dialog')).toHaveCount(0)
  const focusAfterFirstEscape = frame.getByRole('button', {
    name: 'Release notes',
  })
  await expect(focusAfterFirstEscape).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(
    page.getByRole('button', { name: 'Operate the specimen' }),
  ).toBeFocused()
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
})

test('the arrow keys move the variant switch and the stage follows', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page.getByRole('tab', { name: 'Overlay' }).focus()

  // Act
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')

  // Assert
  await expect(page.getByRole('tab', { name: 'Inline' })).toBeFocused()
  await expect(page.getByRole('tab', { name: 'Inline' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page).toHaveURL(
    '/atlas/components/drawer?variant=drawer--inline',
  )
  await expect(
    page
      .frameLocator('iframe[title="Drawer, the Inline variant, running"]')
      .getByRole('region', {
        name: 'Release notes',
      }),
  ).toBeVisible()
})

test('an entry whose specimen opens with a drawer keeps focus on the page: the first Tab reaches "Skip to content"', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.keyboard.press('Tab')

  // Assert
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused()
})

test('an entry whose specimen opens with a dialog that traps focus keeps focus on the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/modal')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )

  // Act
  await page.keyboard.press('Tab')

  // Assert
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused()
  await expect(
    page.frameLocator('iframe.stage-frame').locator('html'),
  ).toHaveAttribute('inert', '')
})

test('a press on the page leaves the specimen: nothing in it holds focus or can take it back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/atlas/components/drawer')
  const frame = page.frameLocator('iframe.stage-frame')
  const operate = page.getByRole('button', { name: 'Operate the specimen' })
  await expect(operate).toBeAttached()
  await operate.focus()
  await page.keyboard.press('Enter')
  await expect(frame.getByRole('button', { name: 'Close' })).toBeFocused()

  // Act
  await page.getByRole('heading', { name: 'Drawer', level: 1 }).click()

  // Assert
  await expect(frame.locator('html')).toHaveAttribute('inert', '')
  await expect(page.locator('iframe.stage-frame')).toHaveAttribute('inert', '')
  await expect(page.locator('iframe.stage-frame')).not.toBeFocused()
})
