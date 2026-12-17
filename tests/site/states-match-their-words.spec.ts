import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, pageHasAnswered } from './page-clock.ts'
import { paintedPictureOf } from './painted-picture.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual reviews of the fifteen fixes after the audit of version 1 found in nine specimens whose
 * samples, states or words did not match the live part beside them (2026-12-10): the sheet's held picture took the Tab
 * and its live sheet stayed open on Escape (#674), the inspector's sample of a wrong colour was drawn in another look
 * than the live field's (#676), the responsive layout's laptop drawing broke its header in the tablet's stage (#681),
 * the image's zoom row drew a stray mark when open (#683), WebKit drew today's date in an empty date field (#685), the
 * microcopy's two columns did not line their rows up (#687), and the inline edit's samples showed no selection, a
 * bolder spinner and a broken sentence (#688). The fourth look of version 1's round found the choice cards' chosen card
 * that is switched off lighting up under a mouse as a live chosen card does (#1130).
 */

/** The windows a specimen must hold in: the stage's 342 px window, a phone, a tablet and a laptop. */
const WINDOWS = [342, 390, 768, 1280] as const

/**
 * Opens a specimen on its own page in a window of the given width and waits until it has run.
 *
 * @param page - The page.
 * @param variant - The variant's id.
 * @param width - The window's width in px.
 */
async function openSpecimen(
  page: Page,
  variant: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the card of a static specimen's state by the words of its heading.
 *
 * @param page - The page.
 * @param heading - The heading's words, whole.
 * @returns The card.
 */
function cellOf(page: Page, heading: string): Locator {
  return page.locator('section.cell').filter({
    has: page.getByRole('heading', { name: heading, exact: true }),
  })
}

/**
 * Says whether the element that holds the focus stands inside the live sheet.
 *
 * @param page - The page.
 * @returns The words of the focused control, and whether it is the sheet's.
 */
async function focusedControl(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    const words = focused?.textContent?.trim() ?? ''
    return focused?.closest('#sp-sheet') === null
      ? words
      : `${words} (in the sheet)`
  })
}

// One test for each window the stage and the specimen page give the sheet
for (const width of [390, 1280]) {
  test(`at ${String(width)}px the sheet opened from the keyboard takes the next Tab, and Escape closes it as Cancel with the focus back on its button (#674)`, async ({
    page,
  }) => {
    // protects=the live sheet behaves as a sheet: the Tab after its button goes into it, and Escape answers it as Cancel (#674: Tab went on to the held Open picture's Cancel and Archive, which did nothing, and Escape left the sheet open); fails_when=a held picture takes the Tab, the sheet's buttons come before its own button, or Escape leaves it open or the focus elsewhere; no_claim=where the sheet stands, which static-popovers.spec.ts reads
    // Arrange
    await openSpecimen(page, 'sheet--states', width)
    const opener = page.getByRole('button', { name: 'Archive project…' })
    const sheet = page.getByRole('dialog', {
      name: 'Archive project "Brand site"?',
    })
    await opener.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(sheet).toBeVisible()
    await pressTab(page)
    const afterTab = await focusedControl(page)
    await pressTab(page)
    const afterSecondTab = await focusedControl(page)
    await page.keyboard.press('Escape')

    // Assert
    expect([afterTab, afterSecondTab]).toEqual([
      'Cancel (in the sheet)',
      'Archive (in the sheet)',
    ])
    await expect(sheet).toBeHidden()
    await expect(opener).toBeFocused()
  })
}

test('every held picture of the sheet takes no focus: the Open window, the held focus row, the field held empty and the blocked window (#674)', async ({
  page,
}) => {
  // protects=a held-on copy of a sheet's state is a picture (DESIGN.md, "A held-on state is a picture"); fails_when=a button of the Open window, of the "Focus, held on" row, of the Disabled action sheet or of the blocked window of "Other windows stay usable" can take the focus; no_claim=the live rows "Real hover" and "Real focus" and the second window's Mark done, which are live on purpose
  // Arrange
  await openSpecimen(page, 'sheet--states', 1280)
  const pictures = [
    cellOf(page, 'Open').locator('.win'),
    cellOf(page, 'Focus').locator('.it').nth(1),
    cellOf(page, 'Disabled action').locator('.sh'),
    cellOf(page, 'Other windows stay usable').locator('.win').first(),
  ]

  // Act
  const focusable = await Promise.all(
    pictures.map(async (picture) =>
      picture.evaluate(
        (box) =>
          Array.from(box.querySelectorAll('button, input')).filter(
            (control) =>
              // A control that the focus can reach is neither inert nor disabled
              control.closest('[inert]') === null &&
              (control instanceof HTMLButtonElement ||
                control instanceof HTMLInputElement) &&
              !control.disabled,
          ).length,
      ),
    ),
  )

  // Assert
  expect(focusable).toEqual([0, 0, 0, 0])
})

test("the sheet's Play box says at the head of the states what it plays: the Saving state's ring (#674)", async ({
  page,
}) => {
  // protects=the box at the head of the states names what it moves (#674: "Play" said nothing, and only the Saving state's note, screens below, said it turns the ring); fails_when=the box's label no longer names the Saving state's ring; no_claim=the ring's motion, which the specimens' motion specs read
  // Arrange
  await openSpecimen(page, 'sheet--states', 390)

  // Act
  const play = page.getByRole('checkbox', {
    name: "Play the Saving state's ring",
  })

  // Assert
  await expect(play).toBeVisible()
})

test("the inspector's sample of a colour that is not six digits draws what the live colour field draws for it: the edge, the corner and the sentence (#676)", async ({
  page,
}) => {
  // protects=a state sample is drawn with the live part's own look (#676: the sample drew a grey edge, a 2px corner and a shorter sentence, where the live field drew a red edge, a 6px corner and "Use a # and six digits, such as #2f6f5a."); fails_when=the sample's edge colour, corner or sentence differs from the live field's with the same value; no_claim=the ring, which the sample holds on and the live field draws only for the keyboard
  // Arrange
  await openSpecimen(page, 'inspector--token-aware-property-inspector', 390)
  await page.getByRole('button', { name: 'Detach' }).click()
  const colour = page.getByRole('textbox', { name: 'Colour' })
  await colour.fill('#2f6f5')
  const sample = page.locator('[aria-hidden="true"] [aria-invalid="true"]')

  // Act
  const lookOf = async (box: Locator, sentence: Locator): Promise<string[]> => [
    ...(await box.evaluate((element) => {
      const style = getComputedStyle(element)
      return [style.borderTopColor, style.borderTopLeftRadius]
    })),
    (await sentence.textContent()) ?? '',
  ]
  const live = await lookOf(
    colour,
    page.locator(
      `[id="${(await colour.getAttribute('aria-describedby')) ?? ''}"]`,
    ),
  )
  const pinned = await lookOf(sample, sample.locator('xpath=../../p'))

  // Assert
  expect(live[2]).toBe('Use a # and six digits, such as #2f6f5a.')
  expect(pinned).toEqual(live)
})

// One test for each window and each stage that holds the three drawings
for (const width of [342, 390, 704, 768, 1024, 1280]) {
  test(`at ${String(width)}px the responsive layout's laptop drawing keeps its header on one line, with a gap between the name and the links (#681)`, async ({
    page,
  }) => {
    // protects=the drawing of a laptop's header reads as one bar (#681: in the tablet's 704px stage "Workroom" ran into "Projects" and "Projects Tasks" broke onto two lines); fails_when=the header's words stand on two lines or touch; no_claim=the tablet's and the phone's drawings, whose headers hold a menu button
    // Arrange
    await openSpecimen(page, 'responsive-layout--states', width)
    const words = page.locator('.dv.d .hd b')

    // Act
    const header = await words.evaluateAll((elements) => {
      const boxes = elements.map((element) => element.getBoundingClientRect())
      return {
        words: boxes.length,
        lines: new Set(boxes.map((box) => Math.round(box.top))).size,
        lineHeights: [...new Set(boxes.map((box) => Math.round(box.height)))],
        gap: Math.round(
          Math.max(...boxes.map((box) => box.left)) -
            Math.min(...boxes.map((box) => box.right)),
        ),
      }
    })

    // Assert
    expect(header.words).toBe(2)
    expect(header.lines).toBe(1)
    expect(header.lineHeights).toHaveLength(1)
    expect(header.gap).toBeGreaterThanOrEqual(8)
  })
}

// One test for each window
for (const width of WINDOWS) {
  test(`at ${String(width)}px the image's zoom rows draw a + closed and a − open in one place before the thumbnail, so the thumbnail stays where it is (#683)`, async ({
    page,
  }) => {
    // protects=a zoom row's marker takes the same room open and closed (#683: the open row drew a "−" where the closed row drew none, and its thumbnail stood about 24px right of the closed row's); fails_when=a row draws no marker or another width of marker in one state, or the open row's thumbnail stands elsewhere than the closed row's; no_claim=the marks of the other folds of the page
    // Arrange
    await openSpecimen(page, 'image--states', width)
    const rows = page.locator('details.zoom')

    // Act
    const looks = await rows.evaluateAll((elements) =>
      elements.map((row) => {
        const summary = row.querySelector('summary')
        const thumbnail = row.querySelector('.th')
        return {
          open: row.hasAttribute('open'),
          mark:
            summary === null
              ? 'no summary'
              : getComputedStyle(summary, '::before').content,
          thumbnailFromRowLeft:
            thumbnail === null
              ? -1
              : Math.round(
                  thumbnail.getBoundingClientRect().left -
                    row.getBoundingClientRect().left,
                ),
        }
      }),
    )
    const [closed, open] = looks

    // Assert
    expect(looks.map(({ open: isOpen, mark }) => ({ isOpen, mark }))).toEqual([
      { isOpen: false, mark: '"+"' },
      { isOpen: true, mark: '"−"' },
    ])
    expect(open?.thumbnailFromRowLeft).toBe(closed?.thumbnailFromRowLeft)
  })
}

/**
 * Finds the height at which a field's own text is drawn: the middle of the rows of the field's picture that hold ink
 * brighter than its ground, between its two edges.
 *
 * @param page - The page.
 * @param field - The field.
 * @returns The middle of the ink's rows, from the field's top, and the field's height, both in px.
 */
async function inkMiddleOf(
  page: Page,
  field: Locator,
): Promise<{ readonly inkMiddle: number; readonly height: number }> {
  const picture = await paintedPictureOf(page, field)
  /** The sum of a pixel's three channels: a pixel of text is much brighter than the near-black ground. */
  const brightnessAt = (x: number, y: number): number =>
    picture.channels
      .slice((y * picture.width + x) * 4, (y * picture.width + x) * 4 + 3)
      .reduce((sum, channel) => sum + channel, 0)
  // The columns read: short of the edges, and of a calendar button at the far end
  const columns = Array.from(
    { length: Math.min(picture.width - 4, 160) - 4 },
    (_, index) => index + 4,
  )
  // The rows inside the edges that hold a pixel of ink
  const rows = Array.from(
    { length: picture.height - 6 },
    (_, index) => index + 3,
  ).filter((y) => columns.some((x) => brightnessAt(x, y) > 240))
  const first = Math.min(...rows)
  const last = Math.max(...rows)
  return { inkMiddle: (first + last + 1) / 2, height: picture.height }
}

// One test for each width the review read the form at
for (const width of [390, 1280]) {
  test(`at ${String(width)}px an empty date field of the property filter reads as empty, with a hint in the middle of its height where the engine draws the field's text itself (#685)`, async ({
    page,
  }) => {
    // protects=an empty date field says it is empty (#685: WebKit drew today's date in grey, set high in the box, as if it were chosen); fails_when=the hint is missing where the engine's own text is hidden, or the field's text stands off the middle of its height; no_claim=the hint an engine with no ::-webkit-datetime-edit draws, which is its own
    // Arrange
    await openSpecimen(page, 'property-filter--form-and-query-line', width)
    const toDate = page.getByLabel('To date', { exact: true })
    // On a phone the Dates group is folded until it is opened
    if (!(await toDate.isVisible())) {
      await page.getByRole('button', { name: /^Dates/ }).click()
    }
    const hint = toDate.locator('xpath=following-sibling::span')

    // Act
    const fromDate = await inkMiddleOf(
      page,
      page.getByLabel('From date', { exact: true }),
    )
    const empty = await inkMiddleOf(page, toDate)
    const drawsItsOwnText = await page.evaluate(() =>
      CSS.supports('selector(::-webkit-datetime-edit)'),
    )

    // Assert
    await expect(toDate).toHaveValue('')
    // An engine with no `::-webkit-datetime-edit` (Firefox) keeps its own hint of the date's form
    if (!drawsItsOwnText) {
      await expect(hint).toBeHidden()
    } else {
      await expect(hint).toBeVisible()
      await expect(hint).toHaveText('Any day')
    }
    expect(Math.abs(fromDate.inkMiddle - fromDate.height / 2)).toBeLessThan(2.5)
    expect(Math.abs(empty.inkMiddle - empty.height / 2)).toBeLessThan(2.5)
  })
}

// One test for each window wide enough to set the two columns side by side
for (const width of [768, 1280]) {
  test(`at ${String(width)}px the microcopy's Vague and Clear columns start each matching row at one height (#687)`, async ({
    page,
  }) => {
    // protects=the two columns read as one layout with other words, as the specimen says (#687: Hint, Error and Confirm stood 19 to 20px apart); fails_when=a row of one column starts higher or lower than the same row of the other; no_claim=the phone, where the columns stack
    // Arrange
    await openSpecimen(page, 'microcopy--states', width)

    // Act
    const tops = await page
      .locator('section.cell')
      .evaluateAll((cells) =>
        cells.map((cell) =>
          Array.from(cell.querySelectorAll('.sn'), (name) =>
            Math.round(name.getBoundingClientRect().top),
          ),
        ),
      )

    // Assert
    expect(tops).toHaveLength(2)
    expect(tops[0]).toHaveLength(5)
    expect(tops[1]).toEqual(tops[0])
  })
}

test("the inline edit's Editing sample draws its value selected in the live input's colours (#688)", async ({
  page,
}) => {
  // protects=the Editing sample shows the selection its words name (#688: it drew the input with no selection, while the live row selects the value); fails_when=the sample draws no selection, or another colour than the live input's selection; no_claim=the browser's own drawing of the selection, which a picture cannot pin
  // Arrange
  await openSpecimen(page, 'inline-edit--project-details', 390)
  const row = page.locator('[data-row="project name"]')
  await row.getByRole('button', { name: /Project name/ }).click()
  const input = row.getByRole('textbox')

  // Act
  const live = await input.evaluate((element) => {
    const selection = getComputedStyle(element, '::selection')
    return {
      isSelectedWhole:
        element instanceof HTMLInputElement &&
        element.selectionStart === 0 &&
        element.selectionEnd === element.value.length,
      colours: [selection.backgroundColor, selection.color],
    }
  })
  const sample = await page
    .locator('[aria-hidden="true"] span')
    .filter({ hasText: /^Harbour Cup regatta$/ })
    .evaluateAll((spans) =>
      spans
        .map((span) => getComputedStyle(span))
        .filter((style) => style.backgroundColor !== 'rgba(0, 0, 0, 0)')
        .map((style) => [style.backgroundColor, style.color]),
    )

  // Assert
  expect(live.isSelectedWhole).toBe(true)
  expect(sample).toEqual([live.colours])
})

test("the inline edit's Save draws its saving ring at the check's stroke and size (#688)", async ({
  page,
}) => {
  // protects=the mark in Save keeps its weight while a save runs (#688: the check turned into a spinner of stroke 3 on a larger ring, so the mark swelled and darkened beside the check and the cross); fails_when=the ring's stroke differs from the check's, or its drawing is wider or taller than the check's box; no_claim=the ring's turn, which the motion specs read
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // A save lasts the 900 ms of a timer of the page, which the test holds: Save leaves with the save, and a read of its
  // ring made past the 900 ms finds no Save and waits out the test (#1081)
  await page.clock.install()
  await openSpecimen(page, 'inline-edit--project-details', 1280)
  await holdThePageClock(page)
  const row = page.locator('[data-row="project name"]')
  await row.getByRole('button', { name: /Project name/ }).click()
  const save = row.getByRole('button', { name: 'Save' })
  const markOf = async (): Promise<{ stroke: string; size: string }> =>
    save.locator('svg').evaluate((svg) => {
      // The laid-out size, which a turn of the ring does not change as it changes the ring's bounding box
      const { width, height } = getComputedStyle(svg)
      return {
        stroke: svg.getAttribute('stroke-width') ?? '',
        size: `${width}x${height}`,
      }
    })
  const check = await markOf()
  const checkDrawing = await save
    .locator('svg path')
    .evaluate((path) =>
      path instanceof SVGGraphicsElement
        ? Math.round(path.getBBox().width * 100) / 100
        : -1,
    )

  // Act
  await row.getByRole('textbox').fill('Harbour Cup 2028')
  await page.keyboard.press('Enter')
  await expect(row).toHaveAttribute('data-phase', 'saving')
  const ring = await markOf()
  const ringDrawing = await save
    .locator('svg path')
    .evaluate((path) =>
      path instanceof SVGGraphicsElement
        ? Math.round(
            Math.max(path.getBBox().width, path.getBBox().height) * 100,
          ) / 100
        : -1,
    )

  // Assert
  expect(ring).toEqual(check)
  expect(ringDrawing).toBeLessThanOrEqual(checkDrawing)
})

test("the inline edit's Empty value state says its sentence whole (#688)", async ({
  page,
}) => {
  // protects=the key's sentence reads as a sentence (#688: "A value that may be empty and is says what to do instead"); fails_when=the Empty value state's words change back to a broken sentence; no_claim=the other states' words
  // Arrange
  await openSpecimen(page, 'inline-edit--project-details', 390)

  // Act
  const sentence = page.getByText(
    'An empty value says what to do instead: Add a note, in a quiet italic. It is a button like any other value.',
  )

  // Assert
  await expect(sentence).toBeVisible()
})

// One test for each window
for (const width of WINDOWS) {
  test(`at ${String(width)}px the social login key's pinned Email boxes set their word in the middle of their height, as the live box does (#689)`, async ({
    page,
  }) => {
    // protects=a pinned box draws its word where the live input draws its placeholder (#689: the key's Email box set "Email" at the top of its 48px box); fails_when=the word's middle stands more than a pixel off the box's middle; no_claim=the live box, whose input centres its placeholder itself
    // Arrange
    await openSpecimen(page, 'social-login--providers-above-email', width)
    const boxes = page
      .locator('[aria-hidden="true"] span')
      .filter({ hasText: /^Email$/ })

    // Act
    const offsets = await boxes.evaluateAll((elements) =>
      elements.map((box) => {
        const words = document.createRange()
        words.selectNodeContents(box)
        const wordsBox = words.getBoundingClientRect()
        const boxBox = box.getBoundingClientRect()
        return Math.round(
          Math.abs(
            wordsBox.top +
              wordsBox.height / 2 -
              (boxBox.top + boxBox.height / 2),
          ),
        )
      }),
    )

    // Assert
    expect(offsets.length).toBeGreaterThanOrEqual(3)
    expect(offsets.every((offset) => offset <= 1)).toBe(true)
  })
}

/**
 * Reads the ground and the edge a choice card draws: its background colour and its box shadow.
 *
 * @param card - The card.
 * @returns The two values, in the browser's own words.
 */
async function groundAndEdgeOf(
  card: Locator,
): Promise<{ ground: string; edge: string }> {
  return card.evaluate((element) => {
    const style = getComputedStyle(element)
    return { ground: style.backgroundColor, edge: style.boxShadow }
  })
}

test(
  "a mouse on either card of the choice cards' Disabled cell changes neither its ground nor its edge, while the live chosen card takes its hover look (#1130)",
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, 'choice-cards--states', 1280)
    const disabledCards = cellOf(page, 'Disabled').locator('label.cd')
    const soldOut = disabledCards.filter({ hasText: 'Sold out' })
    const locked = disabledCards.filter({
      hasText: 'Locked to your current plan.',
    })
    const liveTeam = cellOf(page, 'Rest and selected, pick one')
      .locator('label.cd')
      .filter({ hasText: 'Ten projects, 50 GB of files.' })
    await expect(locked.locator('input')).toBeChecked()
    await expect(liveTeam.locator('input')).toBeChecked()
    const soldOutAtRest = await groundAndEdgeOf(soldOut)
    const lockedAtRest = await groundAndEdgeOf(locked)
    const liveTeamAtRest = await groundAndEdgeOf(liveTeam)

    // Act
    await soldOut.hover()
    await pageHasAnswered(page)
    const soldOutUnderPointer = await groundAndEdgeOf(soldOut)
    await locked.hover()
    await pageHasAnswered(page)
    const lockedUnderPointer = await groundAndEdgeOf(locked)
    await liveTeam.hover()
    await pageHasAnswered(page)
    const liveTeamUnderPointer = await groundAndEdgeOf(liveTeam)

    // Assert
    expect(lockedAtRest).toEqual({ ground: 'rgba(0, 0, 0, 0)', edge: 'none' })
    expect(lockedUnderPointer).toEqual({
      ground: 'rgba(0, 0, 0, 0)',
      edge: 'none',
    })
    expect(soldOutAtRest).toEqual({ ground: 'rgba(0, 0, 0, 0)', edge: 'none' })
    expect(soldOutUnderPointer).toEqual({
      ground: 'rgba(0, 0, 0, 0)',
      edge: 'none',
    })
    expect(liveTeamAtRest.ground).toBe('rgb(27, 42, 63)')
    expect(liveTeamUnderPointer.ground).toBe('rgb(34, 54, 79)')
    expect(liveTeamUnderPointer.edge).toContain('rgb(124, 183, 255)')
  },
)
