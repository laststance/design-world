import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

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

/** An element's edges in the window, in px. */
interface Edges {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/**
 * Reads an element's edges in the window.
 *
 * @param locator - The element.
 * @returns Its left, right, top and bottom edges.
 */
async function edgesOf(locator: Locator): Promise<Edges> {
  return locator.evaluate((element) => {
    const box = element.getBoundingClientRect()
    return {
      left: box.left,
      right: box.right,
      top: box.top,
      bottom: box.bottom,
    }
  })
}

/**
 * Counts the lines an element's words take: a wrapped text has a box of its own for each line.
 *
 * @param locator - The element.
 * @returns The number of lines.
 */
async function linesOf(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const words = document.createRange()
    words.selectNodeContents(element)
    return new Set(
      [...words.getClientRects()].map((line) => Math.round(line.top)),
    ).size
  })
}

/**
 * Reads a button's room left past its widest word, its padding and its border: under 0 when its words are squeezed.
 *
 * @param button - The button.
 * @returns The room in px, to a tenth.
 */
async function roomLeftOf(button: Locator): Promise<number> {
  return button.evaluate((element) => {
    const words = document.createRange()
    words.selectNodeContents(element)
    const style = getComputedStyle(element)
    const frame =
      Number.parseFloat(style.paddingLeft) +
      Number.parseFloat(style.paddingRight) +
      Number.parseFloat(style.borderLeftWidth) +
      Number.parseFloat(style.borderRightWidth)
    const room =
      element.getBoundingClientRect().width -
      words.getBoundingClientRect().width -
      frame
    return Math.round(room * 10) / 10
  })
}

/**
 * Tells whether a button's middle stands within the time's line, top to bottom: the button is on the time's row.
 *
 * @param button - The button's edges.
 * @param time - The time's edges.
 * @returns Whether it stands on the time's row.
 */
function isOnRowOf(button: Edges, time: Edges): boolean {
  const middle = (button.top + button.bottom) / 2
  return middle >= time.top && middle <= time.bottom
}

/**
 * Tells whether the first button, the time and the second button stand in that order with no overlap, inside the row,
 * to half a pixel.
 *
 * @param row - The row's edges.
 * @param parts - The first button's, the time's and the second button's edges.
 * @returns Whether they stand in order.
 */
function standInOrder(
  row: Edges,
  [first, time, second]: readonly [Edges, Edges, Edges],
): boolean {
  return (
    first.left >= row.left - 0.5 &&
    first.right <= time.left + 0.5 &&
    time.right <= second.left + 0.5 &&
    second.right <= row.right + 0.5
  )
}

/**
 * Reads what one frame's row of controls draws.
 *
 * @param cell - The frame's cell.
 * @returns Its heading, the time's lines, and how its buttons stand.
 */
async function controlRowOf(cell: Locator): Promise<ControlRow> {
  const time = cell.locator('.row .time')
  const first = cell.locator('.row .btn').first()
  const second = cell.locator('.row .btn').last()
  const [row, timeEdges, firstEdges, secondEdges] = await Promise.all([
    edgesOf(cell.locator('.row')),
    edgesOf(time),
    edgesOf(first),
    edgesOf(second),
  ])
  return {
    frame: await cell.locator('h2').innerText(),
    timeLines: await linesOf(time),
    buttonsOnTimeRow:
      isOnRowOf(firstEdges, timeEdges) && isOnRowOf(secondEdges, timeEdges),
    standInOrder: standInOrder(row, [firstEdges, timeEdges, secondEdges]),
    roomLeft: [await roomLeftOf(first), await roomLeftOf(second)],
  }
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
    const cells = await page
      .locator('section.cell')
      .filter({ has: page.locator('.row') })
      .all()
    const rows: ControlRow[] = []
    // Each frame that holds a row of controls, in the page's order
    for (const cell of cells) {
      rows.push(await controlRowOf(cell))
    }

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

/** What the live player's bar shows with Play checked, read in the page. */
interface BarReading {
  /** The share of its track that the fill covers, from 0 to 1. */
  readonly share: number
  /** How many animations and transitions run on the fill. */
  readonly runningOnFill: number
  /** How many animations run on the Loading frame's ring. */
  readonly runningOnRing: number
}

/**
 * Reads the live player's bar against its track, and what moves on the bar and on the ring, from their own timelines.
 *
 * It runs in the page.
 *
 * @param player - The Playing frame's player, which holds the bar.
 * @returns The bar's share of its track and the animations that run on the fill and on the ring.
 */
function readBar(player: Element): BarReading {
  const fill = player.querySelector('.fill')
  const track = player.querySelector('.bar')
  const ring = document.querySelector('.spin')
  return {
    share:
      (fill?.getBoundingClientRect().width ?? 0) /
      (track?.getBoundingClientRect().width ?? 1),
    runningOnFill: fill?.getAnimations().length ?? -1,
    runningOnRing: ring?.getAnimations().length ?? -1,
  }
}

test("with Play checked the live player's bar stands where its time is, 0:48 of 2:00, and only the Loading ring turns, as the Play note says (#1100)", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, VIDEO_STATES)
  const player = page.locator('.vid.live.player')

  // Act
  await page.getByRole('checkbox', { name: 'Play' }).check()
  const bar = await player.evaluate(readBar)

  // Assert
  await expect(page.locator('main > .note').first()).toHaveText(
    'Check Play to turn the ring. If your device asks for less motion, it stays still.',
  )
  await expect(player.locator('.time')).toHaveText('0:48 of 2:00')
  expect(bar.runningOnFill).toBe(0)
  expect(bar.share).toBeCloseTo(0.4, 2)
  expect(bar.runningOnRing).toBe(1)
})

test('for a reader who asks for less motion, Play checked turns nothing, and the bar stands where its time is (#1100)', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, VIDEO_STATES)
  const player = page.locator('.vid.live.player')

  // Act
  await page.getByRole('checkbox', { name: 'Play' }).check()
  const bar = await player.evaluate(readBar)

  // Assert
  expect(bar).toEqual({
    share: expect.closeTo(0.4, 2),
    runningOnFill: 0,
    runningOnRing: 0,
  })
})
