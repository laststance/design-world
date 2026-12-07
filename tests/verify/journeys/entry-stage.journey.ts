import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

import { journeyTest as test } from '../journey.ts'

/**
 * Opens the Drawer entry and waits until its stage runs the first variant's specimen (the stage's `data-phase` is
 * `ready`): a press before that lands on the still.
 *
 * @param page - The page a journey drives.
 * @returns Once the stage is ready.
 *
 * @example
 * ```ts
 * await openDrawerStage(page)
 * ```
 */
async function openDrawerStage(page: Page): Promise<void> {
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
}

test(
  'a reader switches the Drawer stage to Push with the mouse and back to Overlay with the arrow keys, and the address follows each switch',
  { tag: '@desktop' },
  async ({ page, evidence }) => {
    // Arrange
    await openDrawerStage(page)
    await evidence.capture('opened-on-overlay')

    // Act
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await evidence.capture('switched-to-push-by-mouse')
    const addressAfterMouse = page.url()
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await evidence.capture('back-to-overlay-by-arrow-key')

    // Assert
    expect(new URL(addressAfterMouse).search).toBe('?variant=drawer--push')
    await expect(page).toHaveURL(
      '/atlas/components/drawer?variant=drawer--overlay',
    )
    await expect(page.getByRole('tab', { name: 'Overlay' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByRole('tab', { name: 'Overlay' })).toBeFocused()
  },
)

test(
  'a keyboard reader Tabs from the selected tab to "Operate the specimen", enters the Overlay drawer, closes it with Escape and leaves with the next Escape',
  { tag: '@desktop' },
  async ({ page, evidence }) => {
    // Arrange
    await openDrawerStage(page)
    const operate = page.getByRole('button', { name: 'Operate the specimen' })
    const specimen = page.frameLocator('iframe.stage-frame')
    await page.getByRole('tab', { name: 'Overlay' }).focus()
    let tabs = 0
    // A reader presses Tab until the stage's one stop has the focus; the stage's bar holds a few stops before it
    while (
      !(await operate.evaluate(
        (button) => button === document.activeElement,
      )) &&
      tabs < 10
    ) {
      await page.keyboard.press('Tab')
      tabs += 1
    }
    await evidence.capture('focus-on-operate-the-specimen')

    // Act
    await page.keyboard.press('Enter')
    await expect(specimen.getByRole('button', { name: 'Close' })).toBeFocused()
    await evidence.capture('inside-with-the-drawer-open')
    await page.keyboard.press('Escape')
    await expect(specimen.getByRole('dialog')).toHaveCount(0)
    await evidence.capture('drawer-closed-by-escape')
    await page.keyboard.press('Escape')
    await evidence.capture('left-the-specimen-by-escape')

    // Assert
    expect(tabs).toBeLessThan(10)
    await expect(operate).toBeFocused()
    await expect(page.locator('iframe.stage-frame')).toHaveAttribute(
      'inert',
      '',
    )
  },
)

test(
  'a reader on a phone taps a variant tab, taps the stage to enter the specimen, and leaves it with "Leave the specimen"',
  { tag: '@touch' },
  async ({ page, evidence }) => {
    // Arrange
    await openDrawerStage(page)
    await evidence.capture('opened-on-a-phone')

    // Act
    await page.getByRole('tab', { name: 'Push' }).tap()
    await expect(page).toHaveURL(
      '/atlas/components/drawer?variant=drawer--push',
    )
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await evidence.capture('switched-to-push-by-tap')
    await page.getByRole('button', { name: 'Operate the specimen' }).tap()
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-entered',
      '',
    )
    await evidence.capture('inside-the-specimen')
    await page.getByRole('button', { name: 'Leave the specimen' }).tap()
    await evidence.capture('left-the-specimen')

    // Assert
    await expect(page.locator('.stage-view')).not.toHaveAttribute(
      'data-entered',
      '',
    )
    await expect(page.locator('iframe.stage-frame')).toHaveAttribute(
      'inert',
      '',
    )
  },
)
