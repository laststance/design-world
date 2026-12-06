import { expect, test } from '@playwright/test'

/**
 * The live pop-up buttons of the states page are the browser's own select, so that the keyboard, a mouse and a finger
 * open, move through and close their list as they do in a product (the visual scan of production, finding
 * `v1-scan-S03-5`: the list of a `details` element could not be closed with Escape, and a pick left it open).
 */

/** The page of the pop-up button's states. */
const ADDRESS = '/specimens/pop-up-button--states'

test('the two live pop-up buttons are selects that a pick changes, and the open list is a picture with no control in it', async ({
  page,
}) => {
  // Arrange
  await page.goto(ADDRESS)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const buttons = page.getByRole('combobox', { name: 'Status' })
  const closed = buttons.first()
  const noValue = buttons.last()

  // Act
  await closed.selectOption('3')
  await noValue.selectOption('4')

  // Assert
  await expect(buttons).toHaveCount(2)
  await expect(closed).toHaveValue('3')
  await expect(noValue).toHaveValue('4')
  await expect(page.locator('.pu[inert]').getByRole('option')).toHaveCount(0)
  await expect(page.locator('.pu[inert] button, .pu[inert] input')).toHaveCount(
    0,
  )
})

test('a pop-up button with no value chosen shows its prompt, and keeps it out of the list', async ({
  page,
}) => {
  // Arrange
  await page.goto(ADDRESS)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const noValue = page.getByRole('combobox', { name: 'Status' }).last()

  // Act
  const prompt = await noValue.evaluate(
    (select: HTMLSelectElement) => select.selectedOptions[0]?.textContent,
  )
  const choices = await noValue.evaluate((select: HTMLSelectElement) =>
    [...select.options]
      .filter((option) => !option.hidden)
      .map((option) => option.textContent),
  )

  // Assert
  expect(prompt).toBe('Choose status')
  expect(choices).toEqual(['Not started', 'In progress', 'Blocked', 'Done'])
})
