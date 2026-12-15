import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/** The page of the scrim's specimen, whose first sample is a dialog over a dimmed page. */
const SCRIM_PAGE = '/specimens/scrim--states'

/**
 * Opens the scrim's specimen page and waits until its host has drawn it.
 *
 * @param page - The page.
 */
async function openScrim(page: Page): Promise<void> {
  await page.goto(SCRIM_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// protects=the sample dialog's red Delete takes a press as its Cancel does and closes the dialog, and the button under the
// page opens it again (#950, `v1-dr-103`: Delete was a picture of a button beside a Cancel that worked; #1016: the check
// box "Dialog open" became that button); fails_when=Delete is drawn as a button and a press on it does nothing, or the
// dialog cannot be opened again; no_claim=the keyboard, which the next test holds
for (const { width, height, isFinger } of [
  { width: 1280, height: 800, isFinger: false },
  { width: 390, height: 844, isFinger: true },
]) {
  test.describe(`at ${String(width)} px with ${isFinger ? 'a finger' : 'a mouse'}`, () => {
    test.use({ viewport: { width, height }, hasTouch: isFinger })

    test('the scrim’s sample dialog closes on its Delete, its Cancel and its dark area, and "Open the dialog" brings it back', async ({
      page,
    }) => {
      // Arrange
      await openScrim(page)
      const dialog = page.getByRole('group', { name: 'Delete invoice dialog' })
      const press = async (target: Locator): Promise<void> => {
        // A finger taps where a mouse clicks
        await (isFinger ? target.tap() : target.click())
      }
      const darkArea = page.locator('.sc')
      await expect(dialog).toBeVisible()

      // Act
      await press(dialog.getByRole('button', { name: 'Delete' }))
      const isShownAfterDelete = await dialog.isVisible()
      await press(page.getByRole('button', { name: 'Open the dialog' }))
      const isShownAfterOpen = await dialog.isVisible()
      await press(dialog.getByRole('button', { name: 'Cancel' }))
      const isShownAfterCancel = await dialog.isVisible()
      await press(page.getByRole('button', { name: 'Open the dialog' }))
      // The dark area is pressed beside the dialog, at its top left corner, as a finger taps or a mouse clicks
      await (isFinger
        ? darkArea.tap({ position: { x: 8, y: 8 } })
        : darkArea.click({ position: { x: 8, y: 8 } }))

      // Assert
      expect(isShownAfterDelete).toBe(false)
      expect(isShownAfterOpen).toBe(true)
      expect(isShownAfterCancel).toBe(false)
      await expect(dialog).toBeHidden()
      await expect(
        page.getByRole('button', { name: 'Open the dialog' }),
      ).toBeVisible()
    })
  })
}

/**
 * Reads the outline the focused element draws: its style and width.
 *
 * @param page - The specimen page.
 * @returns The style and the width, `none` where nothing has the focus.
 */
async function focusMarkOf(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    // A page with nothing focused draws no mark
    if (focused === null || focused === document.body) {
      return 'none'
    }
    const style = getComputedStyle(focused)
    return `${style.outlineStyle} ${style.outlineWidth}`
  })
}

/**
 * Reads the words of the button or the field that has the focus.
 *
 * @param page - The specimen page.
 * @returns Its visible words, or its id, or `none`.
 */
async function focusedControl(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    // A page with nothing focused names nothing
    if (focused === null || focused === document.body) {
      return 'none'
    }
    return focused instanceof HTMLButtonElement
      ? focused.innerText.trim()
      : focused.id
  })
}

// protects=a keyboard reader reaches Cancel and Delete of the open sample dialog, sees the focus mark on each, closes
// the dialog with Enter or Space, and finds the focus on the button that opens it again (#1016, `v1-mi-651`: both were
// labels of the check box "Dialog open", which no key reached); fails_when=Tab passes Cancel or Delete, either draws no
// mark, or Enter or Space leaves the dialog open; no_claim=Escape, which the page does not offer
test(
  'Tab reaches Cancel and Delete of the open sample dialog with the focus mark, Enter and Space on each close it, and neither is a Tab stop once it is closed',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openScrim(page)
    const dialog = page.getByRole('group', { name: 'Delete invoice dialog' })
    const walk: string[] = []
    const marks: string[] = []
    const closes: string[] = []

    // Act
    // The reader's Tab from the top of the page to the radio after the dialog
    for (let stop = 0; stop < 6 && !walk.includes('sc-m'); stop += 1) {
      await pressTab(page)
      walk.push(await focusedControl(page))
      // A dialog button's mark is read while it has the focus
      if (['Cancel', 'Delete'].includes(walk.at(-1) ?? '')) {
        marks.push(await focusMarkOf(page))
      }
    }
    // Each key on each of the dialog's buttons, the dialog opened again by the key on the button that took the focus
    for (const [word, key] of [
      ['Cancel', 'Enter'],
      ['Delete', 'Space'],
      ['Cancel', 'Space'],
      ['Delete', 'Enter'],
    ] as const) {
      await dialog.getByRole('button', { name: word }).focus()
      await page.keyboard.press(key)
      await expect(dialog).toBeHidden()
      // The page hands the focus on once the press has done what it does, a frame later
      await expect
        .poll(async () => focusedControl(page))
        .not.toMatch(/^(Cancel|Delete|none)$/u)
      closes.push(`${word} ${key}: ${await focusedControl(page)}`)
      await page.keyboard.press('Enter')
      await expect(dialog).toBeVisible()
    }
    await page.getByRole('button', { name: 'Close the dialog' }).focus()
    await page.keyboard.press('Space')
    await expect(dialog).toBeHidden()
    // The reader's Shift+Tab from the button, the first stop of the page while the dialog is closed
    await pressTab(page, 'back')
    const stopBeforeOpener = await focusedControl(page)

    // Assert
    expect(walk).toEqual(['Cancel', 'Delete', 'Close the dialog', 'sc-m'])
    expect(marks).toEqual(['solid 3px', 'solid 3px'])
    expect(closes).toEqual([
      'Cancel Enter: Open the dialog',
      'Delete Space: Open the dialog',
      'Cancel Space: Open the dialog',
      'Delete Enter: Open the dialog',
    ])
    expect(stopBeforeOpener).toBe('none')
  },
)
