import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

/**
 * A press that brings a longer line keeps its own button where it stood, at the stage's 342px and at every width a page
 * is read at (`DESIGN.md`, "A line that a press writes, and a row that a press moves, keep their room from the start").
 * The press sweep found two lines that took one line more in the stage's 342px window, where only WebKit's pass pressed
 * them (#908): the error under each box of the character counter, which went beside the counter onto a second line and
 * took "Overfill the boxes" and "Clear" 80px down and up, and the product tour's caption, whose second line took the
 * pager 14px down. Every engine draws them so at 342px, so this reads them in every project.
 */

/** The character counter with four boxes of their own limits. */
const COUNTER_PAGE = '/specimens/character-counter--per-field-limits'

/** The product tour that pages through three steps in a modal card. */
const TOUR_PAGE = '/specimens/product-tour--modal-pager-tour'

/** The stage's window on a phone, a phone, a tablet and a laptop, in px. */
const WIDTHS = [342, 390, 768, 1280] as const

/**
 * Reads where a control stands in the window, once the page has drawn two frames: what a press set going has been laid
 * out.
 *
 * @param control - The control.
 * @returns Its top, in px from the window's top.
 */
async function topOf(control: Locator): Promise<number> {
  return control.evaluate(
    async (element) =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve(element.getBoundingClientRect().top)
          })
        })
      }),
  )
}

/**
 * Brings a control to the middle of the window, as the press sweep does before a press, and reads where it stands.
 *
 * @param control - The control.
 * @returns Its top, in px from the window's top.
 */
async function topWhenCentred(control: Locator): Promise<number> {
  await control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  return topOf(control)
}

// One window of each width, with a touch screen, as a finger presses
for (const width of WIDTHS) {
  test.describe(`at ${String(width)}px with a finger`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true })

    // protects=a finger that overfills the name tag's boxes, and clears them, finds the button it pressed where it stood, because the line under each box keeps the room of its error and its hint fills that room at rest (#908: 80px at the stage's 342px); fails_when=the error takes a line more than the room under its box, or the hint leaves a blank band at rest; no_claim=an error of a value typed past the specimen's own long values
    test(`at ${String(width)}px "Overfill the boxes" and "Clear" stay where they stood, and each hint fills the room under its box at rest`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(COUNTER_PAGE)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const hint = page.getByText(
        'Printed in large letters across the top of the tag.',
      )
      const overfill = page.getByRole('button', { name: 'Overfill the boxes' })
      const clear = page.getByRole('button', { name: 'Clear' })
      const error = page.getByText('Error: 7 characters too long.', {
        exact: true,
      })

      // Act
      const hintHeight = await hint.evaluate(
        (element) => element.getBoundingClientRect().height,
      )
      const roomHeight = await hint.evaluate(
        (element) => element.parentElement?.getBoundingClientRect().height,
      )
      const overfillBefore = await topWhenCentred(overfill)
      await overfill.tap()
      await expect(error).toBeVisible()
      const overfillAfter = await topOf(overfill)
      const clearBefore = await topWhenCentred(clear)
      await clear.tap()
      await expect(hint).toBeVisible()
      const clearAfter = await topOf(clear)

      // Assert
      expect(roomHeight).toBe(hintHeight)
      expect(Math.abs(overfillAfter - overfillBefore)).toBeLessThanOrEqual(1)
      expect(Math.abs(clearAfter - clearBefore)).toBeLessThanOrEqual(1)
    })

    // protects=a finger that pages through the tour finds Next step and Previous step where they stood, because the caption keeps the room of the longest caption (#908: 14px at the stage's 342px); fails_when=a caption of one line more moves the pager; no_claim=the picture's slide, which moves no control
    test(`at ${String(width)}px the tour's Next step and Previous step stay where they stood through every caption`, async ({
      page,
    }) => {
      // Arrange
      await page.goto(TOUR_PAGE)
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const tour = page.getByRole('dialog')
      const next = tour.getByRole('button', { name: 'Next step' })
      const previous = tour.getByRole('button', { name: 'Previous step' })
      const tops: number[] = []

      // Act
      tops.push(await topWhenCentred(next))
      // Each step of the tour and back to the first
      for (const step of [2, 3, 1]) {
        await next.tap()
        await expect(
          tour.getByText(`${String(step)} of 3`, { exact: true }),
        ).toBeVisible()
        tops.push(await topOf(next))
      }
      await previous.tap()
      await expect(tour.getByText('3 of 3', { exact: true })).toBeVisible()
      tops.push(await topOf(previous))
      tops.push(await topOf(next))

      // Assert
      const moves = tops.map((top) =>
        Math.round(Math.abs(top - (tops[0] ?? 0))),
      )
      expect(moves).toEqual([0, 0, 0, 0, 0, 0])
    })
  })
}
