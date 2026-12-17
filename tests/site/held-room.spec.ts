import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'

/**
 * Room held for what a press opens stands where the opened part will stand, never as a blank band at rest (`DESIGN.md`,
 * "Room held for a press is a place the layout already has"; issue #504). #429 made two specimens hold the room of an
 * open part so that a press would move nothing (#402), and the room showed at rest: the chat launcher's page grew from
 * 21rem to 31rem, most of it empty, and each row of the inline edit kept a phone's 96px under a value of 44px. Each test
 * opens the specimen at the widths a reader gives it and reads both halves of the rule: the press still moves nothing,
 * and at rest no more room is held than the open part takes. The room the launcher's panel takes is its made-up page,
 * filled with the page's own content down to the tile's row (#581). The review of #566 found the inline edit's other
 * steps still moving the rows below (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep their
 * room from the start"): a saving line and an error line between the input and its hint, and a status line that grew
 * to two lines on a phone, so the last tests read every step of an edit.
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
      const tile = page.locator('button.tile')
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
      // The open panel lies inside the page and stands 8px above the tile, and the page holds no more than the panel,
      // the 8px under it, the tile and the page's padding and edge (34px) take, give or take 16px
      expect(open.panel.top).toBeGreaterThanOrEqual(atRest.page.top)
      expect(open.tile.top - open.panel.bottom).toBe(8)
      expect(
        atRest.page.height - (open.panel.height + 8 + atRest.tile.height + 34),
      ).toBeLessThanOrEqual(16)
    },
  )
}

// One test for each window: the made-up page at rest, under the tile's panel
for (const width of WINDOWS) {
  test(`at ${String(width)}px the chat launcher's made-up page is filled with its own content at rest down to the row of the tile, so that it reads as a page and not as an empty frame (#581)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, CHAT_PAGE, width)

    // Act
    const tile = await boxOf(page.locator('button.tile'))
    const packets = await boxOf(page.locator('.sp .packets'))
    const tallPackets = await page
      .locator('.sp .packet')
      .evaluateAll(
        (packetElements) =>
          packetElements.filter(
            (packet) => packet.getBoundingClientRect().height > 100,
          ).length,
      )

    // Assert
    // The packets reach to the 16px over the tile's row, and at least three of them stand whole in it
    expect(tile.top - packets.bottom).toBeLessThanOrEqual(16)
    expect(packets.height).toBeGreaterThan(120)
    expect(tallPackets).toBeGreaterThanOrEqual(3)
  })
}

test("in a phone's 342 px stage the chat launcher's tile arrives whole, above the stage's foot fade, and its panel offers only the questions it holds (#581)", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })

  // Act
  await page.goto(
    '/atlas/components/chat-launcher?variant=chat-launcher--labelled-tile-launcher',
  )
  const frame = page.frameLocator('iframe.stage-frame')
  await expect(frame.locator('html')).toHaveAttribute('data-specimen-ready', '')
  // The tile's box inside the frame, which the stage draws at its own size at 390px
  const tile = await frame.locator('button.tile').evaluate((element) => {
    const { height, bottom } = element.getBoundingClientRect()
    return { height, bottom }
  })
  const frameTop = await page
    .locator('iframe.stage-frame')
    .evaluate((element) => element.getBoundingClientRect().top)
  const viewBottom = await page
    .locator('.stage-view')
    .evaluate((element) => element.getBoundingClientRect().bottom)
  const line = await frame.locator('.panel .pt').textContent()

  // Assert
  // The fade over the view's lowest 64px (`--space-64`) is clear of the tile
  expect(Math.round(tile.height)).toBe(104)
  expect(
    Math.round(viewBottom - 64) - Math.round(frameTop + tile.bottom),
  ).toBeGreaterThanOrEqual(0)
  expect(line).toBe('Pick a question to see its answer.')
})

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
      // A save lasts the 900 ms of a timer of the page, which the test holds and turns: an expect that retries on the
      // wall's clock can miss a state that short on a loaded runner (#1081)
      await page.clock.install()
      await openSpecimen(page, INLINE_PAGE, width)
      await holdThePageClock(page)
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
      await turnThePageClock(page, 900)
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

const ONE_CARD_PAGE = '/specimens/social-login--one-card-two-modes'
const BUBBLE_PAGE = '/specimens/error-message--browser-validation-bubble'

/**
 * Reads how much of a line's held room its words leave empty: the distance from the foot of its words to the foot of
 * the room, and the words themselves.
 *
 * @param words - The words that stand in the room.
 * @param room - The box that keeps the room.
 * @returns The empty height under the words, rounded to the pixel, and the words.
 */
async function emptyUnder(
  words: Locator,
  room: Locator,
): Promise<{ readonly emptyPx: number; readonly text: string }> {
  const wordsBox = await boxOf(words)
  const roomBox = await boxOf(room)
  return {
    emptyPx: roomBox.bottom - wordsBox.bottom,
    text: (await words.textContent()) ?? '',
  }
}

// One test for each window: the line under the one card's button at rest, and after a press
for (const width of WINDOWS) {
  test(`at ${String(width)}px the line under the one card's Continue with Chertwhorl says what a press does in the room it keeps, and a press moves nothing under it (#689)`, async ({
    page,
  }) => {
    // protects=the room the card keeps for the line a press writes is filled at rest (#689: 60px of blank card under Continue with Chertwhorl); fails_when=the line is empty at rest, its words leave part of its room blank, or a press changes the card's height; no_claim=the words a press brings, which the specimen's own tests read
    // Arrange
    await openSpecimen(page, ONE_CARD_PAGE, width)
    const line = page.getByRole('status').filter({ hasText: /Chertwhorl/ })
    const footer = page.getByRole('button', { name: 'Sign up' })

    // Act
    const atRest = await emptyUnder(line.locator('span').last(), line)
    const footerAtRest = await boxOf(footer)
    await page.getByRole('button', { name: 'Continue with Chertwhorl' }).click()
    await expect(line).toContainText('Waiting for Chertwhorl')
    const footerPressed = await boxOf(footer)

    // Assert
    expect(atRest).toEqual({
      emptyPx: 0,
      text: 'Chertwhorl confirms who you are, then brings you back to this card.',
    })
    expect(footerPressed.top).toBe(footerAtRest.top)
  })
}

// One test for each window: the line under the one card's button once the provider has refused
for (const width of WINDOWS) {
  test(`at ${String(width)}px a refusal under the one card's Continue with Chertwhorl says it in the room the line keeps, and moves nothing under it (#880)`, async ({
    page,
  }) => {
    // protects=the refusal, with the cross in front of it, fits the two lines the card keeps for the line a press writes (#880: it took three, and the Provider choice under the card went 20px down as the refusal came, in WebKit on CI); fails_when=the card grows when the refusal comes; no_claim=the words of the refusal, which the specimen's own tests read
    // Arrange
    await openSpecimen(page, ONE_CARD_PAGE, width)
    const line = page.getByRole('status').filter({ hasText: /Chertwhorl/ })
    const footer = page.getByRole('button', { name: 'Sign up' })
    const refuses = page.getByRole('radio', { name: 'Refuses' })
    await refuses.click()
    const footerAtRest = await boxOf(footer)
    const refusesAtRest = await boxOf(refuses)

    // Act
    await page.getByRole('button', { name: 'Continue with Chertwhorl' }).click()
    await expect(line).toContainText('did not confirm who you are', {
      timeout: 15_000,
    })
    const footerRefused = await boxOf(footer)
    const refusesRefused = await boxOf(refuses)

    // Assert
    expect(footerRefused.top).toBe(footerAtRest.top)
    expect(refusesRefused.top).toBe(refusesAtRest.top)
  })
}

// One test for each window: the room under the browser bubble card's email box
for (const width of WINDOWS) {
  test(`at ${String(width)}px the room under the browser bubble card's email box holds its hint at rest, with no blank band before Log in (#689)`, async ({
    page,
  }) => {
    // protects=the room the card keeps for an error under the email box is filled at rest by the hint whose place the error takes (#689: 64px of blank card between the box and Log in at 390, 44px at 1280); fails_when=the room is empty at rest, or the hint leaves part of it blank; no_claim=the place of Log in under a press, which press-keeps-place.spec.ts reads
    // Arrange
    await openSpecimen(page, BUBBLE_PAGE, width)
    const hint = page.locator('#email-hint')
    const room = hint.locator('xpath=../..')

    // Act
    const atRest = await emptyUnder(hint, room)

    // Assert
    await expect(hint).toBeVisible()
    expect(atRest).toEqual({
      emptyPx: 0,
      text: 'Use the address you sign in with, such as name@example.com.',
    })
  })
}
