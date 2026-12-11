import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The shapes of the scattered broken grid keep clear of its message at every width (issue #670, findings `pr612-dr-102`
 * and `pr612-vl-104`). #582 put the shapes in a band above and a band below the message on a phone, but between the phone's
 * bands and the wide layout, in windows of 482 to 562px, they came back against the words: Sale's yellow square touched
 * the "A" of "A third off", a purple square of Launch sat under "The map that keeps working", and Celebration came within
 * 8px, in three engines. The read sweeps every 8px from the stage's 342px to a laptop's 1280px, not the bands alone.
 */

/** The address of the specimen. */
const ADDRESS = '/specimens/broken-grid--scattered'

/** The least room between a shape's box and a line of the message, its heading's, its sentence's or its button's. */
const CLEARANCE_PX = 8

/** The occasions and the forms a reader chooses, each by the id of its radio. */
const OCCASIONS = ['th-sale', 'th-launch', 'th-party'] as const
const FORMS = ['fm-compact', 'fm-tall'] as const

/** The window widths the read takes: every 8px from the stage's phone window (342px), and a laptop's 1280px. */
const WIDTHS_PX = [
  ...Array.from({ length: 118 }, (_, index) => 342 + index * 8),
  1280,
]

/**
 * Measures how close the shapes of the stage come to the lines of the message that shows.
 *
 * It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @returns The least gap in px between a shown shape's box and a line's box, negative where they overlap.
 */
function leastGapToTheMessage(): number {
  const message = [...document.querySelectorAll('.stage .msg')].find(
    (candidate) => getComputedStyle(candidate).display !== 'none',
  )
  // A stage with no message shown has nothing to keep clear of
  if (message === undefined) {
    return Number.POSITIVE_INFINITY
  }
  const lines: DOMRect[] = []
  // Each text of the message gives a box for each of its lines
  for (const block of message.querySelectorAll('h3, p')) {
    const range = document.createRange()
    range.selectNodeContents(block)
    lines.push(...range.getClientRects())
  }
  // The button is a line of its own
  for (const button of message.querySelectorAll('.cta')) {
    lines.push(button.getBoundingClientRect())
  }
  const shapes = [...document.querySelectorAll('.stage .d')]
    .filter((shape) => shape.checkVisibility())
    .map((shape) => shape.getBoundingClientRect())
  let least = Number.POSITIVE_INFINITY
  // Each shape against each line: the gap is the larger of the two distances across and down
  for (const shape of shapes) {
    // Each line of the message
    for (const line of lines) {
      const across = Math.max(line.left - shape.right, shape.left - line.right)
      const down = Math.max(line.top - shape.bottom, shape.top - line.bottom)
      least = Math.min(least, Math.max(across, down))
    }
  }
  return least
}

/**
 * Opens the specimen and waits until it runs.
 *
 * @param page - The browser's page.
 * @param query - The address's query: `?framed` for the stage's look, or nothing.
 */
async function openScattered(page: Page, query: string): Promise<void> {
  await page.goto(`${ADDRESS}${query}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Chooses an occasion and a form by their radios' labels, as a reader presses them.
 *
 * @param page - The browser's page.
 * @param occasion - The id of the occasion's radio.
 * @param form - The id of the form's radio.
 */
async function choose(
  page: Page,
  occasion: (typeof OCCASIONS)[number],
  form: (typeof FORMS)[number],
): Promise<void> {
  await page.locator(`label:has(#${occasion})`).click()
  await page.locator(`label:has(#${form})`).click()
}

test.describe('the scattered shapes and the message', () => {
  // The message rises into place where motion is welcome: the read takes the boxes where they rest
  test.use({ reducedMotion: 'reduce' })

  // Each occasion in each form, a test of its own so that the one that fails names itself
  for (const occasion of OCCASIONS) {
    // Each form of the occasion
    for (const form of FORMS) {
      test(`every shape stands ${String(CLEARANCE_PX)}px or more from every line of the message at every width from 342 to 1280px, ${occasion} ${form}`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 900 })
        await openScattered(page, '')
        await choose(page, occasion, form)
        const tooClose: string[] = []

        // Act
        // Each width in turn, on the page that is open
        for (const widthPx of WIDTHS_PX) {
          await page.setViewportSize({ width: widthPx, height: 900 })
          const gapPx = await page.evaluate(leastGapToTheMessage)
          // A shape nearer than the clearance is named with the width it stood at
          if (gapPx < CLEARANCE_PX) {
            tooClose.push(`${String(widthPx)}px: ${gapPx.toFixed(1)}px`)
          }
        }

        // Assert
        expect([WIDTHS_PX.length, WIDTHS_PX.at(-2), WIDTHS_PX.at(-1)]).toEqual([
          119, 1278, 1280,
        ])
        expect(tooClose).toEqual([])
      })
    }
  }

  test('every shape stands 8px or more from every line of the message in the stage of a phone, for each occasion and form', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 342, height: 576 })
    await openScattered(page, '?framed')
    const tooClose: string[] = []

    // Act
    // Each occasion in each form, in the stage's window
    for (const occasion of OCCASIONS) {
      // Each form of the occasion
      for (const form of FORMS) {
        await choose(page, occasion, form)
        const gapPx = await page.evaluate(leastGapToTheMessage)
        // A shape nearer than the clearance is named with what was chosen
        if (gapPx < CLEARANCE_PX) {
          tooClose.push(`${occasion} ${form}: ${gapPx.toFixed(1)}px`)
        }
      }
    }

    // Assert
    expect(tooClose).toEqual([])
  })
})
