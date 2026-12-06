import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Holds what the visual reviews of #218 measured on `path-bar--finder-window`: the name of the folder row of the file
 * window started 5px right of the names of the file rows (the folder's icon is wider than the document's and the icon
 * box had no width of its own), and the caption under the first long-path bar named a picture the phone does not show
 * ("Window 36 rem wide: icons only between the ends" over a bar folded into one button).
 */

/** The page of the specimen. */
const SPECIMEN_PAGE = '/specimens/path-bar--finder-window'

/** The windows of the review: the stage's phone window, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** The caption of the first long-path bar while the bar shows only the icons between its ends. */
const CAPTION_ICONS_ONLY =
  'Window wider than 30 rem: icons only between the ends.'

/** The caption of the first long-path bar while the bar is folded into one button. */
const CAPTION_FOLDED =
  'Window 30 rem wide or less, as on a phone: folded into one button.'

/**
 * Opens the specimen page in a window of one width and waits until the page has run.
 *
 * @param page - The page.
 * @param width - The window's width in CSS px.
 */
async function openSpecimen(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(SPECIMEN_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where the name of each row of the file window starts.
 *
 * @param page - The specimen page.
 * @returns The words of each name and the distance of its left edge from the window's left, rounded to a tenth of a px,
 * from the first row down.
 */
async function nameStarts(
  page: Page,
): Promise<{ readonly name: string; readonly left: number }[]> {
  return page.locator('.file .fn').evaluateAll((names) =>
    names.map((name) => ({
      name: name.textContent,
      left: Math.round(name.getBoundingClientRect().left * 10) / 10,
    })),
  )
}

// One test for each window the file list is read in
for (const width of [390, 1280]) {
  test(`the names of every row of the file window start at one x, whichever icon the row has, in a window ${String(width)}px wide`, async ({
    page,
  }) => {
    // protects=a folder's name stands under the file names above it, not 5px right of them; fails_when=a row's icon box takes the width of its icon, so the folder row (an 18px icon) puts its name 5px right of a document row (13px); no_claim=the names inside the path bars, which are not a column
    // Arrange
    await openSpecimen(page, width)

    // Act
    const starts = await nameStarts(page)

    // Assert
    expect(starts.map(({ name }) => name)).toEqual([
      'plan.txt',
      'seed-list.csv',
      'table-map.pdf',
      'volunteers',
    ])
    expect(new Set(starts.map(({ left }) => left)).size).toBe(1)
  })
}

/**
 * Reads what the first long-path bar draws between its ends: which middle folders still take room (icon only, since
 * their names are clipped to a pixel), and whether the button that stands for them is on the bar.
 *
 * @param page - The specimen page.
 * @returns How many middle folders are drawn, how many of those still draw a name wider than a pixel, and whether the
 * button of the folded form is drawn.
 */
async function longBarForm(page: Page): Promise<{
  readonly middleFolders: number
  readonly namedFolders: number
  readonly hasFoldButton: boolean
}> {
  return page.locator('.pbar.w36').evaluate((bar) => {
    const middle = Array.from(bar.querySelectorAll('li.mid')).filter(
      (item) => getComputedStyle(item).display !== 'none',
    )
    return {
      middleFolders: middle.length,
      // A name clipped to one pixel is not a name a reader sees
      namedFolders: middle.filter(
        (item) => (item.querySelector('.nm')?.clientWidth ?? 0) > 1,
      ).length,
      hasFoldButton:
        getComputedStyle(bar.querySelector('li.more') ?? bar).display !==
        'none',
    }
  })
}

// Each window the review measured: the picture and its caption are read together
for (const width of WIDTHS) {
  const isFolded = width < 580
  test(`the caption under the first long-path bar names ${isFolded ? 'the folded form' : 'the icons-only form'} that the bar draws in a window ${String(width)}px wide`, async ({
    page,
  }) => {
    // protects=the caption of the first long-path bar says the form the bar has in this window, so the phone's caption does not name icons that the phone does not show; fails_when=the caption names the icons-only form over a bar folded into one button (the finding), or the folded form over a bar that shows icons; no_claim=the caption of the second bar, which is folded in every window
    // Arrange
    await openSpecimen(page, width)
    const iconsOnly = page.getByText(CAPTION_ICONS_ONLY)
    const folded = page.getByText(CAPTION_FOLDED)

    // Act
    const form = await longBarForm(page)

    // Assert
    if (isFolded) {
      // A folded bar draws no middle folder and the button that holds them
      await expect(folded).toBeVisible()
      await expect(iconsOnly).toBeHidden()
      expect(form).toEqual({
        middleFolders: 0,
        namedFolders: 0,
        hasFoldButton: true,
      })
    } else {
      // An icons-only bar draws the four middle folders, none with a name, and no button
      await expect(iconsOnly).toBeVisible()
      await expect(folded).toBeHidden()
      expect(form).toEqual({
        middleFolders: 4,
        namedFolders: 0,
        hasFoldButton: false,
      })
    }
  })
}

test('the caption of the first long-path bar changes at the width where the bar folds, and not before or after', async ({
  page,
}) => {
  // protects=the caption and the bar change form at one width: the card is 498px wide (a window of 580px) when the bar's own query, which reads what lies inside the bar's padding and border, reaches 30 rem; fails_when=the caption's threshold drifts from the bar's, so that for some widths the words and the picture disagree; no_claim=widths under 320px
  // Arrange
  const widths = [320, 480, 579, 580, 581, 640, 1024]
  const captions: Record<string, string> = {}

  // Act
  // Each width on both sides of the one where the bar folds
  for (const width of widths) {
    await openSpecimen(page, width)
    const form = await longBarForm(page)
    const visible = (await page.getByText(CAPTION_FOLDED).isVisible())
      ? CAPTION_FOLDED
      : CAPTION_ICONS_ONLY
    captions[String(width)] =
      `${visible} | ${form.hasFoldButton ? 'folded' : 'icons only'}`
  }

  // Assert
  expect(captions).toEqual({
    '320': `${CAPTION_FOLDED} | folded`,
    '480': `${CAPTION_FOLDED} | folded`,
    '579': `${CAPTION_FOLDED} | folded`,
    '580': `${CAPTION_FOLDED} | folded`,
    '581': `${CAPTION_ICONS_ONLY} | icons only`,
    '640': `${CAPTION_ICONS_ONLY} | icons only`,
    '1024': `${CAPTION_ICONS_ONLY} | icons only`,
  })
})

test('the caption under the second long-path bar is true in every window: the bar is folded and holds the focus', async ({
  page,
}) => {
  // protects=the second bar, up to 17 rem wide, is folded into one button in every window and its caption says so; fails_when=the caption names a width the bar does not have, or the bar shows a middle folder; no_claim=the first bar
  // Arrange
  const found: Record<
    string,
    { readonly caption: boolean; readonly middleFolders: number }
  > = {}

  // Act
  // Each window of the review
  for (const width of WIDTHS) {
    await openSpecimen(page, width)
    found[String(width)] = {
      caption: await page
        .getByText(
          'Window up to 17 rem wide: folded into one button, here with the focus on it.',
        )
        .isVisible(),
      middleFolders: await page
        .locator('.pbar.w17 li.mid')
        .evaluateAll(
          (items) =>
            items.filter((item) => getComputedStyle(item).display !== 'none')
              .length,
        ),
    }
  }

  // Assert
  expect(found).toEqual({
    '342': { caption: true, middleFolders: 0 },
    '390': { caption: true, middleFolders: 0 },
    '768': { caption: true, middleFolders: 0 },
    '1280': { caption: true, middleFolders: 0 },
  })
})
