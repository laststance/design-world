import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Room held for what a press opens stands where the opened part will stand, never as a blank band at rest (`DESIGN.md`,
 * "Room held for a press is a place the layout already has"; issue #504). #429 made two specimens hold the room of an
 * open part so that a press would move nothing (#402), and the room showed at rest: the chat launcher's page grew from
 * 21rem to 31rem, most of it empty, and each row of the inline edit kept a phone's 96px under a value of 44px. Each test
 * opens the specimen at the widths a reader gives it and reads both halves of the rule: the press still moves nothing,
 * and at rest no more room is held than the open part takes. The review of #566 found the inline edit's other steps
 * still moving the rows below (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep their room
 * from the start"): a saving line and an error line between the input and its hint, and a status line that grew to two
 * lines on a phone, so the last tests read every step of an edit.
 */

const CHAT_PAGE = '/specimens/chat-launcher--labelled-tile-launcher'
const INLINE_PAGE = '/specimens/inline-edit--project-details'

/** The windows a specimen must hold in: the stage's 342 px window, a phone, a tablet and a laptop. */
const WINDOWS: readonly number[] = [342, 390, 768, 1280]

/**
 * Opens a specimen on its own page in a window of the given width and waits until it has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 * @param width - The window's width in px.
 */
async function openSpecimen(
  page: Page,
  address: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where a box stands on the page, rounded to the pixel.
 *
 * @param locator - The box.
 * @returns Its top, bottom, left and height in px.
 */
async function boxOf(
  locator: Locator,
): Promise<{ top: number; bottom: number; left: number; height: number }> {
  return locator.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return {
      top: Math.round(box.top + window.scrollY),
      bottom: Math.round(box.bottom + window.scrollY),
      left: Math.round(box.left),
      height: Math.round(box.height),
    }
  })
}

// One test for each window: the launcher at rest, open, and with each question chosen
for (const width of WINDOWS) {
  test(
    `the chat launcher's page is as tall as its open panel needs at ${String(width)}px, and opening it or choosing a question moves neither the tile nor the questions`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, CHAT_PAGE, width)
      const pageBox = page.locator('.sp .page')
      const tile = page.locator('summary.tile')
      const firstQuestion = page.locator('.panel .q').first()
      const atRest = { page: await boxOf(pageBox), tile: await boxOf(tile) }

      // Act
      await tile.click()
      const open = {
        page: await boxOf(pageBox),
        tile: await boxOf(tile),
        panel: await boxOf(page.locator('.panel')),
        question: await boxOf(firstQuestion),
      }
      await firstQuestion.click()
      const answered = {
        panel: await boxOf(page.locator('.panel')),
        question: await boxOf(firstQuestion),
      }

      // Assert
      await expect(page.locator('.panel .reply.a')).toBeVisible()
      expect(open.page).toEqual(atRest.page)
      expect(open.tile).toEqual(atRest.tile)
      expect(answered.question).toEqual(open.question)
      expect(answered.panel).toEqual(open.panel)
      // The open panel lies inside the page, and the page holds no more than the panel, the 12px under it, the tile and
      // the page's padding and edge (34px) take, give or take 16px
      expect(open.panel.top).toBeGreaterThanOrEqual(atRest.page.top)
      expect(
        atRest.page.height - (open.panel.height + 12 + atRest.tile.height + 34),
      ).toBeLessThanOrEqual(16)
    },
  )
}

// A phone's stage and a laptop: the edit view's buttons stand beside the input at both
for (const width of [342, 1280]) {
  test(
    `an inline edit value is as tall open as at rest at ${String(width)}px, so its hint stays where it was, and at rest the hint stands right under the value`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page, INLINE_PAGE, width)
      const row = page.locator('[data-row="project name"]')
      const value = row.getByRole('button', { name: /Harbour Cup regatta/ })
      const hint = row.getByText('Click the value, or press Enter or F2')
      const atRest = { value: await boxOf(value), hint: await boxOf(hint) }

      // Act
      await value.click()
      const open = {
        input: await boxOf(row.getByRole('textbox')),
        save: await boxOf(row.getByRole('button', { name: 'Save' })),
        hint: await boxOf(hint),
      }

      // Assert
      await expect(row.getByRole('textbox')).toBeFocused()
      await expect(row.getByRole('button', { name: 'Cancel' })).toBeVisible()
      // Save stands on the input's line, and the hint has not moved
      expect(open.save.top).toBeLessThan(open.input.bottom)
      expect(open.hint.top).toBe(atRest.hint.top)
      // The row's own gap of 6px, and nothing held under the value
      expect(atRest.hint.top - atRest.value.bottom).toBeLessThanOrEqual(8)
    },
  )
}

// The stage's phone width, a phone, a tablet and a laptop: every step of an edit, read where the next row stands
for (const width of WINDOWS) {
  // protects=opening a value, an empty name's error, a save on its way, a saved value and a cancel move nothing under the row; fails_when=a line that a step writes (the saving line, the error line, a status sentence that wraps) has no room of its own and pushes the Note row down; no_claim=what the lines say (forms-specimens.spec.ts holds the words)
  test(
    `no step of an inline edit moves the row under it at ${String(width)}px: opening, an empty name's error, saving, saved and cancelled`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page, INLINE_PAGE, width)
      const row = page.locator('[data-row="project name"]')
      const noteRow = page.locator('[data-row="note"]')
      const hint = row.getByText('Click the value, or press Enter or F2')
      const input = row.getByRole('textbox')
      const atRest = { note: await boxOf(noteRow), hint: await boxOf(hint) }

      // Act
      await row.getByRole('button', { name: /Harbour Cup regatta/ }).click()
      await expect(input).toBeFocused()
      const open = await boxOf(noteRow)
      await input.fill('')
      await page.keyboard.press('Enter')
      await expect(row.getByText('Error: Enter a project name.')).toBeVisible()
      const error = await boxOf(noteRow)
      await page.keyboard.press('Escape')
      await expect(row).toHaveAttribute('data-phase', 'reading')
      const cancelled = await boxOf(noteRow)
      await row.getByRole('button', { name: /Harbour Cup regatta/ }).click()
      await input.fill('Harbour Cup 2027')
      await page.keyboard.press('Enter')
      await expect(row).toHaveAttribute('data-phase', 'saving')
      const saving = { note: await boxOf(noteRow), hint: await boxOf(hint) }
      await expect(row).toHaveAttribute('data-phase', 'saved')
      const saved = await boxOf(noteRow)

      // Assert
      expect({ open, error, cancelled, saving: saving.note, saved }).toEqual({
        open: atRest.note,
        error: atRest.note,
        cancelled: atRest.note,
        saving: atRest.note,
        saved: atRest.note,
      })
      // The hint under the value stays while the value saves
      expect(saving.hint).toEqual(atRest.hint)
    },
  )
}
