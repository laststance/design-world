import { expect, test } from '@playwright/test'
import type { FileChooser, Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'

/** The pages of the five specimens of this file, which the tests open on their own. */
const PAGES = {
  calendar: '/specimens/calendar--booking-month',
  picker: '/specimens/color-picker--accent-colour',
  well: '/specimens/image-well--profile-picture',
  editor: '/specimens/rich-text-editor--trip-note',
  chart: '/specimens/chart--sales-three-ways',
}

/** The widths a specimen must hold at with no horizontal scroll: a phone, a tablet and a laptop. */
const WIDTHS = [390, 768, 1280]

/** A PNG picture of one pixel, which the file picker of a test hands over. */
const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Runs axe over the page with every rule and no part of the page left out.
 *
 * @param page - The page.
 * @returns The violations axe found.
 */
async function violationsOf(page: Page): Promise<unknown[]> {
  // The focus guards of Base UI carry a name (a patch of the dependency), so no part of the page is left out
  return (await axeResultsOf(page)).violations
}

/**
 * Finds the middle and the size of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its box in the page's pixels.
 * @throws When the element has no box on the screen.
 */
async function boxOf(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no box to press
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Holds every file picker the page opens, from before the page loads to the end of the test, and hands them over in the
 * order they opened.
 *
 * Playwright holds a picker only once its hold is on, and it turns the hold on with a message it does not wait for, the
 * moment a listener of `filechooser` is added. A picker asked for in the same breath as the key that opens it
 * (`page.waitForEvent('filechooser')`, then Enter) lost that race one run in a hundred under load: Chromium opened its
 * own picker, which headless Chromium cancels at once (the input's `cancel` event), and no `filechooser` event came
 * (#622). Asked for before the page loads, the hold is on many round trips before any key, and one listener for the
 * whole test keeps it on between two pickers, where a second `waitForEvent` would turn it off and on again.
 *
 * @param page - The page, before it has loaded the specimen.
 * @returns A function that gives the next picker the page opened, waiting for it if none has opened yet.
 *
 * @example
 * ```ts
 * const nextPicker = holdFilePickers(page)
 * await openSpecimen(page, PAGES.well)
 * await page.keyboard.press('Enter')
 * await (await nextPicker()).setFiles(file)
 * ```
 */
function holdFilePickers(page: Page): () => Promise<FileChooser> {
  const opened: FileChooser[] = []
  const waiting: ((picker: FileChooser) => void)[] = []
  page.on('filechooser', (picker) => {
    const handOver = waiting.shift()
    // A test already waiting takes the picker at once; else it is kept for the next ask
    if (handOver === undefined) {
      opened.push(picker)
    } else {
      handOver(picker)
    }
  })
  return async () =>
    opened.shift() ??
    new Promise<FileChooser>((resolve) => {
      waiting.push(resolve)
    })
}

/**
 * Reads the number that stands before a word in a thumb's `aria-valuetext`.
 *
 * @param text - The words, such as `Saturation 25 percent, brightness 75 percent`.
 * @param word - The word after the number, such as `percent` for the first number.
 * @returns The number.
 */
function numberBefore(text: string | null, word: string): number {
  const match = new RegExp(`(\\d+) ${word}`, 'u').exec(text ?? '')
  return Number(match?.[1] ?? Number.NaN)
}

// Each of the five specimens must hold at every width, pass axe and have targets a finger can press
for (const [name, address] of Object.entries(PAGES)) {
  test.describe(`${name} specimen`, () => {
    // One test for each width, so that a failure names the width
    for (const width of WIDTHS) {
      test(`holds at ${String(width)} px with no horizontal scroll`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width, height: 900 })
        await openSpecimen(page, address)

        // Act
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        )

        // Assert
        expect(overflow).toBeLessThanOrEqual(0)
      })
    }

    test('has no violation that axe finds', async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 900 })
      await openSpecimen(page, address)

      // Act
      const violations = await violationsOf(page)

      // Assert
      expect(violations).toEqual([])
    })

    test('on a touch screen has no violation that axe finds and no target under 44 by 44 px', async ({
      browser,
    }) => {
      // Arrange
      const context = await browser.newContext({
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      })
      const page = await context.newPage()
      await openSpecimen(page, address)

      // Act
      const violations = await violationsOf(page)
      const areas = await measureHitAreas(page.locator('html'))

      // Assert
      expect(violations).toEqual([])
      expect(areas.filter((area) => !area.isEnough)).toEqual([])
      await context.close()
    })
  })
}

test.describe('the calendar, Booking month', () => {
  test('a mouse press chooses a day and says so, a press on a closed day chooses nothing, and the month buttons move the month', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.calendar)
    const status = page.getByRole('status')

    // Act
    await page.getByRole('button', { name: /^Tuesday 8 December 2026/ }).click()
    const chosen = await page.getByRole('gridcell', { selected: true }).count()
    // A closed day says aria-disabled and stays on the keyboard's path, so a press on it is a reader's press that Playwright's check refuses
    await page
      .getByRole('button', { name: /^Monday 14 December 2026/ })
      .click({ force: true })
    const refused = await status.textContent()
    await page.getByRole('button', { name: /^Next month/ }).click()

    // Assert
    expect(chosen).toBe(1)
    expect(refused).toBe('Last action: Monday 14 December 2026 is unavailable.')
    await expect(
      page.getByRole('heading', { name: 'January 2027', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('grid', { name: 'January 2027' })).toBeVisible()
    await page.getByRole('button', { name: 'Today', exact: true }).click()
    await expect(
      page.getByRole('heading', { name: 'December 2026', exact: true }),
    ).toBeVisible()
  })

  test('the keyboard moves between days and months with the arrows, Home, End, Page Down and Shift with Page Up', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.calendar)
    const today = page.getByRole('button', {
      name: /^Wednesday 9 December 2026/,
    })
    await today.focus()

    // Act
    await page.keyboard.press('ArrowRight')
    const afterRight = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-date'),
    )
    await page.keyboard.press('ArrowDown')
    const afterDown = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-date'),
    )
    await page.keyboard.press('Home')
    const afterHome = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-date'),
    )
    await page.keyboard.press('End')
    const afterEnd = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-date'),
    )
    await page.keyboard.press('PageDown')
    const headingAfterPageDown = await page
      .getByRole('heading', { level: 2 })
      .first()
      .textContent()
    await page.keyboard.press('Shift+PageUp')
    const afterShiftPageUp = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-date'),
    )
    await page.keyboard.press('Enter')

    // Assert
    expect([afterRight, afterDown, afterHome, afterEnd]).toEqual([
      '2026-12-10',
      '2026-12-17',
      '2026-12-13',
      '2026-12-19',
    ])
    expect(headingAfterPageDown).toBe('January 2027')
    expect(afterShiftPageUp).toBe('2026-01-19')
    await expect(page.getByRole('status')).toHaveText(
      'Last action: Chosen Monday 19 January 2026.',
    )
  })

  test('the grid is one tab stop: Tab goes into the month on the day that holds the keyboard and out of it to the next control', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.calendar)
    await page.getByRole('button', { name: 'Today', exact: true }).focus()

    // Act
    await page.keyboard.press('Tab')
    const first = await page.evaluate(() =>
      document.activeElement?.getAttribute('data-date'),
    )
    await page.keyboard.press('Tab')
    const second = await page.evaluate(() =>
      document.activeElement?.getAttribute('role'),
    )

    // Assert
    expect(first).toBe('2026-12-09')
    expect(second).toBe('radio')
  })

  test('on a touch screen two taps fill a range and a closed day inside it is refused, and Monday starts the week', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.calendar)

    // Act
    await page.getByRole('radio', { name: 'Range' }).tap()
    await page.getByRole('button', { name: /^Monday 7 December 2026/ }).tap()
    await page.getByRole('button', { name: /^Wednesday 9 December 2026/ }).tap()
    const finished = await page.getByRole('status').textContent()
    await page.getByRole('button', { name: /^Saturday 12 December 2026/ }).tap()
    await page.getByRole('button', { name: /^Thursday 17 December 2026/ }).tap()
    const refused = await page.getByRole('status').textContent()
    await page.getByRole('radio', { name: 'Monday' }).tap()

    // Assert
    expect(finished).toBe(
      'Last action: Range Monday 7 December 2026 to Wednesday 9 December 2026, 3 days.',
    )
    expect(refused).toBe(
      'Last action: The range would cross Monday 14 December 2026, which is unavailable.',
    )
    await expect(
      page.getByRole('columnheader', { name: 'Monday' }),
    ).toBeVisible()
    const firstHeader = await page.locator('th').first().textContent()
    expect(firstHeader).toBe('Mon')
    await context.close()
  })
})

test.describe('the colour picker, Notebook accent colour', () => {
  /**
   * Finds the saturation and brightness thumb and the box of its field.
   *
   * @param page - The page.
   * @returns The thumb and the field it stands in.
   */
  function fieldOf(page: Page): { thumb: Locator; field: Locator } {
    const thumb = page.getByRole('slider', {
      name: 'Saturation and brightness',
    })
    return { thumb, field: thumb.locator('..') }
  }

  test('a mouse drag in the field sets saturation and brightness under the pointer and holds on the edge when the pointer leaves', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.picker)
    const { thumb, field } = fieldOf(page)
    const box = await boxOf(field)

    // Act
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25)
    await page.mouse.down()
    const atPress = await thumb.getAttribute('aria-valuetext')
    const wasDragging = await thumb.getAttribute('data-dragging')
    await page.mouse.move(box.x + box.width + 80, box.y + box.height + 80)
    const atEdge = await thumb.getAttribute('aria-valuetext')
    await page.mouse.up()

    // Assert
    expect(Math.abs(numberBefore(atPress, 'percent') - 25)).toBeLessThanOrEqual(
      1,
    )
    expect(
      Math.abs(numberBefore(atPress?.split(', ')[1] ?? null, 'percent') - 75),
    ).toBeLessThanOrEqual(1)
    expect(wasDragging).toBe('')
    expect(atEdge).toBe('Saturation 100 percent, brightness 0 percent')
    await expect(thumb).toBeFocused()
    await expect(thumb).not.toHaveAttribute('data-dragging', '')
  })

  test('a press on the hue strip sets the hue where it lands and the field is repainted in it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.picker)
    const hue = page.getByRole('slider', { name: 'Hue' })
    const box = await boxOf(hue.locator('..'))

    // Act
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2)

    // Assert
    const text = await hue.getAttribute('aria-valuetext')
    expect(Math.abs(numberBefore(text, 'degrees') - 180)).toBeLessThanOrEqual(2)
    expect(text).toContain('cyan')
    await expect(hue).toBeFocused()
  })

  test('the arrows move the field by one and with Shift by ten, Home and End go to the ends, and the hue slider takes the same keys', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.picker)
    const { thumb } = fieldOf(page)
    await thumb.focus()

    // Act
    await page.keyboard.press('ArrowRight')
    const afterRight = await thumb.getAttribute('aria-valuetext')
    await page.keyboard.press('Shift+ArrowDown')
    const afterShiftDown = await thumb.getAttribute('aria-valuetext')
    await page.keyboard.press('Home')
    const atHome = await thumb.getAttribute('aria-valuetext')
    await page.keyboard.press('End')
    const atEnd = await thumb.getAttribute('aria-valuetext')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Home')
    const hueAtHome = await page
      .getByRole('slider', { name: 'Hue' })
      .getAttribute('aria-valuetext')
    await page.keyboard.press('Shift+ArrowRight')

    // Assert
    expect(afterRight).toBe('Saturation 79 percent, brightness 85 percent')
    expect(afterShiftDown).toBe('Saturation 79 percent, brightness 75 percent')
    expect(atHome).toBe('Saturation 0 percent, brightness 75 percent')
    expect(atEnd).toBe('Saturation 100 percent, brightness 75 percent')
    expect(hueAtHome).toBe('0 degrees, red')
    await expect(page.getByRole('slider', { name: 'Hue' })).toHaveAttribute(
      'aria-valuetext',
      '10 degrees, red',
    )
  })

  test('a typed hex sets the colour, an invalid one is marked in words and keeps the colour, and Escape puts the colour back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.picker)
    const box = page.getByRole('textbox', { name: 'Hex value' })

    // Act
    await box.fill('#e69f00')
    await box.press('Enter')
    const status = await page.getByRole('status').textContent()
    await box.fill('#12')
    await box.press('Enter')

    // Assert
    expect(status).toBe('Last action: Colour set to #e69f00.')
    await expect(box).toHaveAttribute('aria-invalid', 'true')
    await expect(
      page.getByText('Use 3 or 6 hex digits, such as #3a7bd5.'),
    ).toBeVisible()
    await expect(box).toHaveAccessibleDescription(
      /Use 3 or 6 hex digits, such as #3a7bd5\./u,
    )
    await box.press('Escape')
    await expect(box).toHaveValue('#e69f00')
    await expect(box).toHaveAttribute('aria-invalid', 'false')
  })

  test('a swatch sets its colour and shows a check mark, and the contrast note follows the colour in numbers and words', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.picker)
    const note = page.getByRole('list', {
      name: 'Contrast of text on this colour',
    })

    // Act
    await page.getByRole('button', { name: 'Sun, #f0e442' }).click()

    // Assert
    await expect(
      page.getByRole('button', { name: 'Sun, #f0e442' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('textbox', { name: 'Hex value' })).toHaveValue(
      '#f0e442',
    )
    await expect(note).toContainText('White text: 1.3 to 1. Fails.')
    await expect(note).toContainText('Black text: 15.9 to 1. Passes AA.')
    await expect(page.getByRole('status')).toHaveText(
      'Last action: Picked Sun, #f0e442.',
    )
  })

  test('the Copy button writes the hex to the clipboard where the browser allows it and says so, and says it cannot where it does not', async ({
    browser,
    browserName,
  }) => {
    // Arrange
    const context = await browser.newContext(
      browserName === 'chromium'
        ? { permissions: ['clipboard-read', 'clipboard-write'] }
        : {},
    )
    const page = await context.newPage()
    await openSpecimen(page, PAGES.picker)

    // Act
    await page.getByRole('button', { name: 'Copy #2f7ed8' }).click()

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      /^Last action: (Copied #2f7ed8 to the clipboard\.|Copy is not available here\. Select the hex value and copy it by hand\.)$/u,
    )
    // Only Chromium lets a page read the clipboard back, so only there is what was written checked
    if (browserName === 'chromium') {
      expect(
        await page.evaluate(async () => navigator.clipboard.readText()),
      ).toBe('#2f7ed8')
    }
    await context.close()
  })

  test('a tap on the field and a tap on the strip set the thumbs, and a finger on the field does not scroll the page', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.picker)
    const { thumb, field } = fieldOf(page)
    const box = await boxOf(field)
    const strip = await boxOf(
      page.getByRole('slider', { name: 'Hue' }).locator('..'),
    )

    // Act
    await page.touchscreen.tap(
      box.x + box.width * 0.5,
      box.y + box.height * 0.5,
    )
    await page.touchscreen.tap(
      strip.x + strip.width * 0.25,
      strip.y + strip.height / 2,
    )

    // Assert
    const field_ = await thumb.getAttribute('aria-valuetext')
    expect(Math.abs(numberBefore(field_, 'percent') - 50)).toBeLessThanOrEqual(
      2,
    )
    const hueText = await page
      .getByRole('slider', { name: 'Hue' })
      .getAttribute('aria-valuetext')
    expect(Math.abs(numberBefore(hueText, 'degrees') - 90)).toBeLessThanOrEqual(
      3,
    )
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    await context.close()
  })
})

test.describe('the image well, Profile picture', () => {
  /**
   * Gives the well a made-up picture or file by a drag, so that a test needs no file manager. The file is drawn in the
   * page on a canvas and is a real PNG, or a stand-in of another kind or size.
   *
   * @param page - The page.
   * @param file - What to drop: its name, its type and, for a stand-in, how many bytes it reports.
   */
  async function startDrag(
    page: Page,
    file: { name: string; type: string; bytes?: number },
  ): Promise<void> {
    await page.evaluate(async (wanted) => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 120
      const context = canvas.getContext('2d')
      context?.fillRect(0, 0, 160, 120)
      const drawn = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
      })
      const parts =
        wanted.bytes !== undefined
          ? [new Uint8Array(wanted.bytes)]
          : [drawn ?? new Blob()]
      const transfer = new DataTransfer()
      transfer.items.add(new File(parts, wanted.name, { type: wanted.type }))
      Reflect.set(window, 'testTransfer', transfer)
      const well = document.querySelector('input[type="file"]')?.parentElement
      well?.dispatchEvent(
        new DragEvent('dragenter', {
          bubbles: true,
          cancelable: true,
          dataTransfer: transfer,
        }),
      )
    }, file)
  }

  /**
   * Finishes a drag that {@link startDrag} began: the drop on the well.
   *
   * @param page - The page.
   */
  async function dropOnWell(page: Page): Promise<void> {
    await page.evaluate(() => {
      const transfer = Reflect.get(window, 'testTransfer')
      const well = document.querySelector('input[type="file"]')?.parentElement
      well?.dispatchEvent(
        new DragEvent('drop', {
          bubbles: true,
          cancelable: true,
          dataTransfer: transfer,
        }),
      )
    })
  }

  test('a drag of a picture over the well makes it the drop target, and the drop reads the file, fills the well and writes its caption', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.well)
    const well = page.getByRole('group').filter({
      has: page.locator('input[type="file"]'),
    })

    // Act
    await startDrag(page, { name: 'drop.png', type: 'image/png' })

    // Assert
    await expect(well).toHaveAttribute('data-over', '')
    await expect(well).toContainText('Drop to use this picture')
    await dropOnWell(page)
    await expect(well).toHaveAttribute('data-loading', '')
    await expect(well).toContainText('Reading the file')
    await expect(
      page.getByText(/^Dropped: drop\.png, 160 by 120 px, \d+ KB$/u),
    ).toBeVisible()
    await expect(well).not.toHaveAttribute('data-loading', '')
    await expect(page.getByRole('status')).toHaveText(
      'Last action: Dropped drop.png, replacing the picture that was there.',
    )
  })

  test('a drag of text lights nothing, and a paste of a picture fills the well with a pasted caption', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.well)
    const well = page.getByRole('group').filter({
      has: page.locator('input[type="file"]'),
    })

    // Act
    await page.evaluate(() => {
      const transfer = new DataTransfer()
      transfer.setData('text/plain', 'just words')
      document
        .querySelector('input[type="file"]')
        ?.parentElement?.dispatchEvent(
          new DragEvent('dragenter', {
            bubbles: true,
            cancelable: true,
            dataTransfer: transfer,
          }),
        )
    })
    const textLitIt = await well.getAttribute('data-over')
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 120
      canvas.getContext('2d')?.fillRect(0, 0, 160, 120)
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
      })
      const transfer = new DataTransfer()
      transfer.items.add(
        new File([blob ?? new Blob()], 'image.png', { type: 'image/png' }),
      )
      // Firefox leaves the clipboard out of a constructed event, so the data carrier is put on a plain event
      const paste = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(paste, 'clipboardData', { value: transfer })
      document.dispatchEvent(paste)
    })

    // Assert
    expect(textLitIt).toBeNull()
    await expect(
      page.getByText(/^Pasted: image\.png, 160 by 120 px, \d+ KB$/u),
    ).toBeVisible()
  })

  test('a file of the wrong kind and a picture over two megabytes are turned away in words, and the picture that was there stays', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.well)
    const well = page.getByRole('group').filter({
      has: page.locator('input[type="file"]'),
    })

    // Act
    await startDrag(page, { name: 'notes.pdf', type: 'application/pdf' })
    await dropOnWell(page)
    const input = page.getByLabel(/^Profile picture/u)
    const describedBy = await input.getAttribute('aria-describedby')

    // Assert
    await expect(
      page
        .getByText('notes.pdf is not a PNG, JPEG, WebP or GIF picture.')
        .first(),
    ).toBeVisible()
    await expect(well).toHaveAttribute('data-refused', '')
    await expect(
      page.getByText('Drew: sample-1.svg, 320 by 320 px'),
    ).toBeVisible()
    expect(describedBy?.split(' ')).toHaveLength(2)
    await startDrag(page, {
      name: 'poster.png',
      type: 'image/png',
      bytes: 2_500_000,
    })
    await dropOnWell(page)
    await expect(page.getByRole('status')).toHaveText(
      'Last action: poster.png is 2.5 MB. The most is 2.0 MB.',
    )
  })

  test('Enter on the well opens the file picker, and the picture chosen there fills the well', async ({
    page,
  }) => {
    // Arrange
    const nextPicker = holdFilePickers(page)
    await openSpecimen(page, PAGES.well)
    const input = page.getByLabel(/^Profile picture/u)
    await input.focus()

    // Act
    await page.keyboard.press('Enter')
    const picker = await nextPicker()
    await picker.setFiles({
      name: 'sunrise.png',
      mimeType: 'image/png',
      buffer: ONE_PIXEL_PNG,
    })

    // Assert
    await expect(
      page.getByText('Chosen: sunrise.png, 1 by 1 px, 1 KB'),
    ).toBeVisible()
    await expect(input).toHaveAccessibleName('Profile picture, sunrise.png')
  })

  test('a press on the Choose a file button and a click on the well both open the picker', async ({
    page,
  }) => {
    // Arrange
    const nextPicker = holdFilePickers(page)
    await openSpecimen(page, PAGES.well)

    // Act
    await page.getByRole('button', { name: 'Choose a file' }).click()
    const fromButton = await nextPicker()
    await page.getByLabel(/^Profile picture/u).click()
    const fromWell = await nextPicker()

    // Assert
    expect([fromButton.isMultiple(), fromWell.isMultiple()]).toEqual([
      false,
      false,
    ])
  })

  test('Delete on the well removes the picture and turns Remove off, and the sample button draws the next picture', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.well)
    const input = page.getByLabel(/^Profile picture/u)
    await input.focus()

    // Act
    await page.keyboard.press('Delete')

    // Assert
    await expect(page.getByText('No picture.')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Remove picture' }),
    ).toBeDisabled()
    await expect(input).toBeFocused()
    await page.getByRole('button', { name: 'Draw a sample picture' }).click()
    await expect(
      page.getByText('Drew: sample-2.svg, 320 by 320 px'),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Remove picture' }),
    ).toBeEnabled()
  })

  test('on a touch screen a tap on a button draws a sample and a tap on Remove empties the well', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.well)

    // Act
    await page.getByRole('button', { name: 'Draw a sample picture' }).tap()
    await page.getByRole('button', { name: 'Remove picture' }).tap()

    // Assert
    await expect(page.getByText('No picture.')).toBeVisible()
    await context.close()
  })
})

test.describe('the rich text editor, Trip note', () => {
  /**
   * Finds the editing region.
   *
   * @param page - The page.
   * @returns The region.
   */
  function regionOf(page: Page): Locator {
    return page.getByRole('textbox', { name: 'Trip note' })
  }

  /**
   * Reads the document that the page shows under the editor, with the engines' no-break spaces made plain.
   *
   * @param page - The page.
   * @returns The kept document as markup.
   */
  async function keptOf(page: Page): Promise<string> {
    const text = await page.locator('pre').textContent()
    return (text ?? '').replaceAll(' ', ' ')
  }

  /**
   * Empties the note with its own button, which also puts the caret in the region.
   *
   * @param page - The page.
   */
  async function startEmpty(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Clear note' }).click()
    await expect(regionOf(page)).toBeFocused()
  }

  test('an empty note shows its placeholder in the region, and typing takes it away', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)

    // Act
    await startEmpty(page)
    const placeholder = await regionOf(page).evaluate(
      (region) => getComputedStyle(region, '::before').content,
    )
    await page.keyboard.type('Hi')

    // Assert
    expect(placeholder).toBe('"Write a note for the trip"')
    await expect(regionOf(page)).not.toHaveAttribute('data-empty', '')
    expect(await keptOf(page)).toBe('<p>Hi</p>')
  })

  test('a toolbar button formats the selected text, says aria-pressed for the caret and writes the sentence', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    await startEmpty(page)
    await page.keyboard.type('Plan')
    await page.keyboard.press('ControlOrMeta+a')

    // Act
    await page.getByRole('button', { name: 'Bold', exact: true }).click()

    // Assert
    expect(await keptOf(page)).toBe('<p><strong>Plan</strong></p>')
    await expect(
      page.getByRole('button', { name: 'Bold', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('status')).toHaveText(
      'Last action: Bold is on.',
    )
    await expect(regionOf(page)).toBeFocused()
  })

  test('Ctrl or Cmd with B, I and U format the next letters in the same way in every browser', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    await startEmpty(page)

    // Act
    await page.keyboard.type('a ')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.type('b')
    // The page reads the caret's marks when the browser says the selection changed, a moment after the key
    await expect(
      page.getByRole('button', { name: 'Bold', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('ControlOrMeta+b')
    await page.keyboard.type(' c ')
    await page.keyboard.press('ControlOrMeta+i')
    await page.keyboard.type('d')
    await page.keyboard.press('ControlOrMeta+i')
    await page.keyboard.type(' e ')
    await page.keyboard.press('ControlOrMeta+u')
    await page.keyboard.type('f')
    await page.keyboard.press('ControlOrMeta+u')
    await page.keyboard.type(' g')

    // Assert
    await expect
      .poll(async () => keptOf(page))
      .toBe('<p>a <strong>b</strong> c <em>d</em> e <u>f</u> g</p>')
  })

  test('the list buttons make a bulleted list and turn the whole of it into a numbered one, and say which is on', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    await startEmpty(page)
    await page.keyboard.type('One')
    const bulleted = page.getByRole('button', { name: 'Bulleted list' })
    const numbered = page.getByRole('button', { name: 'Numbered list' })

    // Act
    await bulleted.click()
    await page.keyboard.press('Enter')
    await page.keyboard.type('Two')

    // Assert
    await expect
      .poll(async () => keptOf(page))
      .toBe('<ul>\n  <li>One</li>\n  <li>Two</li>\n</ul>')
    await expect(bulleted).toHaveAttribute('aria-pressed', 'true')
    await expect(numbered).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('ControlOrMeta+a')
    await numbered.click()
    await expect
      .poll(async () => keptOf(page))
      .toBe('<ol>\n  <li>One</li>\n  <li>Two</li>\n</ol>')
    await expect(numbered).toHaveAttribute('aria-pressed', 'true')
    await expect(bulleted).toHaveAttribute('aria-pressed', 'false')
  })

  test('the buttons follow the caret into bold, italic and plain text', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    const bold = page.getByRole('button', { name: 'Bold', exact: true })
    const italic = page.getByRole('button', { name: 'Italic' })

    // Act
    await regionOf(page).locator('strong').click()

    // Assert
    await expect(bold).toHaveAttribute('aria-pressed', 'true')
    await expect(italic).toHaveAttribute('aria-pressed', 'false')
    await regionOf(page).locator('em').click()
    await expect(bold).toHaveAttribute('aria-pressed', 'false')
    await expect(italic).toHaveAttribute('aria-pressed', 'true')
    await regionOf(page).getByText('Leave by nine on Saturday.').click()
    await expect(bold).toHaveAttribute('aria-pressed', 'false')
    await expect(italic).toHaveAttribute('aria-pressed', 'false')
  })

  test('the toolbar is one tab stop with the arrow keys moving between its buttons round the ends, and a press on a button formats the selection', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    // A paragraph with no mark in it: on a stretch that starts in bold text the engines disagree about what Bold does
    await regionOf(page)
      .getByText('Leave by nine on Saturday.')
      .click({ clickCount: 3 })
    const focusedName = async (): Promise<string | null | undefined> =>
      page.evaluate(() => document.activeElement?.getAttribute('aria-label'))

    // Act
    await page.keyboard.press('Shift+Tab')
    const onToolbar = await page.evaluate(
      () => document.activeElement?.closest('[role="toolbar"]') !== null,
    )
    const first = await focusedName()
    await page.keyboard.press('ArrowRight')
    const afterRight = await focusedName()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    const roundTheEnd = await focusedName()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space')

    // Assert
    expect(onToolbar).toBe(true)
    expect([first, afterRight, roundTheEnd]).toEqual([
      'Bold',
      'Italic',
      'Numbered list',
    ])
    await expect(
      page.getByRole('button', { name: 'Bold', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(regionOf(page)).toBeFocused()
    await expect
      .poll(async () => keptOf(page))
      .toContain('<strong>Leave by nine on Saturday.</strong>')
  })

  test('a paste is kept as plain text: the words come in and the formatting it carried stays out', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    await startEmpty(page)

    // Act
    await page.evaluate(() => {
      const transfer = new DataTransfer()
      transfer.setData(
        'text/html',
        '<b>Bold</b> <a href="https://example.test">words</a>',
      )
      transfer.setData('text/plain', 'Bold words')
      // Firefox leaves the clipboard out of a constructed event, so the data carrier is put on a plain event
      const paste = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(paste, 'clipboardData', { value: transfer })
      document.querySelector('[role="textbox"]')?.dispatchEvent(paste)
    })

    // Assert
    expect(await keptOf(page)).toBe('<p>Bold words</p>')
    await expect(page.getByRole('status')).toHaveText(
      'Last action: Pasted as plain text, 10 characters.',
    )
  })

  test('read only keeps the text but takes away typing and formatting, dims the toolbar and gives it back when turned off', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.editor)
    const region = regionOf(page)
    await page.getByRole('button', { name: 'Read only' }).click()

    // Act
    await region.getByText('Leave by nine on Saturday.').click()
    await page.keyboard.type('zzz')

    // Assert
    await expect(region).toHaveAttribute('contenteditable', 'false')
    await expect(region).toHaveAttribute('aria-readonly', 'true')
    await expect(region).not.toContainText('zzz')
    await expect(
      page.getByRole('button', { name: 'Clear note' }),
    ).toBeDisabled()
    await expect(
      page.getByRole('button', { name: 'Bold', exact: true }),
    ).toHaveAttribute('data-disabled', '')
    await page.getByRole('button', { name: 'Read only' }).click()
    await expect(region).toHaveAttribute('contenteditable', 'true')
    await expect(page.getByRole('button', { name: 'Clear note' })).toBeEnabled()
  })

  test('on a touch screen a tap on a toolbar button formats the selected text and keeps the caret in the text', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await openSpecimen(page, PAGES.editor)
    await page.getByRole('button', { name: 'Clear note' }).tap()
    await page.keyboard.type('Hello')
    await page.keyboard.press('ControlOrMeta+a')

    // Act
    await page.getByRole('button', { name: 'Italic' }).tap()

    // Assert
    expect(await page.locator('pre').textContent()).toBe(
      '<p><em>Hello</em></p>',
    )
    await context.close()
  })
})

test.describe('the chart, Sales three ways', () => {
  test('the plot is a named tab stop with a ring, and the tooltip of the peak stays shown while it has the focus', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.chart)
    const plot = page.getByRole('group', {
      name: 'Bar chart: loaves sold, Monday to Saturday',
    })

    // Act
    await plot.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')

    // Assert
    await expect(plot).toBeFocused()
    await expect(plot).toHaveAccessibleDescription(
      /Both bakeries sell the most on Saturday/u,
    )
    expect(
      await plot.evaluate((element) => getComputedStyle(element).outlineColor),
    ).toBe('rgb(124, 183, 255)')
    await expect(plot.locator('.peak .tip')).toBeVisible()
    await expect(plot.locator('.col:not(.peak) .tip').first()).toBeHidden()
  })

  test(
    'pointing at a day shows its tooltip and leaving hides it',
    // A tooltip that a pointer brings is the desktop's: the page draws it under (hover: hover), and a touch screen reads
    // the same numbers in the table and at the peak under the focus
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page, PAGES.chart)
      const plot = page.getByRole('group', {
        name: 'Line chart: loaves sold, Monday to Saturday',
      })
      const wednesday = plot.locator('.col').nth(2)

      // Act
      await wednesday.locator('.band').hover()

      // Assert
      await expect(wednesday.locator('.tip')).toBeVisible()
      await expect(wednesday.locator('.tip')).toContainText('Harbour 45')
      await expect(wednesday.locator('.tip')).toContainText('Hill 29')
      await page.mouse.move(0, 0)
      await expect(wednesday.locator('.tip')).toBeHidden()
    },
  )

  test('the same numbers are in a table with a caption, headers and totals, and every state has its own named section', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.chart)

    // Act
    const table = page.getByRole('table', {
      name: 'Loaves sold, Monday to Saturday',
    })
    const totals = await table.locator('tfoot td').allTextContents()
    const headings = await page.locator('h2.state').allTextContents()

    // Assert
    await expect(table.getByRole('columnheader')).toHaveText([
      'Day',
      'Harbour',
      'Hill',
    ])
    expect(totals).toEqual(['327', '245'])
    expect(headings).toEqual([
      'Bar chart',
      'Line chart',
      'Table',
      'Tooltip, hover held on',
      'Plot focus, held on',
      'Empty',
      'Loading',
      'Chart and its kinds',
    ])
    await expect(page.getByText('Loading the sales numbers.')).toBeVisible()
    await expect(
      page.getByText(
        'No sales have been recorded yet. The bars appear after the first sale.',
      ),
    ).toBeVisible()
  })

  test('the two series are told apart by more than colour: a pattern, a marker shape, a dash and a name at the end of the line', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, PAGES.chart)
    // Asked by its title's id: Firefox 1.65 crashes when a locator by role reads the name of a box named by aria-labelledby
    const line = page.locator('[aria-labelledby="sp-line-title"]')

    // Act
    const dashed = await line
      .locator('.line-b')
      .evaluate((element) => getComputedStyle(element).strokeDasharray)
    const endLabels = await line.locator('.end').allTextContents()

    // Assert
    expect(dashed).not.toBe('none')
    expect(endLabels.map((label) => label.replace(/\s+/gu, ''))).toEqual([
      'Harbour88',
      'Hill61',
    ])
    await expect(line.locator('.dot-a').first()).toBeVisible()
    await expect(line.locator('.dot-b').first()).toBeVisible()
  })
})
