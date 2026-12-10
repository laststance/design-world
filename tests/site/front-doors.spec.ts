import { expect, test } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * The home page and the Atlas index, the front doors of the site: each opens with a headline, a picture made of the
 * site's own stills and one white main action, and shows every area with a sentence (`DESIGN.md`, "The front doors").
 */

/** The windows the front doors are looked at in, as `DESIGN.md` names them. */
const WIDTHS_PX = [390, 768, 1280]

/** The height of the window; any height shows the same layout. */
const WINDOW_HEIGHT_PX = 900

// Each width is a set of tests of its own
for (const width of WIDTHS_PX) {
  // protects=a reader of the home page at any width meets one headline, a lead, the facts, the search field, one white
  // main action beside a dark pill, then the stage and the Atlas, in that order and 32, 24 and 48px apart, and no
  // picture; fails_when=the opening loses its headline, its field or its main action, a second control is white, the
  // order or a gap changes, or an image comes back; no_claim=the words and the look are judged by a reader
  test(`the home page opens with a headline, a lead, its facts, the search field, one white main action and the stage, in that order, with no picture (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    // The gaps are those of a page at rest: while the blocks of an arriving page rise (28px, each from its own moment) a
    // box is measured part of the way, which a slow machine did (the stage 52px and 57px under the pills, not 48)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const opening = page.locator('[data-page-opening]')
    const whitePills = await page
      .locator('[data-home-page] .pill')
      .evaluateAll((pills) =>
        pills
          .filter(
            (pill) =>
              getComputedStyle(pill).backgroundColor === 'rgb(255, 255, 255)',
          )
          .map((pill) => pill.textContent.trim()),
      )
    const boxes = await page.evaluate(() => {
      const edgesOf = (selector: string): [number, number] => {
        const box = document.querySelector(selector)?.getBoundingClientRect()
        return [Math.round(box?.top ?? -1), Math.round(box?.bottom ?? -1)]
      }
      return {
        title: edgesOf('[data-home-page] .page-title'),
        lead: edgesOf('[data-home-page] .page-lead'),
        facts: edgesOf('[data-home-page] .page-facts'),
        field: edgesOf('[data-home-page] [data-open-search]'),
        pills: edgesOf('[data-home-page] .page-actions'),
        stage: edgesOf('[data-home-page] [data-home-parts]'),
        atlas: edgesOf('[data-home-page] #library-heading'),
      }
    })

    // Assert
    await expect(opening.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(
      opening.getByText('Interface patterns for developers'),
    ).toBeVisible()
    await expect(opening.getByRole('listitem').first()).toContainText(
      'entries in',
    )
    await expect(
      opening.getByRole('button', { name: 'Search or describe a UI' }),
    ).toBeVisible()
    await expect(
      opening.getByRole('link', { name: 'Browse the Atlas' }),
    ).toHaveAttribute('href', '/atlas')
    await expect(
      opening.getByRole('link', { name: 'See every variant' }),
    ).toHaveAttribute('href', '/variants')
    expect(whitePills).toEqual(['Browse the Atlas'])
    await expect(page.locator('[data-home-page] img')).toHaveCount(0)
    await expect(page.locator('[data-home-parts] .home-part')).toHaveCount(6)
    // The order, top to bottom, and the gaps the design names: the field 32px under the facts, the pills 24px under the
    // field, the stage 48px under the pills
    expect(boxes.title[1]).toBeLessThanOrEqual(boxes.lead[0])
    expect(boxes.lead[1]).toBeLessThanOrEqual(boxes.facts[0])
    expect(boxes.field[0] - boxes.facts[1]).toBe(32)
    expect(boxes.pills[0] - boxes.field[1]).toBe(24)
    expect(boxes.stage[0] - boxes.pills[1]).toBe(48)
    expect(boxes.atlas[0]).toBeGreaterThan(boxes.stage[1])
  })

  // protects=the lead of the home page ends on no line shorter than a quarter of its box, which `text-wrap: balance`
  // gives it; fails_when=the lead's last line is a word or two; no_claim=the words of the lead are judged by a reader
  test(`the lead of the home page has no last line shorter than a quarter of its box (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const lines = await page
      .locator('[data-home-page] .page-lead')
      .evaluate((lead) => {
        const range = document.createRange()
        range.selectNodeContents(lead)
        const rects = [...range.getClientRects()]
        const lastLine = rects.reduce((last, rect) =>
          rect.top > last.top ? rect : last,
        )
        return {
          lineCount: new Set(rects.map((rect) => Math.round(rect.top))).size,
          lastLineWidthPx: lastLine.width,
          boxWidthPx: lead.getBoundingClientRect().width,
        }
      })

    // Assert
    expect(lines.lineCount).toBeGreaterThan(1)
    expect(lines.lastLineWidthPx).toBeGreaterThanOrEqual(lines.boxWidthPx / 4)
  })

  // protects=the search field of the home page opens the search dialog with the cursor in its field, by a press of the
  // mouse and by Enter on the focused field; fails_when=the field does nothing, opens the dialog twice or leaves the
  // cursor elsewhere; no_claim=a tap is held by home-parts.spec.ts, which has a touch screen
  test(`the search field of the home page opens the search dialog by the mouse and by Enter (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/')
    const field = page
      .locator('[data-page-opening]')
      .getByRole('button', { name: 'Search or describe a UI' })
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await field.click()
    const openedByMouse = await dialog.isVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await field.focus()
    await page.keyboard.press('Enter')

    // Assert
    expect(openedByMouse).toBe(true)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('combobox')).toBeFocused()
  })

  // protects=every sentence of the home page stands in its opening, in its stage or under the heading of a section: none
  // stands loose between two blocks; fails_when=a paragraph appears outside them, as the directions did above the
  // heading of the list of areas; no_claim=the words of the sentences are judged by a reader
  test(`every paragraph of the home page is in the opening, in the stage or in a section that has a heading (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const looseParagraphs = await page
      .locator('[data-home-page] p')
      .evaluateAll((paragraphs) =>
        paragraphs
          .filter((paragraph) => {
            const isInOpeningOrStage =
              paragraph.closest('[data-page-opening], [data-home-parts]') !==
              null
            const section = paragraph.closest('section')
            const isUnderAHeading =
              section !== null && section.querySelector('h2') !== null
            return !isInOpeningOrStage && !isUnderAHeading
          })
          .map((paragraph) => paragraph.textContent.trim()),
      )
    const headings = await page.locator('[data-home-page] h2').allInnerTexts()

    // Assert
    expect(looseParagraphs).toEqual([])
    expect(headings).toEqual(['Atlas', 'Decisions'])
  })

  // protects=the home page's list of areas is headed "Atlas" and led into by one paragraph that holds the step a row
  // leads to and the directions about an entry page; fails_when=the heading is another name, or the two sentences are
  // two blocks again; no_claim=the rows are held by the area-sentence test below
  test(`the Atlas section of the home page is led into by one paragraph (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const section = page.locator('[data-index-library]')
    const leads = await section.locator('.list-lead').allInnerTexts()

    // Assert
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Atlas')
    expect(leads).toEqual([
      'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.',
    ])
  })

  // protects=a reader of the home page or the Atlas finds the decision from the first two pages of the site; fails_when=
  // either page stops linking the decision, or links it through the sidebar only; no_claim=the number of decisions
  test(`the home page and the Atlas index link the decision, in their own content and not in the page tree (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    const addressOfTheDecision = '/decisions/drawer-over-or-beside'

    // Act
    const linksInContent: Record<string, number> = {}
    // Each front door is asked for the decision in its own content
    for (const address of ['/', '/atlas']) {
      await page.goto(address)
      linksInContent[address] = await page
        // The pager at the foot of the page leads to the decision too: it is the page tree's order, not the page's content
        .locator(
          `#blume-content :not(nav[aria-label="Pagination"]) > a[href="${addressOfTheDecision}"]`,
        )
        .count()
    }

    // Assert
    expect(linksInContent).toEqual({ '/': 1, '/atlas': 1 })
  })

  // protects=a reader of the Atlas index meets the opening with the white main action to every entry by name, and a
  // still for each area; fails_when=the pill goes to the foot of the list again, a second control is white, or a still
  // does not load; no_claim=which still stands for an area and how it is cropped are judged by still-pictures.spec.ts
  test(`the Atlas index opens with a headline, its eyebrow, one white main action to every entry and a still that loads for each area (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/atlas')
    const opening = page.locator('[data-page-opening]')
    // The tiles below the first screen load as the page scrolls to them: the first three load at once
    const images = page.locator('.atlas-tile img[loading="eager"]')
    const imagesThatLoaded = await images.evaluateAll((pictures) =>
      pictures.map(
        (picture) =>
          picture instanceof HTMLImageElement &&
          picture.complete &&
          picture.naturalWidth > 0,
      ),
    )
    const whitePills = await page
      .locator('[data-atlas-page] .pill')
      .evaluateAll((pills) =>
        pills
          .filter(
            (pill) =>
              getComputedStyle(pill).backgroundColor === 'rgb(255, 255, 255)',
          )
          .map((pill) => pill.textContent.trim()),
      )

    // Assert
    await expect(opening.getByText('Atlas', { exact: true })).toBeVisible()
    await expect(opening.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(
      opening.getByRole('link', { name: 'Browse all entries' }),
    ).toHaveAttribute('href', '/atlas/a-z')
    expect(whitePills).toEqual(['Browse all entries'])
    await expect(
      page.getByRole('link', { name: 'Browse all entries' }),
    ).toHaveCount(1)
    expect(imagesThatLoaded).toEqual([true, true, true])
    await expect(page.locator('.atlas-tile img')).toHaveCount(
      await page.locator('.atlas-tile').count(),
    )
  })

  // protects=no part of either front door reaches past the window's right edge; fails_when=a tile, a still or a row is
  // wider than the column; no_claim=only the page's own width is measured, not a box inside it
  test(`neither front door scrolls sideways (${width}px)`, async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    const overflowPxByAddress: Record<string, number> = {}

    // Act
    // Each front door is measured once the page has been opened
    for (const address of ['/', '/atlas']) {
      await page.goto(address)
      overflowPxByAddress[address] = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
    }

    // Assert
    expect(overflowPxByAddress).toEqual({ '/': 0, '/atlas': 0 })
  })
}

// protects=the headline of the home page and the Atlas index is the display step from 64rem and the documentation title
// step below, so that a front door reads as the first page; fails_when=either headline is set at another size;
// no_claim=the line height and the tracking are held by design-document.test.ts
test('the headline of a front door is 64px from 1024px and 40px below it', async ({
  page,
}) => {
  // Arrange
  const sizesPx: Record<string, string> = {}

  // Act
  // Each front door is looked at in a wide and in a narrow window
  for (const [width, address] of [
    [1280, '/'],
    [1280, '/atlas'],
    [768, '/'],
    [768, '/atlas'],
  ] as const) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto(address)
    sizesPx[`${address} at ${width}`] = await page
      .getByRole('heading', { level: 1 })
      .evaluate((heading) => getComputedStyle(heading).fontSize)
  }

  // Assert
  expect(sizesPx).toEqual({
    '/ at 1280': '64px',
    '/atlas at 1280': '64px',
    '/ at 768': '40px',
    '/atlas at 768': '40px',
  })
})

// protects=every live area shows its own sentence on the home page and on the Atlas index and the page of the area says
// the same sentence as its lead; fails_when=a row or a tile is a name and a count alone, or the area page says another
// sentence; no_claim=the sentences are judged by a reader
test('the home page, the Atlas index and the area page say the same sentence about the Components area', async ({
  page,
}) => {
  // Arrange
  const sentence =
    'The parts an interface is built from, such as buttons, menus, dialogs and tables.'
  const countsOfSentence: Record<string, number> = {}

  // Act
  // Each page that shows the area is asked for the sentence
  for (const address of ['/', '/atlas', '/atlas/components']) {
    await page.goto(address)
    countsOfSentence[address] = await page
      .getByText(sentence, { exact: true })
      .count()
  }

  // Assert
  expect(countsOfSentence).toEqual({
    '/': 1,
    '/atlas': 1,
    '/atlas/components': 1,
  })
})

// protects=both front doors pass axe at three widths; fails_when=a tile, a pill or the headline breaks an axe rule;
// no_claim=axe judges what it can: a reader judges the rest
test('the home page and the Atlas index have no accessibility violations that axe finds, at 390, 768 and 1280px', async ({
  page,
}) => {
  // Arrange
  const violationsByPage: Record<string, string[]> = {}

  // Act
  // Each front door is opened at each width and read by axe once its blocks have arrived
  for (const width of WIDTHS_PX) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    // Each front door is read by axe at this width
    for (const address of ['/', '/atlas']) {
      await page.goto(address)
      await page.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.effect instanceof KeyframeEffect &&
                animation.effect.target?.checkVisibility() === true &&
                // An animation that a scroll drives (a row of the page tree under its names) never ends on a clock
                !(animation.timeline && 'source' in animation.timeline),
            )
            .map(async (animation) => animation.finished),
        )
      })
      const results = await axeResultsOf(page)
      violationsByPage[`${address} at ${width}`] = results.violations.map(
        (violation) => violation.id,
      )
    }
  }

  // Assert
  expect(violationsByPage).toEqual({
    '/ at 390': [],
    '/atlas at 390': [],
    '/ at 768': [],
    '/atlas at 768': [],
    '/ at 1280': [],
    '/atlas at 1280': [],
  })
})
