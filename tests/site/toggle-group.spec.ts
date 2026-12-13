import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/**
 * Holds check 4 of the toggle group's entry on `toggle-group--states` (#943): the live "pick any" row (Bold, Italic,
 * Underline) takes one Tab stop, the arrow keys move the focus along it, and Space or Enter turns the focused option on
 * and off. Before the fix the row took three Tab stops and no arrow key moved along it.
 */

/** The specimen page. */
const SPECIMEN_PAGE = '/specimens/toggle-group--states'

/**
 * Reads the id of the element that has the focus.
 *
 * @param page - The specimen page.
 * @returns The id, or `none`.
 */
async function focusedId(page: Page): Promise<string> {
  return page.evaluate(() => document.activeElement?.id || 'none')
}

test('the pick-any row is one Tab stop that the arrow keys walk, Space and Enter turn an option on and off, and Tab comes back to the option last focused', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  // The reader's Tab from the top of the page to the row's stop
  for (
    let stop = 0;
    stop < 10 && (await focusedId(page)) !== 'tg-b';
    stop += 1
  ) {
    await pressTab(page)
  }
  const walk: string[] = [await focusedId(page)]

  // Act
  await pressTab(page)
  walk.push(await focusedId(page))
  await pressTab(page, 'back')
  walk.push(await focusedId(page))
  // Each arrow of the walk, then where the focus stands
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) {
    await page.keyboard.press(key)
    walk.push(await focusedId(page))
  }
  await page.keyboard.press('Space')
  const isUnderlineOnAfterSpace = await page.locator('#tg-u').isChecked()
  await page.keyboard.press('Enter')
  const isUnderlineOnAfterEnter = await page.locator('#tg-u').isChecked()
  await pressTab(page)
  await pressTab(page, 'back')
  walk.push(await focusedId(page))

  // Assert
  expect(walk).toEqual([
    'tg-b',
    'tg-l',
    'tg-b',
    'tg-i',
    'tg-u',
    'tg-b',
    'tg-u',
    'tg-u',
  ])
  expect(isUnderlineOnAfterSpace).toBe(true)
  expect(isUnderlineOnAfterEnter).toBe(false)
  await expect(page.locator('#tg-b')).toBeChecked()
})
