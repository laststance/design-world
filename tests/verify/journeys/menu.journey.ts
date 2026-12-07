import { expect } from '@playwright/test'

import { journeyTest as test } from '../journey.ts'

test(
  'below 64rem a keyboard reader opens the menu, opens an area of the page tree with Enter, and closes the menu with Escape, which hands the focus back to Menu',
  { tag: '@desktop' },
  async ({ page, evidence }) => {
    // Arrange
    await page.setViewportSize({ width: 720, height: 900 })
    await page.goto('/atlas/components/drawer')
    const menu = page.getByRole('button', { name: 'Menu' })
    await menu.focus()
    await evidence.capture('focus-on-menu')

    // Act
    await page.keyboard.press('Enter')
    const close = page.getByRole('button', { name: 'Close menu' })
    await expect(close).toHaveAttribute('aria-expanded', 'true')
    await evidence.capture('menu-open')
    const layout = page
      .locator('[data-blume-nav-drawer] summary')
      .filter({ hasText: /^Layout$/u, visible: true })
    // The area's row lies a hundred Tab stops down the open Atlas: focusing it stands for those presses
    await layout.focus()
    await page.keyboard.press('Enter')
    const layoutGroup = layout.locator('xpath=..')
    await expect(layoutGroup).toHaveAttribute('open', '')
    await expect(layoutGroup.getByRole('link').first()).toBeVisible()
    await evidence.capture('layout-area-opened')
    await page.keyboard.press('Escape')
    await evidence.capture('menu-closed-by-escape')

    // Assert
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeFocused()
  },
)

test(
  'a reader on a phone taps Menu, sees the sections and the page tree, and taps Close to put the menu away',
  { tag: '@touch' },
  async ({ page, evidence }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    const menu = page.getByRole('button', { name: 'Menu' })

    // Act
    await menu.tap()
    const close = page.getByRole('button', { name: 'Close menu' })
    await expect(close).toHaveAttribute('aria-expanded', 'true')
    await evidence.capture('menu-open-on-a-phone')
    await close.tap()
    await evidence.capture('menu-closed')

    // Assert
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
  },
)
