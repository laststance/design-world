import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/** The widths the keep-all sample must show its difference at: the phone's stage, a phone, a tablet's stage and a laptop. */
const WIDTHS = [342, 390, 704, 1280] as const

/** What the lines of a box of Korean text are: its text, the top of each of its characters, and whether it cuts a line. */
interface LinesOfBox {
  readonly text: string
  readonly tops: readonly number[]
  readonly isCut: boolean
}

/**
 * Opens the word break specimen on its own page at a width and waits until it has run and its faces are there.
 *
 * @param page - The page.
 * @param width - The window's width, in px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/specimens/word-break--breaking')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

/**
 * Reads where each character of a box of text stands, by the box of its own range, and whether the box cuts a line off.
 *
 * @param box - The paragraph of Korean text.
 * @returns The text, the top of each character in px, and whether the text is taller than the box shows.
 */
async function linesOf(box: Locator): Promise<LinesOfBox> {
  return box.evaluate((paragraph) => {
    const text = paragraph.textContent ?? ''
    const words = paragraph.firstChild ?? paragraph
    const range = document.createRange()
    const tops: number[] = []
    // Each character, read by the box of its own range
    for (let index = 0; index < text.length; index += 1) {
      range.setStart(words, index)
      range.setEnd(words, index + 1)
      tops.push(range.getBoundingClientRect().top)
    }
    return {
      text,
      tops,
      isCut: paragraph.scrollHeight > paragraph.clientHeight,
    }
  })
}

/**
 * Finds the characters that begin a line: each that stands lower than the last one that began a line, spaces aside.
 *
 * @param lines - The box's text and the top of each character.
 * @returns The places in the text where a line begins.
 */
function lineStarts(lines: LinesOfBox): number[] {
  const starts: number[] = []
  let lastTop = Number.NEGATIVE_INFINITY
  // Each character that is no space and stands below the line before begins a line
  for (const [index, top] of lines.tops.entries()) {
    // A space, or a character on the line of the one before, begins nothing
    if (lines.text.charAt(index) === ' ' || top <= lastTop + 1) {
      continue
    }
    starts.push(index)
    lastTop = top
  }
  return starts
}

/**
 * Counts the lines of a box that begin inside a word: the character before the line's first is no space.
 *
 * @param lines - The box's text and the top of each character.
 * @returns How many lines begin inside a word.
 */
function breaksInsideWords(lines: LinesOfBox): number {
  return lineStarts(lines)
    .slice(1)
    .filter((start) => lines.text.charAt(start - 1) !== ' ').length
}

// One test for each width, so that the shard reporter deals them out
for (const width of WIDTHS) {
  test(`the keep-all sample's normal box breaks a Korean word and its keep-all box breaks only at spaces, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, width)
    const boxes = page.locator('p.ko')

    // Act
    const normal = await linesOf(boxes.nth(0))
    const keepAll = await linesOf(boxes.nth(1))

    // Assert
    expect(breaksInsideWords(normal)).toBeGreaterThan(0)
    expect(breaksInsideWords(keepAll)).toBe(0)
    expect(lineStarts(keepAll).length).toBeGreaterThan(1)
    expect([normal.isCut, keepAll.isCut]).toEqual([false, false])
  })
}
