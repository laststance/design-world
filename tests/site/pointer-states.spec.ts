import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/*
 * The pointer page's eight cursor zones invite the pointer, and two of them a drag ("Move", "Resize"). `user-select:
 * none` keeps Blink and Gecko from starting a selection in a zone, but not WebKit, which starts one unless the element
 * drags: a drag from a zone down past it selected "e pointer here On an edge that can be dragged to c…" in Safari (#1038).
 * `DESIGN.md`, "A part of a picture that invites a drag selects no words in any engine" (#1012), is the rule.
 */

/** How far below a zone a drag ends, in px: past the zone and into the note under it. */
const DRAG_PAST_PX = 120

/** A point of the page, in px of the window. */
interface Point {
  readonly x: number
  readonly y: number
}

/**
 * Opens the pointer specimen on its own page at a width and waits until it has run.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 800 })
  await page.goto('/specimens/pointer--states')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Makes a drag with the mouse from one point to another and reads the page's selected words while the button is still
 * down and once it is up.
 *
 * @param page - The specimen page.
 * @param from - Where the button goes down.
 * @param to - Where the pointer goes before the button comes up.
 * @returns The selected words during the drag and after it, joined.
 */
async function wordsSelectedByDrag(
  page: Page,
  from: Point,
  to: Point,
): Promise<string> {
  const selected = async (): Promise<string> =>
    page.evaluate(() => window.getSelection()?.toString() ?? '')
  await page.evaluate(() => window.getSelection()?.removeAllRanges())
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  const during = await selected()
  await page.mouse.up()
  return `${during}${await selected()}`
}

// A phone's width and a laptop's window, each with a mouse
for (const width of [390, 1280]) {
  // protects=the cursor zones of the pointer page select no words under a drag in any engine (#1038), while the page's notes stay words a reader can select; fails_when=a drag from any zone selects words in any engine; no_claim=a drag that starts outside a zone
  test(
    `at ${String(width)} px a drag from the centre of each cursor zone down past it selects no words, and a note's words still select (#1038)`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page, width)
      const zones = page.locator('.sp .tg')
      const note = page.locator('.sp .cell .note').first()
      const selections: string[] = []

      // Act
      // Each cursor zone of the page, brought into the window first
      for (let index = 0; index < (await zones.count()); index += 1) {
        const zone = zones.nth(index)
        await zone.scrollIntoViewIfNeeded()
        const box = await zone.boundingBox()
        // A zone the page draws has a box
        if (box !== null) {
          const centre = {
            x: box.x + box.width / 2,
            y: box.y + box.height / 2,
          }
          selections.push(
            await wordsSelectedByDrag(page, centre, {
              x: centre.x,
              y: box.y + box.height + DRAG_PAST_PX,
            }),
          )
        }
      }
      await note.scrollIntoViewIfNeeded()
      const noteBox = await note.boundingBox()
      // The drag runs along the note's first line, at the middle of its line height
      const firstLine = await note.evaluate(
        (element) =>
          Number.parseFloat(getComputedStyle(element).lineHeight) / 2,
      )
      const noteWords =
        noteBox === null
          ? ''
          : await wordsSelectedByDrag(
              page,
              { x: noteBox.x + 2, y: noteBox.y + firstLine },
              { x: noteBox.x + noteBox.width - 2, y: noteBox.y + firstLine },
            )

      // Assert
      expect(selections).toEqual(Array.from({ length: 8 }, () => ''))
      expect(noteWords).not.toBe('')
    },
  )
}

test(
  'each cursor zone of the pointer page keeps its own cursor under a resting pointer (#1038)',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openSpecimen(page, 1280)

    // Act
    const cursors = await page
      .locator('.sp .tg')
      .evaluateAll((zones) =>
        zones.map((zone) => getComputedStyle(zone).cursor),
      )

    // Assert
    expect(cursors).toEqual([
      'default',
      'pointer',
      'text',
      'crosshair',
      'ew-resize',
      'progress',
      'move',
      'not-allowed',
    ])
  },
)
