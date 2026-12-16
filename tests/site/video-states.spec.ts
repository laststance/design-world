import { expect, test } from '@playwright/test'

import { openSpecimen } from './specimen-feedback.ts'

/**
 * The video's time stands on one line between its two buttons in every frame (the design review of the pull request of
 * #1038, #1039, #1041 and #1045, #1059): in the stage's 342px each frame broke "0:48 of" over "2:00", and the buttons,
 * squeezed under their words, lost the room the live player keeps for both of its words (Pause and Play, Mute and
 * Unmute).
 */

/** The specimen page of the video's states. */
const VIDEO_STATES = '/specimens/video--states'

/** What one frame's row of controls draws, read in the page. */
interface ControlRow {
  /** The frame's heading. */
  readonly frame: string
  /** The number of lines the time's words take. */
  readonly timeLines: number
  /** Whether each button's middle stands within the time's line, top to bottom. */
  readonly buttonsOnTimeRow: boolean
  /** Whether the first button, the time and the second button stand in that order with no overlap, inside the row. */
  readonly standInOrder: boolean
  /** Each button's room left past its widest word, its padding and its border, in px (under 0 when squeezed). */
  readonly roomLeft: readonly number[]
}

// A phone's stage, a phone, a tablet and a laptop
for (const width of [342, 390, 768, 1280]) {
  test(`every video frame stands its time on one line between its two buttons, each as wide as its words, at ${String(width)}px (#1059)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, VIDEO_STATES)

    // Act
    const rows: ControlRow[] = await page
      .locator('section.cell')
      .filter({ has: page.locator('.row') })
      .evaluateAll((cells) =>
        cells.map((cell) => {
          const row = cell.querySelector('.row')
          const time = cell.querySelector('.row .time')
          const buttons = [...cell.querySelectorAll('.row .btn')]
          const timeText = document.createRange()
          timeText.selectNodeContents(time ?? cell)
          // A wrapped time has a box of its own for each line its words take
          const timeLines = new Set(
            [...timeText.getClientRects()].map((line) => Math.round(line.top)),
          ).size
          const timeBox = time?.getBoundingClientRect()
          const rowBox = row?.getBoundingClientRect()
          const boxes = buttons.map((button) => button.getBoundingClientRect())
          const roomLeft = buttons.map((button) => {
            const words = document.createRange()
            words.selectNodeContents(button)
            const style = getComputedStyle(button)
            const frame =
              Number.parseFloat(style.paddingLeft) +
              Number.parseFloat(style.paddingRight) +
              Number.parseFloat(style.borderLeftWidth) +
              Number.parseFloat(style.borderRightWidth)
            return (
              Math.round(
                (button.getBoundingClientRect().width -
                  words.getBoundingClientRect().width -
                  frame) *
                  10,
              ) / 10
            )
          })
          const [first, second] = boxes
          return {
            frame: cell.querySelector('h2')?.textContent ?? '',
            timeLines,
            buttonsOnTimeRow: boxes.every((box) => {
              const middle = box.top + box.height / 2
              return (
                middle >= (timeBox?.top ?? 0) &&
                middle <= (timeBox?.bottom ?? 0)
              )
            }),
            standInOrder:
              (first?.left ?? 0) >= (rowBox?.left ?? 0) - 0.5 &&
              (first?.right ?? 0) <= (timeBox?.left ?? 0) + 0.5 &&
              (timeBox?.right ?? 0) <= (second?.left ?? 0) + 0.5 &&
              (second?.right ?? 0) <= (rowBox?.right ?? 0) + 0.5,
            roomLeft,
          }
        }),
      )

    // Assert
    expect(rows.map((row) => row.frame)).toEqual([
      'Playing',
      'Paused',
      'Muted',
      'Loading',
      'Ended',
      'Error',
      'Hover (held on)',
      'Focus (held on)',
    ])
    // Each frame in turn, so that a failure names the frame
    for (const row of rows) {
      expect(row.timeLines, row.frame).toBe(1)
      expect(row.buttonsOnTimeRow, row.frame).toBe(true)
      expect(row.standInOrder, row.frame).toBe(true)
      expect(Math.min(...row.roomLeft), row.frame).toBeGreaterThanOrEqual(-0.5)
    }
  })
}
