import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * The text-columns specimen (`columns--column-rules`, finding O3 of the visual review of #185): the control says how many
 * columns, and the frame draws exactly that many, in every window. A window that cannot hold them scrolls the frame
 * inside its own box and never draws fewer; no line is shorter than 22 characters and no word is broken or hyphenated.
 */

/** The windows the specimen is read in: the stage's phone window (342), a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

/** The least width of a column, which the specimen's own sentence names (`--col-min`, 12rem), in CSS pixels. */
const COLUMN_FLOOR_PX = 192

/** The shortest line a column may hold, in characters (finding O3: lines of 14 characters were the fault). */
const LEAST_LINE_CHARACTERS = 22

/** The choices of the "Columns" control and the words the caption says for each. */
const COUNTS = [
  { id: 'n-2', count: 2, caption: '2 columns' },
  { id: 'n-3', count: 3, caption: '3 columns' },
  { id: 'n-4', count: 4, caption: '4 columns' },
] as const

/** What the frame measures about itself once the specimen has settled. */
interface FrameMeasure {
  /** The id of the checked choice of "Columns". */
  readonly checkedId: string
  /** The computed `column-count` of the text box (`auto` for the Auto choice). */
  readonly columnCount: string
  /** The computed `hyphens` of the text box. */
  readonly hyphens: string
  /** The width of the text box, in CSS pixels. */
  readonly textWidth: number
  /** The computed `column-gap` of the text box, in CSS pixels. */
  readonly gap: number
  /** The width of the frame that holds the text box, in CSS pixels. */
  readonly frameWidth: number
  /** The width of what the frame holds, which scrolls when it is wider than the frame. */
  readonly frameScrollWidth: number
  /** The caption under the frame, as the reader reads it. */
  readonly caption: string
}

/**
 * Opens the specimen's page in a window and waits until the specimen has painted.
 *
 * @param page - The page.
 * @param size - The window.
 */
async function openColumns(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.setViewportSize(size)
  await page.goto('/specimens/columns--column-rules')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the label of one choice of a control, which is the control a person presses (its check box is drawn invisible).
 *
 * @param page - The page.
 * @param inputId - The id of the choice's radio button, such as `n-4`.
 * @returns The label's locator.
 */
function choice(page: Page, inputId: string): Locator {
  return page.locator('label.pick', { has: page.locator(`#${inputId}`) })
}

/**
 * Reads what the frame is and shows now.
 *
 * @param page - The page.
 * @returns The measure.
 */
async function measureFrame(page: Page): Promise<FrameMeasure> {
  return page.evaluate(() => {
    const text = document.querySelector('.mc')
    const frame = document.querySelector('.frame')
    const checked = document.querySelector('input[name="sp-count"]:checked')
    const caption = document.querySelector('.now')
    // A page without its frame, its control or its caption has no specimen to measure
    if (!text || !frame || !checked || !caption) {
      throw new Error(
        'The specimen lacks its frame, its control or its caption',
      )
    }
    const style = getComputedStyle(text)
    return {
      checkedId: checked.id,
      columnCount: style.columnCount,
      hyphens: style.hyphens,
      textWidth: text.getBoundingClientRect().width,
      gap: Number.parseFloat(style.columnGap),
      frameWidth: frame.clientWidth,
      frameScrollWidth: frame.scrollWidth,
      caption: (caption as HTMLElement).innerText.replace(/\s+/gu, ' ').trim(),
    }
  })
}

/** The box of one letter of the text: where its top and its left edge stand. */
interface LetterBox {
  /** The letter's top edge, in CSS pixels. */
  readonly top: number
  /** The letter's left edge, in CSS pixels. */
  readonly left: number
}

/** What one paragraph of the text shows: its letters and where each stands, and the lines each word touches. */
interface ParagraphBoxes {
  /** The paragraph's plain text. */
  readonly text: string
  /** The box of each letter, `null` where a letter has none (a space that ends a line). */
  readonly boxes: readonly (LetterBox | null)[]
  /** For each word, how many different lines (tops) its letters stand on. */
  readonly linesOfWords: readonly number[]
}

/**
 * Reads where every letter of the text stands, so that the lines can be counted outside the page.
 *
 * @param page - The page.
 * @returns One entry for each paragraph of the text.
 */
async function readParagraphBoxes(page: Page): Promise<ParagraphBoxes[]> {
  return page.evaluate(() => {
    const read: ParagraphBoxes[] = []
    // Each paragraph of the text, in the order a reader reads
    for (const paragraph of document.querySelectorAll('.mc p')) {
      const text = paragraph.firstChild
      // A paragraph that holds no plain text has no lines to count
      if (text?.nodeType !== Node.TEXT_NODE) {
        continue
      }
      const data = text.textContent ?? ''
      const boxAt = (start: number, end: number): DOMRect[] => {
        const range = document.createRange()
        range.setStart(text, start)
        range.setEnd(text, end)
        return [...range.getClientRects()]
      }
      read.push({
        text: data,
        boxes: [...data].map((_, index) => {
          const [box] = boxAt(index, index + 1)
          return box ? { top: box.top, left: box.left } : null
        }),
        linesOfWords: [...data.matchAll(/\S+/gu)].map(
          (match) =>
            new Set(
              boxAt(match.index, match.index + match[0].length).map((box) =>
                Math.round(box.top),
              ),
            ).size,
        ),
      })
    }
    return read
  })
}

/**
 * Cuts a paragraph into the lines the browser drew: a new line starts where the top changes or the letters jump to
 * another column.
 *
 * @param paragraph - What {@link readParagraphBoxes} read of one paragraph.
 * @returns The text of each line, in reading order.
 */
function linesOf(paragraph: ParagraphBoxes): string[] {
  const lines: string[] = []
  let previous: LetterBox | null = null
  // Each letter that has a box, in reading order
  for (const [index, box] of paragraph.boxes.entries()) {
    // A letter with no box (a space that ends a line) starts no line
    if (box === null) {
      continue
    }
    const isNewLine =
      previous === null ||
      Math.abs(box.top - previous.top) > 3 ||
      box.left < previous.left - 1 ||
      box.left - previous.left > 40
    // A new line opens a new string of letters
    if (isNewLine) {
      lines.push('')
    }
    lines[lines.length - 1] += paragraph.text.charAt(index)
    previous = box
  }
  return lines
}

/**
 * Reads how many characters each line of the text holds, and how many words are broken across two lines.
 *
 * The last line of a paragraph is short by nature, so it is left out.
 *
 * @param page - The page.
 * @returns The characters of every line but the last of each paragraph, and the number of words split over two lines.
 */
async function measureLines(
  page: Page,
): Promise<{ readonly lengths: number[]; readonly brokenWords: number }> {
  const paragraphs = await readParagraphBoxes(page)
  return {
    lengths: paragraphs.flatMap((paragraph) =>
      linesOf(paragraph)
        .slice(0, -1)
        .map((line) => line.trim().length),
    ),
    brokenWords: paragraphs
      .flatMap((paragraph) => paragraph.linesOfWords)
      .filter((lineCount) => lineCount > 1).length,
  }
}

// Each window gets its own tests, which run in every browser of the matrix
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px the frame draws the count that the control has checked, by mouse, and says it in its caption`, async ({
    page,
  }) => {
    // protects=the frame uses the checked count; fails_when=a narrow-window rule draws fewer columns than the control says
    // no_claim=what the count looks like in the stage (its scale)
    // Arrange
    await openColumns(page, size)

    // Each count of the control in turn
    for (const { id, count, caption } of COUNTS) {
      // Act
      await choice(page, id).click()
      const measure = await measureFrame(page)

      // Assert
      expect(measure.checkedId).toBe(id)
      expect(measure.columnCount).toBe(String(count))
      expect(measure.caption).toContain(`Frame now: ${caption}`)
      expect(measure.caption).not.toContain('chosen count')
      // Each column is at least the floor wide: the frame holds them whole or scrolls
      const columnWidth =
        (measure.textWidth - (count - 1) * measure.gap) / count
      expect(columnWidth).toBeGreaterThanOrEqual(COLUMN_FLOOR_PX - 1)
    }
  })

  test(`at ${String(size.width)} px a frame that cannot hold the checked columns scrolls inside its own box and never leaves it`, async ({
    page,
  }) => {
    // protects=the page stays as wide as its window while the frame scrolls; fails_when=the columns push the page wider or the frame clips them with no way to reach them
    // no_claim=that a wide window scrolls
    // Arrange
    await openColumns(page, size)
    await choice(page, 'n-4').click()

    // Act
    const measure = await measureFrame(page)
    const pageOverflowPx = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )

    // Assert
    expect(pageOverflowPx).toBeLessThanOrEqual(0)
    // Where four columns of the floor do not fit, the frame is the box that scrolls
    const needed = 4 * COLUMN_FLOOR_PX + 3 * measure.gap
    // Where the floor of four columns does not fit the frame, the frame is the box that scrolls
    if (needed > measure.frameWidth - 26) {
      expect(measure.frameScrollWidth).toBeGreaterThan(measure.frameWidth)
    }
    expect(measure.textWidth).toBeGreaterThanOrEqual(needed - 1)
  })

  test(`at ${String(size.width)} px no line is under 22 characters, no word is broken and the browser hyphenates nothing, for every count and gap`, async ({
    page,
  }) => {
    // protects=lines long enough to read; fails_when=a column is narrower than 22 characters or `hyphens: auto` breaks "seven" into "sev-en"
    // no_claim=the last line of a paragraph, which is short by nature
    // Arrange
    await openColumns(page, size)

    // Each count and the Auto choice
    for (const { id } of [...COUNTS, { id: 'n-auto' }]) {
      // Each gap of the control
      for (const gapId of ['g-normal', 'g-wide']) {
        // Act
        await choice(page, id).click()
        await choice(page, gapId).click()
        const measure = await measureFrame(page)
        const lines = await measureLines(page)

        // Assert
        expect(measure.hyphens, `${id} ${gapId}: hyphens`).toBe('manual')
        expect(lines.brokenWords, `${id} ${gapId}: broken words`).toBe(0)
        expect(
          Math.min(...lines.lengths),
          `${id} ${gapId}: shortest line`,
        ).toBeGreaterThanOrEqual(LEAST_LINE_CHARACTERS)
      }
    }
  })
}

test('the Auto choice is named in the caption and fits as many columns of the floor as the frame holds', async ({
  page,
}) => {
  // protects=the caption names the count in force for Auto; fails_when=the caption still says "the chosen count of columns" or the frame is wider than its window
  // no_claim=the number of columns Auto gives at a width
  // Arrange
  await openColumns(page, { width: 1280, height: 800 })

  // Act
  await choice(page, 'n-auto').click()
  const measure = await measureFrame(page)

  // Assert
  expect(measure.checkedId).toBe('n-auto')
  expect(measure.columnCount).toBe('auto')
  expect(measure.caption).toContain('Frame now: as many columns as fit')
  expect(measure.frameScrollWidth).toBeLessThanOrEqual(measure.frameWidth)
})

test('by keyboard an arrow key changes the count, the frame and the caption together, and the frame is a Tab stop with a name at 390 px', async ({
  page,
}) => {
  // protects=the keyboard reaches the count and the scrolling frame; fails_when=the frame is no Tab stop, has no name, or an arrow key leaves the frame on the old count
  // no_claim=that an arrow key scrolls the frame, which Chromium's own test below holds
  // Arrange
  await openColumns(page, { width: 390, height: 844 })
  await page.locator('#n-3').focus()

  // Act
  await page.keyboard.press('ArrowRight')
  const measure = await measureFrame(page)
  const frame = page.getByRole('region', { name: /^The text in columns/u })
  await frame.focus()

  // Assert
  expect(measure.checkedId).toBe('n-4')
  expect(measure.columnCount).toBe('4')
  expect(measure.caption).toContain('Frame now: 4 columns')
  await expect(frame).toBeFocused()
  await expect(frame).toHaveAttribute('tabindex', '0')
})

// Playwright's WebKit does not scroll a box by a key it sends, so the scrolling is held in Chromium alone
test(
  'by keyboard the focused frame scrolls sideways at 390 px, so that the columns off its edge can be read',
  { tag: '@chromium' },
  async ({ page }) => {
    // protects=a reader without a pointer reaches the columns off the frame's edge; fails_when=the frame cannot scroll by an arrow key
    // no_claim=the speed of the scroll
    // Arrange
    await openColumns(page, { width: 390, height: 844 })
    const frame = page.getByRole('region', { name: /^The text in columns/u })
    await frame.focus()

    // Act
    await page.keyboard.press('ArrowRight')

    // Assert
    // The browser scrolls a focused box by an arrow key over a few frames
    await expect
      .poll(async () => frame.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0)
  },
)

test('the columns specimen has no axe violation arrived, with each count, with the Auto choice and with the wide gap', async ({
  page,
}) => {
  // protects=an accessible frame in every state; fails_when=the scrolling frame has no keyboard stop or no name
  // no_claim=contrast of the stage around the specimen
  // Arrange
  await openColumns(page, { width: 390, height: 844 })
  const found: string[] = []

  // Act
  const states: { readonly name: string; readonly ids: string[] }[] = [
    { name: 'arrived', ids: [] },
    { name: '2 columns', ids: ['n-2'] },
    { name: '4 columns', ids: ['n-4'] },
    { name: 'Auto', ids: ['n-auto'] },
    { name: 'wide gap', ids: ['n-3', 'g-wide'] },
  ]
  // Each state in turn, reached by the presses it names
  for (const state of states) {
    // Each press that brings the state about
    for (const id of state.ids) {
      await choice(page, id).click()
    }
    const results = await axeResultsOf(page)
    found.push(
      ...results.violations.map(
        (violation) => `${state.name}: ${violation.id}`,
      ),
    )
  }

  // Assert
  expect(found).toEqual([])
})

// A phone: a window of 390 px with a touch screen, as Chromium's mobile mode gives it
test.describe('on a phone with a touch screen', { tag: '@chromium' }, () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })

  test('a tap on 4 draws four columns in the scrolling frame and the caption says so', async ({
    page,
  }) => {
    // protects=the touch path to a count; fails_when=a tap leaves the frame on another count than the one checked
    // no_claim=a swipe's momentum
    // Arrange
    await page.goto('/specimens/columns--column-rules')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    await choice(page, 'n-4').tap()
    const measure = await measureFrame(page)

    // Assert
    expect(measure.checkedId).toBe('n-4')
    expect(measure.columnCount).toBe('4')
    expect(measure.caption).toContain('Frame now: 4 columns')
    expect(measure.frameScrollWidth).toBeGreaterThan(measure.frameWidth)
  })
})
