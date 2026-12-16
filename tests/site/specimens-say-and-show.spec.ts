import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { turnThePageClock } from './page-clock.ts'

/**
 * The specimens of issues #815 and #816 (the visual reviews of 2026-12-11): each sentence a specimen says is true of what
 * it shows, and no part of it lies over another. Each test reads the one page it is about.
 */

/**
 * Opens a specimen on its own page in a window of the width given and waits until its document is ready.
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
 * Presses the chip that draws a hidden radio, as a reader does: on the label round it.
 *
 * @param page - The page.
 * @param radioId - The id of the radio the chip draws.
 */
async function pressChip(page: Page, radioId: string): Promise<void> {
  await page.locator(`label:has(> #${radioId})`).click()
}

/**
 * Reads the rows of a picture of an element that a pink dashed line crosses, from the element's top: the rows a drawn
 * line takes, whatever draws it (a border, a pseudo-element). The picture holds the screen's own pixels (`scale:
 * 'device'`): a picture at CSS scale is resampled, and Linux WebKit at a pixel ratio of 2 drew a line that stands between
 * two CSS rows (at 409.5625px on the aspect-ratio box at 1280px) into both rows at a quarter of its colour, its red 25
 * over its green, which the rule below does not count (#870). A pixel is the line's when its red stands 30 or more over
 * its green and its blue, which stand within 30 of each other: WebKit blends a line that falls between two rows of
 * pixels into both, at about half its colour. A row is the line's when a quarter of it or more is, as the dashes across
 * the element are: the runner's Chromium drew a few pixels of that colour at the edges of the letters below the line.
 *
 * @param page - The page.
 * @param selector - The element to take the picture of.
 * @returns The page's y of each row that holds the line, in CSS px, top first: the screen's rows of one CSS row count
 *   once.
 * @throws When the page cannot decode its own screenshot.
 */
async function rowsOfAPinkLineIn(
  page: Page,
  selector: string,
): Promise<number[]> {
  const element = page.locator(selector)
  const box = await element.boundingBox()
  // An element that draws no box holds no line
  if (box === null) {
    return []
  }
  const picture = await page.screenshot({ clip: box, scale: 'device' })
  const { rows, pixelRatio } = await page.evaluate(async (encoded) => {
    const response = await fetch(`data:image/png;base64,${encoded}`)
    const bitmap = await createImageBitmap(await response.blob())
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext(
      '2d',
    )
    // A page that cannot draw on a canvas cannot read its own screenshot
    if (context === null) {
      throw new Error('The page has no 2d canvas to decode its screenshot.')
    }
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    /** Whether the pixel that starts at a place of the picture's data is pink: red over a green and a blue alike. */
    const isLinePixel = (at: number): boolean => {
      const red = Number(data[at])
      const green = Number(data[at + 1])
      const blue = Number(data[at + 2])
      return (
        red - green >= 30 && red - blue >= 30 && Math.abs(green - blue) < 30
      )
    }
    /** Whether a quarter or more of a row of the picture is the line's colour, as a dashed line across it is. */
    const holdsLine = (row: number): boolean =>
      Array.from({ length: bitmap.width }, (_, column) => column).filter(
        (column) => isLinePixel((row * bitmap.width + column) * 4),
      ).length >=
      bitmap.width / 4
    return {
      rows: Array.from({ length: bitmap.height }, (_, row) => row).filter(
        holdsLine,
      ),
      pixelRatio: window.devicePixelRatio,
    }
  }, picture.toString('base64'))
  // A row of the screen stands at its CSS row: two or three of them make one CSS row on a high-density screen
  return [...new Set(rows.map((row) => Math.round(box.y + row / pixelRatio)))]
}

// protects=Line clamp's chip "3" cuts its sample at every width, so that each of the four chips draws a state of its own (pr652-wd-102); fails_when=the sample is three lines or fewer at some width and "3" draws the same block as "All"; no_claim=the samples of the cells below the switch
test('the line clamp chip "3" cuts its sample after three lines at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'line-clamp--lines', 342)
  await pressChip(page, 'clamp-3')
  const reads: string[] = []

  // Act
  // Each width a reader meets the specimen at, from the stage's phone window to a laptop's
  for (const width of [342, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    reads.push(
      await page.locator('.is-clamp-3 .desc').evaluate((sample, at) => {
        const lineHeight = parseFloat(getComputedStyle(sample).lineHeight)
        const lines = Math.round(sample.clientHeight / lineHeight)
        const isCut = sample.scrollHeight > sample.clientHeight + 1
        return `${String(at)}: ${String(lines)} lines${isCut ? ', cut' : ''}`
      }, width),
    )
  }

  // Assert
  expect(reads).toEqual([
    '342: 3 lines, cut',
    '390: 3 lines, cut',
    '768: 3 lines, cut',
    '1280: 3 lines, cut',
  ])
})

// protects=the note under the 60-30-10 drawing says what the two choices draw, and calls a grey drawing grey (pr652-mi-102, pr652-wd-103); fails_when=the note follows the Accent choice alone and calls the greyscale drawing blue and amber; no_claim=the drawing's own colours
test('the 60-30-10 note under the drawing names each of the four states the two choices draw, and calls no grey drawing blue or amber', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'sixty-thirty-ten-rule--proportions', 1280)
  const shown: string[] = []

  // Act
  // Each place of the accent with each way of looking at it
  for (const [accent, view] of [
    ['acc-rare', 'view-colour'],
    ['acc-loud', 'view-colour'],
    ['acc-rare', 'view-grey'],
    ['acc-loud', 'view-grey'],
  ] as const) {
    await pressChip(page, accent)
    await pressChip(page, view)
    shown.push(
      await page.locator('.says').evaluate((says) =>
        [...says.querySelectorAll('.note')]
          .filter((note) => getComputedStyle(note).visibility === 'visible')
          .map((note) => (note.textContent ?? '').replace(/\s+/gu, ' ').trim())
          .join(' | '),
      ),
    )
  }

  // Assert
  expect(shown.map((note) => note.slice(0, 40))).toEqual([
    'Neutral body, blue structure about a thi',
    'The same layout with the accent in the h',
    'The rare accent in greyscale: the blue a',
    'The loud accent in greyscale: the header',
  ])
  expect(shown[3]).not.toMatch(/amber|blue/u)
  expect(shown[2]).toContain('the blue and the amber are gone')
})

// protects=in the entry's stage the 60-30-10 switch and the drawing it changes are in the stage's view, so that a reader who presses a chip sees the change (pr652-wd-106); fails_when=the switch stands under the card of the three shares, with its chips at the stage's foot and the drawing below the view; no_claim=a phone's stage, which #659 holds
test('in the entry stage at 768 and 1280 px the 60-30-10 chips stand whole and the drawing they change is in view', async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const reads: string[] = []

  // Act
  // A tablet's window and a laptop's
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/atlas/color/sixty-thirty-ten-rule')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    const frame = page.frameLocator('iframe.stage-frame')
    await expect(frame.locator('.ui')).toBeAttached()
    reads.push(
      await frame.locator('.ui').evaluate((drawing, at) => {
        const view = drawing.ownerDocument.defaultView?.innerHeight ?? 0
        const chips = [
          ...drawing.ownerDocument.querySelectorAll('label.pick'),
        ].map((chip) => chip.getBoundingClientRect())
        const areChipsWhole = chips.every(
          (chip) => chip.top >= 0 && chip.bottom <= view,
        )
        const isDrawingInView = drawing.getBoundingClientRect().bottom <= view
        return `${String(at)}: ${String(chips.length)} chips ${areChipsWhole ? 'whole' : 'cut'}, drawing ${isDrawingInView ? 'in view' : 'below the view'}`
      }, width),
    )
  }

  // Assert
  expect(reads).toEqual([
    '768: 4 chips whole, drawing in view',
    '1280: 4 chips whole, drawing in view',
  ])
})

// protects=the multi-column layout's frame line names the layout the frame draws, and a phone offers no Layout choice that changes nothing (pr651-vl-106, pr651-wd-104); fails_when=the line still says three panes over two, or a phone's Layout chips stand over a frame that shows one pane under both; no_claim=the fold toggle, which the press sweep holds
test('the multi-column frame line says two panes once Two panes is chosen at 1280 and 704 px, and a 390 px phone offers no Layout choice', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'multi-column-layout--three-panes', 1280)
  await pressChip(page, 'l-two')
  const lines: string[] = []

  // Act
  // A laptop's window and the stage's 704 px, where the frame lays out more than one pane
  for (const width of [1280, 704]) {
    await page.setViewportSize({ width, height: 900 })
    lines.push(await page.locator('.now').innerText())
  }
  await page.setViewportSize({ width: 390, height: 900 })

  // Assert
  expect(lines).toEqual([
    'Frame now: two panes, list and message',
    'Frame now: two panes, list and message',
  ])
  await expect(page.locator('label:has(> #l-two)')).toBeHidden()
  // The line's hidden words are in its text too: what a reader reads is its rendered text
  expect(await page.locator('.now').innerText()).toBe(
    'Frame now: one pane at a time',
  )
})

// protects=each amount of the printed receipt stands at the right of its row in the stage's phone window, so that the column of figures holds (pr651-wd-103); fails_when=a long label wraps its amount under it at the row's left; no_claim=the receipt's other widths, where every row is one line
test('in a 342 px window every amount of the printed receipt stands at its row’s right edge', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'confirmation-page--printed-receipt-confirmation',
    342,
  )

  // Act
  const gaps = await page.locator('.cp-slip').evaluate((slip) =>
    [...slip.querySelectorAll('.cp-lines > div')].map((row) => {
      const amount = row.querySelector('dd')?.getBoundingClientRect()
      // A rounding of a hair less than none is no gap: Firefox gave -0
      return (
        Math.round(row.getBoundingClientRect().right - (amount?.right ?? 0)) + 0
      )
    }),
  )

  // Assert
  expect(gaps).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
})

// One width for the stage's phone window and one for a laptop
for (const width of [342, 1280]) {
  // protects=the aspect-ratio box's dashed line marks where the captions started and crosses none of their letters (pr652-dr-103, pr652-vl-104); fails_when=the line stands at a fixed height that cuts the tops of both captions where the pages are narrower than 130px; no_claim=the No ratio state, whose line crosses the picture that pushed the caption down
  test(`at ${String(width)} px the aspect-ratio box's dashed line stands above both captions, clear of their letters`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'aspect-ratio-box--states', width)
    await page.locator('.ratio-twin').scrollIntoViewIfNeeded()

    // Act
    const line = await rowsOfAPinkLineIn(page, '.ratio-twin')
    const letterTops = await page
      .locator('.ratio-twin .cap')
      .evaluateAll((captions) =>
        captions.map((caption) => {
          const words = caption.ownerDocument.createRange()
          words.selectNodeContents(caption)
          return Math.round(words.getBoundingClientRect().top)
        }),
      )

    // Assert
    expect(line.length).toBeGreaterThan(0)
    expect(new Set(letterTops).size).toBe(1)
    expect(Math.max(...line)).toBeLessThan(letterTops[0] ?? 0)
    expect(Math.min(...line)).toBeGreaterThanOrEqual((letterTops[0] ?? 0) - 8)
  })
}

// A phone's window and a laptop's
for (const width of [390, 1280]) {
  // protects=the navigation bar's live More panel never lies over the cell's picture of the open panel, so that a reader never reads one list of five (pr742-mi-101, pr742-vl-101); fails_when=the live panel opens over the picture that holds the same three links; no_claim=where the panel opens, which static-popovers.spec.ts holds
  test(`at ${String(width)} px the navigation bar's live More panel and the picture of the open panel never lie over each other`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'navigation-bar--states', width)
    const more = page.locator('button.more')
    await more.scrollIntoViewIfNeeded()

    // Act
    await more.click()
    await expect(page.locator('#nb-more')).toBeVisible()
    const overlap = await page.locator('#nb-more').evaluate((panel) => {
      const live = panel.getBoundingClientRect()
      const drawn = [
        ...panel.ownerDocument.querySelectorAll('.pic, .pic *'),
      ].filter((part) => getComputedStyle(part).visibility === 'visible')
      return drawn.reduce((largest, part) => {
        const box = part.getBoundingClientRect()
        const area =
          Math.max(
            0,
            Math.min(box.right, live.right) - Math.max(box.left, live.left),
          ) *
          Math.max(
            0,
            Math.min(box.bottom, live.bottom) - Math.max(box.top, live.top),
          )
        return Math.max(largest, area)
      }, 0)
    })

    // Assert
    expect(overlap).toBe(0)
  })
}

// protects=the multi-select's open list on a phone hangs from its field's two edges, inside the card (pr742-vl-105); fails_when=the list keeps 22rem under a narrower field and runs past the card to the window's edge; no_claim=where the list opens, which static-popovers.spec.ts holds
test('at 390 px the multi-select open list is as wide as its field and stays inside the card', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'multi-select--states', 390)
  const field = page.locator('.ms > .trg')
  await field.scrollIntoViewIfNeeded()

  // Act
  await field.click()
  await expect(page.locator('#ms-list')).toBeVisible()
  const edges = await field.evaluate((trigger) => {
    const list = trigger.ownerDocument
      .querySelector('#ms-list')
      ?.getBoundingClientRect()
    const fieldBox = trigger.getBoundingClientRect()
    return {
      left: Math.round((list?.left ?? 0) - fieldBox.left),
      right: Math.round((list?.right ?? 0) - fieldBox.right),
    }
  })

  // Assert
  expect(edges).toEqual({ left: 0, right: 0 })
})

// protects=the live popover and the pictures beside it agree: no bubble draws an arrow, the live one cannot flip one (pr742-dr-110); fails_when=the Open and Placed above pictures draw an arrow that the live popover lacks; no_claim=the trigger's own arrow, which turns while the popover is open
test('no bubble of the popover specimen draws an arrow, the live one as the pictures of it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'popover--states', 1280)
  const trigger = page.locator('.pop > [popovertarget="pop-closed"]')
  await trigger.scrollIntoViewIfNeeded()

  // Act
  await trigger.click()
  await expect(page.locator('#pop-closed')).toBeVisible()
  const arrows = await page
    .locator('.bub')
    .evaluateAll((bubbles) =>
      bubbles.map((bubble) => getComputedStyle(bubble, '::before').content),
    )

  // Assert
  expect(arrows).toEqual(['none', 'none', 'none', 'none'])
})

// protects=a drawn anchor and a drawn current tab or section look like parts of a picture, never like a control that a press would work (pr652-vl-102, pr652-wd-101); fails_when=a drawn Save keeps a button's fill, or a drawn tab or section a chip of its own; no_claim=the legend's chips above the drawings, which name colours
test('the anchor positioning drawings draw each Save anchor as a dashed outline with no fill', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'anchor-positioning--states', 1280)

  // Act
  const looks = await page.locator('.anchor').evaluateAll((anchors) => [
    ...new Set(
      anchors.map((anchor) => {
        const style = getComputedStyle(anchor)
        return `${style.borderTopStyle} edge, ${style.backgroundColor} ground`
      }),
    ),
  ])

  // Assert
  expect(looks).toEqual(['dashed edge, rgba(0, 0, 0, 0) ground'])
})

// protects=the app silhouette's drawn tabs and sections mark the chosen one with a bar under its words, never a chip that looks like a live control (pr652-wd-101); fails_when=the chosen tab or section takes a ground of its own; no_claim=the App shell's drawings, which are another entry's
test('the app silhouette drawings mark the chosen tab and section with a bar under the words and no ground of their own', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'app-silhouette--four-outlines', 1280)

  // Act
  const grounds = await page
    .locator('.bar-tabs span.on, .bar-nav span.on')
    .evaluateAll((marks) => [
      ...new Set(marks.map((mark) => getComputedStyle(mark).backgroundColor)),
    ])

  // Assert
  expect(grounds).toEqual(['rgba(0, 0, 0, 0)'])
})

// A phone's window and a laptop's
for (const width of [390, 1280]) {
  // protects=the multi-select's live list never lies over the Open cell's picture of the same list (#855); fails_when=the live list hangs over the picture, and a phone reads its four rows and then the picture's same four; no_claim=the list's width, which the test above holds
  test(`at ${String(width)} px the multi-select's live list and the Open cell's picture of it never lie over each other`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'multi-select--states', width)
    const field = page.locator('.ms > .trg')
    await field.scrollIntoViewIfNeeded()

    // Act
    await field.click()
    await expect(page.locator('#ms-list')).toBeVisible()
    const overlap = await page.locator('#ms-list').evaluate((list) => {
      const live = list.getBoundingClientRect()
      const drawn = [
        ...list.ownerDocument.querySelectorAll('.ms-pic, .ms-pic *'),
      ].filter((part) => getComputedStyle(part).visibility === 'visible')
      return drawn.reduce((largest, part) => {
        const box = part.getBoundingClientRect()
        const area =
          Math.max(
            0,
            Math.min(box.right, live.right) - Math.max(box.left, live.left),
          ) *
          Math.max(
            0,
            Math.min(box.bottom, live.bottom) - Math.max(box.top, live.top),
          )
        return Math.max(largest, area)
      }, 0)
    })

    // Assert
    expect(overlap).toBe(0)
  })
}

// protects=Rule's two ways in are drawn as a wireframe's regions, never as buttons that a press does nothing to (#856, pr652-dr-104); fails_when=the boxes keep a solid outline outside any picture; no_claim=the rule's own line and word
test('the rule specimen draws its two ways in with a dashed edge and no fill', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'rule--lines', 1280)

  // Act
  const looks = await page.locator('.alt').evaluateAll((boxes) => [
    ...new Set(
      boxes.map((box) => {
        const style = getComputedStyle(box)
        return `${style.borderTopStyle} edge, ${style.backgroundColor} ground`
      }),
    ),
  ])

  // Assert
  expect(looks).toEqual(['dashed edge, rgba(0, 0, 0, 0) ground'])
})

// protects=the app shell's drawn current row and tab are marked with a bar beside or under bold words, never a chip that looks like a live control (#856, pr652-wd-101); fails_when=the current row or tab takes a white ground; no_claim=the drawing's kept and swapped regions
test('the app shell drawings mark the current row and tab with a bar and no ground of their own', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'app-shell--frame-and-content', 1280)

  // Act
  const grounds = await page
    .locator('.nv li.on, .bn span.on')
    .evaluateAll((marks) => [
      ...new Set(marks.map((mark) => getComputedStyle(mark).backgroundColor)),
    ])

  // Assert
  expect(grounds).toEqual(['rgba(0, 0, 0, 0)'])
})

// A phone's window and a laptop's
for (const width of [390, 1280]) {
  // protects=the Open cell's picture of the multi-select draws its list as the live one stands, as wide as its field (#855, #816); fails_when=the live list takes its field's width and the picture keeps 22rem, so the two differ from about 400px up; no_claim=where the live list opens
  test(`at ${String(width)} px the multi-select's picture of the open list is as wide as the live list`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'multi-select--states', width)
    const field = page.locator('.ms > .trg')
    await field.scrollIntoViewIfNeeded()
    const pictured = await page
      .locator('.ms-pic .lst')
      .evaluate((list) => Math.round(list.getBoundingClientRect().width))

    // Act
    await field.click()
    await expect(page.locator('#ms-list')).toBeVisible()
    const live = await page
      .locator('#ms-list')
      .evaluate((list) => Math.round(list.getBoundingClientRect().width))

    // Assert
    expect(live).toBe(pictured)
  })
}

// protects=the navigation bar's live More panel opens inside the Dropdown cell it belongs to, so that it never lies over the next card (#877, pr859-dr-101); fails_when=the panel hangs from More's left edge and runs past the cell's right border (by 17px at 768, 9px at 1280); no_claim=whether the panel stands at More, which static-popovers.spec.ts holds
test("the navigation bar's live More panel lies inside its Dropdown cell at 342, 390, 768 and 1280 px", async ({
  page,
}) => {
  // Arrange
  const readings: string[] = []

  // Act
  // The stage's phone window, a phone's, a tablet's and a laptop's
  for (const width of [342, 390, 768, 1280]) {
    await openSpecimen(page, 'navigation-bar--states', width)
    const more = page.locator('button.more')
    // More stands in the window's middle, as a reader reads the cell: the panel has room under it in every engine
    // (WebKit's own scroll into view left More at the window's foot, where the panel rightly flips above it)
    await more.evaluate((button) => {
      button.scrollIntoView({ block: 'center' })
    })
    await more.click()
    await expect(page.locator('#nb-more')).toBeVisible()
    const isInside = await page.locator('#nb-more').evaluate((panel) => {
      const live = panel.getBoundingClientRect()
      const cell = panel.closest('.cell')?.getBoundingClientRect()
      // A panel outside any cell lies inside none
      if (cell === undefined) {
        return false
      }
      return (
        live.left >= cell.left - 0.5 &&
        live.right <= cell.right + 0.5 &&
        live.top >= cell.top - 0.5 &&
        live.bottom <= cell.bottom + 0.5
      )
    })
    readings.push(`${String(width)}: ${isInside ? 'inside' : 'past'}`)
  }

  // Assert
  expect(readings).toEqual([
    '342: inside',
    '390: inside',
    '768: inside',
    '1280: inside',
  ])
})

// protects=the stepper's Pressed cell says what its live stepper does with a press held down, one step, and says the repeat as what an app's stepper does (#879, pr800-wd-102); fails_when=the cell says that holding repeats the step while a hold of the live plus steps once; no_claim=the sinking look of a press, which specimen-feedback.spec.ts holds
test("the stepper's Pressed cell says a press steps once, and a plus held down for 1.5 s of the page's clock steps the live stepper once", async ({
  page,
}) => {
  // Arrange
  await page.clock.install()
  await openSpecimen(page, 'stepper--states', 1280)
  const plus = page.locator('.qs label.b.p.p2')
  await plus.scrollIntoViewIfNeeded()
  const box = await plus.boundingBox()
  // A plus that draws no box cannot be held
  if (box === null) {
    throw new Error('The live plus draws no box.')
  }

  // Act
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await turnThePageClock(page, 1500)
  await page.mouse.up()
  const checked = await page.locator('.qs input:checked').getAttribute('id')
  const note = await page
    .locator('.cell')
    .filter({ has: page.getByRole('heading', { name: 'Pressed' }) })
    .locator('.note')
    .first()
    .innerText()

  // Assert
  expect(checked).toBe('q3')
  expect(note).toBe(
    'The button sinks while the press is down. Here each press steps once, however long it is held; in many apps a hold repeats the step.',
  )
})
