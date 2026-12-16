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

/**
 * Reads the name of the toggle that has the focus, or where the focus stands when it is on no toggle of the page: the
 * live rows of the Hover and Focus cells hold check boxes named by their `name` alone.
 *
 * @param page - The specimen page.
 * @returns The toggle's id or name, `outside` for a control that is no toggle, or `none`.
 */
async function focusedToggle(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    // A toggle is named by its id, or by its name where it has no id
    if (focused instanceof HTMLInputElement) {
      return focused.id || focused.name
    }
    return focused === null || focused === document.body ? 'none' : 'outside'
  })
}

// protects=check 4 of the toggle group's entry on every live row of `toggle-group--states` (#1013): a keyboard reader sent to the Focus cell's live row ("Tab to the first row for the real ring") meets one stop that the arrows walk; fails_when=a live row takes a Tab stop for each toggle or an arrow leaves the focus where it was; no_claim=the held copies' pictures
test('each live group of the page is one Tab stop, the held copies none, and the arrows, Home and End walk the Hover and Focus rows', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const stops: string[] = []

  // Act
  // The reader's Tab from the top of the page until the focus leaves the toggles
  for (let stop = 0; stop < 12; stop += 1) {
    await pressTab(page)
    const focused = await focusedToggle(page)
    // The walk ends at the first stop that is no toggle, once it has met one
    if (focused === 'outside' && stops.length > 0) {
      break
    }
    // The page's own stops before the first toggle are not read
    if (focused !== 'outside') {
      stops.push(focused)
    }
  }
  const walks: string[] = []
  // Each live row of the key, from its first toggle
  for (const first of ['th1b', 'tf1b']) {
    await page.locator(`input[name="${first}"]`).focus()
    // Each key of the row's walk, then where the focus stands
    for (const key of [
      'ArrowRight',
      'ArrowRight',
      'End',
      'Home',
      'ArrowLeft',
    ]) {
      await page.keyboard.press(key)
      walks.push(await focusedToggle(page))
    }
  }

  // Assert
  expect(stops).toEqual(['tg-b', 'tg-l', 'th1b', 'tf1b'])
  expect(walks).toEqual([
    'th1i',
    'th1b',
    'th1i',
    'th1b',
    'th1i',
    'tf1i',
    'tf1b',
    'tf1i',
    'tf1b',
    'tf1i',
  ])
})
