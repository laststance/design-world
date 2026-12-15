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

/** The widths a CSS name of the page is read at: the phone's stage, a phone, a tablet and a laptop (#1020). */
const NAME_WIDTHS = [342, 390, 768, 1280] as const

/**
 * Reads, for each CSS name that the page writes in words and holds whole (`.whole`), the number of lines it stands on.
 *
 * @param page - The specimen's page.
 * @returns Each name's words and its count of lines.
 */
async function linesOfNames(
  page: Page,
): Promise<{ readonly name: string; readonly lines: number }[]> {
  return page.locator('.sp .whole').evaluateAll((names) =>
    names.map((name) => ({
      name: name.textContent ?? '',
      lines: new Set(
        [...name.getClientRects()].map((rect) => Math.round(rect.top)),
      ).size,
    })),
  )
}

/**
 * Counts the words of a box that its lines cut: a run of letters with no space whose characters stand on two lines.
 *
 * @param box - The box whose words are read.
 * @returns How many of its words stand cut over two lines.
 */
async function cutWordsOf(box: Locator): Promise<number> {
  return box.evaluate((element) => {
    const range = document.createRange()
    let cut = 0
    // Each text node of the box holds the words of a line or of several
    for (const node of element.childNodes) {
      const text = node.textContent ?? ''
      // Each run of characters with no space is one word
      for (const word of text.matchAll(/\S+/gu)) {
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        const tops = new Set(
          [...range.getClientRects()].map((rect) => Math.round(rect.top)),
        )
        cut += tops.size > 1 ? 1 : 0
      }
    }
    return cut
  })
}

// The phone's stage, a phone, a tablet and a laptop
for (const width of NAME_WIDTHS) {
  test(`the word break page holds each CSS name of its headings and notes on one line, "break-all" among them, while its break-all box still cuts words, at ${String(width)} px (v1-mi-700)`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, width)

    // Act
    const names = await linesOfNames(page)
    const cutWords = await cutWordsOf(page.locator('.box.ba'))

    // Assert
    expect(names.map(({ name }) => name)).toEqual([
      'overflow-wrap:',
      'break-word',
      'overflow-wrap:',
      'break-word',
      'break-word',
      'break-word',
      'anywhere',
      'word-break:',
      'break-all',
      'word-break:',
      'keep-all,',
      'keep-all',
    ])
    expect(names.filter(({ lines }) => lines !== 1)).toEqual([])
    expect(cutWords).toBeGreaterThan(0)
  })
}
