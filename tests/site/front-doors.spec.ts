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
  // protects=a reader of the home page at any width meets one headline, a lead, the facts, one white main action beside a
  // dark pill, and a picture of three stills that load; fails_when=the opening loses its headline or its main action, a
  // second control is white, or a still does not load; no_claim=the words and the look are judged by a reader
  test(`the home page opens with a headline, a lead, its facts, one white main action and three stills that load (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const opening = page.locator('[data-page-opening]')
    const stills = page.locator('[data-home-stills] img')
    await expect(stills).toHaveCount(3)
    const stillsThatLoaded = await stills.evaluateAll((images) =>
      images.map(
        (image) =>
          image instanceof HTMLImageElement &&
          image.complete &&
          image.naturalWidth > 0,
      ),
    )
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

    // Assert
    await expect(opening.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(
      opening.getByText('Interface patterns for developers'),
    ).toBeVisible()
    await expect(opening.getByRole('listitem').first()).toContainText(
      'entries in',
    )
    await expect(
      opening.getByRole('link', { name: 'Browse the Atlas' }),
    ).toHaveAttribute('href', '/atlas')
    await expect(
      opening.getByRole('link', { name: 'See every variant' }),
    ).toHaveAttribute('href', '/variants')
    expect(whitePills).toEqual(['Browse the Atlas'])
    expect(stillsThatLoaded).toEqual([true, true, true])
  })

  // protects=each still of the home page opens its entry on that variant; fails_when=a tile links to a path that is not
  // an entry on a variant; no_claim=the three entries chosen for the picture are not judged
  test(`each still of the home page opens its entry on that variant (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/')

    // Act
    const addresses = await page
      .locator('[data-home-stills] a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')))

    // Assert
    expect(addresses).toEqual([
      '/atlas/components/image-cropper?variant=image-cropper--crop-box',
      '/atlas/styles/liquid-glass?variant=liquid-glass--states',
      '/atlas/components/comparison-slider?variant=comparison-slider--states',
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
        .locator(`#blume-content a[href="${addressOfTheDecision}"]`)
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
                animation.effect.target?.checkVisibility() === true,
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
