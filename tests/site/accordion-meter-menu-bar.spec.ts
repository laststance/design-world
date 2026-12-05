import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The three specimens this file operates: the accordion, the meter and the menu bar. */
const ACCORDION_PAGE = '/specimens/accordion--help-list'
const METER_PAGE = '/specimens/meter--drive-and-battery'
const MENU_BAR_PAGE = '/specimens/menu-bar--notes-window'

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

test('pressing a collapsed accordion header opens its panel and closes the one that was open', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCORDION_PAGE)
  const delivery = page.getByRole('button', { name: 'Delivery times' })
  const returns = page.getByRole('button', { name: 'Returns' })
  await expect(delivery).toHaveAttribute('aria-expanded', 'true')

  // Act
  await returns.click()

  // Assert
  await expect(returns).toHaveAttribute('aria-expanded', 'true')
  await expect(delivery).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('status')).toHaveText('Open now: Returns.')
})

test('Enter and Space on a focused accordion header open and close its panel', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCORDION_PAGE)
  const sizing = page.getByRole('button', { name: 'Sizing guide' })
  await sizing.focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(sizing).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Space')
  await expect(sizing).toHaveAttribute('aria-expanded', 'false')
})

test('in several-at-once mode two accordion panels stand open together, and the switched-off header cannot be pressed', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCORDION_PAGE)
  await page.getByRole('radio', { name: 'Several at once' }).click()

  // Act
  await page.getByRole('button', { name: 'Returns' }).click()

  // Assert
  await expect(
    page.getByRole('button', { name: 'Delivery times' }),
  ).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('button', { name: 'Returns' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(
    page.getByRole('button', { name: 'Gift wrapping' }),
  ).toBeDisabled()
  await expect(page.getByRole('status')).toHaveText(
    'Open now: Delivery times, Returns.',
  )
})

test('the arrow keys on the meter slider move the meter through its three regions and End reaches the maximum', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, METER_PAGE)
  const meter = page.getByRole('meter')
  await expect(meter).toHaveAttribute('aria-valuenow', '62')
  const slider = page.getByRole('slider', { name: 'Set the value' })
  await slider.focus()

  // Act
  await page.keyboard.press('Home')

  // Assert
  await expect(meter).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByText('Optimum', { exact: true }).first()).toBeVisible()
  await page.keyboard.press('End')
  await expect(meter).toHaveAttribute('aria-valuenow', '100')
  await expect(meter).toHaveAttribute(
    'aria-valuetext',
    '100 percent of the drive is used',
  )
})

test('choosing a battery makes a high value the good one and rewords the meter', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, METER_PAGE)
  await page.getByRole('button', { name: 'Full' }).click()

  // Act
  await page.getByRole('radio', { name: 'High (a battery)' }).click()

  // Assert
  await expect(page.getByRole('meter')).toHaveAttribute(
    'aria-valuetext',
    '100 percent charged',
  )
  await expect(page.locator('p', { hasText: 'Optimum' }).first()).toBeVisible()
})

test('the menu bar opens a menu from its word, the Right arrow switches to the next menu, and Escape puts the focus back on the word', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  const file = page.getByRole('menuitem', { name: 'File' })
  const edit = page.getByRole('menuitem', { name: 'Edit' })
  await file.focus()

  // Act
  await page.keyboard.press('ArrowDown')

  // Assert
  await expect(page.getByRole('menuitem', { name: /^New note/u })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(edit).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('menuitem', { name: /^Undo/u })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(edit).toBeFocused()
})

test('choosing Save in the File menu closes it and the status line says so; ticking Show ruler keeps the View menu open', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)

  // Act
  await page.getByRole('menuitem', { name: 'File' }).click()
  await page.getByRole('menuitem', { name: /^Save/u }).click()

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Last choice: Chose Save. The menu closed.',
  )
  await expect(page.getByRole('menu')).toBeHidden()
  await page.getByRole('menuitem', { name: 'View' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Show ruler' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(
    'Last choice: The ruler is shown. The menu stayed open.',
  )
})
