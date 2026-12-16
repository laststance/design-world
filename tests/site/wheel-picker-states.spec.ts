import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/**
 * The wheel picker's Rest wheel is a group of the browser's own radios, so its keys are each engine's: Chromium and
 * Firefox take Down at a column's last value round to its first, and WebKit stops there. Its note said that a column
 * wraps, and a reader in WebKit who pressed Down at 12 saw nothing move (the third look of version 1, finding
 * `v1-mi-1101`, #1098). A static specimen runs no script of its own to make WebKit wrap, so the note says what the
 * keys do in every engine, and these tests hold its words: a press on a row chooses it, Tab comes in on the chosen hour,
 * the arrow keys turn the column, and at both ends the value in the band is the chosen one, as the lead and the
 * entry's check say ("The wheel always comes to rest on a value, never between two rows").
 */

/** The page of the wheel picker's states. */
const ADDRESS = '/specimens/wheel-picker--states'

/** What the hour column shows: the hour that is chosen and the hours whose row stands in the band. */
interface BandReading {
  readonly chosen: readonly string[]
  readonly inBand: readonly string[]
}

/**
 * Reads which hour is chosen and which row stands in the column's band, the box its `::before` draws.
 *
 * It runs in the page.
 *
 * @param column - The column, the `radiogroup` that draws the band.
 * @returns The chosen hours and the hours in the band: one each on a wheel at rest.
 */
function readBand(column: Element): BandReading {
  const box = column.getBoundingClientRect()
  const band = getComputedStyle(column, '::before')
  const bandTop = box.top + column.clientTop + Number.parseFloat(band.top)
  const bandBottom = bandTop + Number.parseFloat(band.height)
  const rows = [...column.querySelectorAll<HTMLElement>('.r')]
  return {
    chosen: rows
      .filter((row) => row.querySelector('input:checked') !== null)
      .map((row) => row.innerText.trim()),
    inBand: rows
      .filter((row) => {
        const { top, bottom } = row.getBoundingClientRect()
        return (top + bottom) / 2 > bandTop && (top + bottom) / 2 < bandBottom
      })
      .map((row) => row.innerText.trim()),
  }
}

/**
 * Opens the page with no motion, so that the wheel stands at rest as soon as a key has turned it, and gives its hour
 * column.
 *
 * @param page - The browser's page.
 * @returns The hour column.
 */
async function openHours(page: Page): Promise<Locator> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(ADDRESS)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  return page.getByRole('radiogroup', { name: 'Hour', exact: true })
}

test(
  "the Rest note says what a press and the keys do in every engine, and promises no turn past a column's ends (#1098)",
  {
    tag: '@desktop',
  },
  async ({ page }) => {
    // Arrange
    await openHours(page)

    // Act
    const note = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Rest' }) })
      .locator('.note')

    // Assert
    await expect(note).toHaveText(
      'An alarm set to 7:30 AM. Press a row, or Tab in and use the arrow keys.',
    )
  },
)

test(
  'a press on the row under the band turns the hour column to it, Tab comes in on the chosen hour and Down turns it on by one, with the chosen hour in the band each time',
  {
    tag: '@desktop',
  },
  async ({ page }) => {
    // Arrange
    const hours = await openHours(page)
    const atRest = await hours.evaluate(readBand)

    // Act
    await hours.locator('label').filter({ hasText: /^8$/u }).click()
    const afterPress = await hours.evaluate(readBand)
    await page.locator('h1').click()
    await pressTab(page)
    const focused = await page.evaluate(() =>
      document.activeElement?.closest('label')?.innerText.trim(),
    )
    await page.keyboard.press('ArrowDown')
    const afterDown = await hours.evaluate(readBand)

    // Assert
    expect(atRest).toEqual({ chosen: ['7'], inBand: ['7'] })
    expect(afterPress).toEqual({ chosen: ['8'], inBand: ['8'] })
    expect(focused).toBe('8')
    expect(afterDown).toEqual({ chosen: ['9'], inBand: ['9'] })
  },
)

test(
  "Down at the hour column's last value leaves the wheel on a value of its own, the first or the last, with that value in the band (#1098)",
  {
    tag: '@desktop',
  },
  async ({ page }) => {
    // Arrange
    const hours = await openHours(page)
    await hours.getByRole('radio', { name: '7', exact: true }).focus()
    // Five presses of Down turn the hour from 7 to 12, the column's last value
    for (let press = 0; press < 5; press += 1) {
      await page.keyboard.press('ArrowDown')
    }
    const atLast = await hours.evaluate(readBand)

    // Act
    await page.keyboard.press('ArrowDown')
    const pastLast = await hours.evaluate(readBand)

    // Assert
    expect(atLast).toEqual({ chosen: ['12'], inBand: ['12'] })
    expect(pastLast.inBand).toEqual(pastLast.chosen)
    expect([['1'], ['12']]).toContainEqual(pastLast.chosen)
  },
)

test(
  "Up at the hour column's first value leaves the wheel on a value of its own, the last or the first, with that value in the band (#1098)",
  {
    tag: '@desktop',
  },
  async ({ page }) => {
    // Arrange
    const hours = await openHours(page)
    await hours.getByRole('radio', { name: '7', exact: true }).focus()
    // Six presses of Up turn the hour from 7 to 1, the column's first value
    for (let press = 0; press < 6; press += 1) {
      await page.keyboard.press('ArrowUp')
    }
    const atFirst = await hours.evaluate(readBand)

    // Act
    await page.keyboard.press('ArrowUp')
    const pastFirst = await hours.evaluate(readBand)

    // Assert
    expect(atFirst).toEqual({ chosen: ['1'], inBand: ['1'] })
    expect(pastFirst.inBand).toEqual(pastFirst.chosen)
    expect([['12'], ['1']]).toContainEqual(pastFirst.chosen)
  },
)
