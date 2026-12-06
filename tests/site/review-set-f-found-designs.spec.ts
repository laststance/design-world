import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import {
  readBarControls,
  readBentoGrid,
  readPictureCuts,
  readSamplePictures,
  readSurfacePair,
} from './found-design-reads.ts'

/**
 * Holds what the four visual reviews of the found designs of #229 measured (FB4 to FB8 of review set F): each test takes
 * the measure the review took and wants it to come out right. The cookie notices' layers have their own spec
 * (`cookie-layers.spec.ts`).
 */

/** The windows of the review: a phone's stage, a phone, a tablet and a laptop. */
const WINDOWS = [
  { width: 342, height: 576 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/**
 * Opens a specimen page at a size, with motion reduced, and waits until its island has run and its faces are in.
 *
 * @param page - The page.
 * @param variantId - The variant's id.
 * @param size - The window.
 * @param motion - Whether the reader allows motion; reduced by default, so that nothing is mid-transition.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  size: { readonly width: number; readonly height: number },
  motion: 'reduce' | 'no-preference' = 'reduce',
): Promise<void> {
  await page.emulateMedia({ reducedMotion: motion })
  await page.setViewportSize(size)
  await page.goto(`/specimens/${variantId}?state=open`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.evaluate(async () => document.fonts.ready)
}

// FB4: a bento grid is a bento grid by its own entry's checks
// Each window from a tablet up gets a test of its own
for (const size of [WINDOWS[2], WINDOWS[3]]) {
  test(`the bento tiles at ${String(size.width)} px span more than one cell and fill the grid with no hole, one gap between all`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'bento-grid--mini-ui-tiles', size)

    // Act
    const grid = await page.evaluate(readBentoGrid)

    // Assert
    expect(grid.widths).toHaveLength(6)
    expect(grid.rowGap).toBe(grid.columnGap)
    expect(grid.spanning).toBeGreaterThanOrEqual(1)
    expect(
      Math.abs(grid.coveredArea - grid.gridArea) / grid.gridArea,
    ).toBeLessThan(0.001)
  })
}

test('at 1280 px the bento grid has three columns with the diff and the log two wide and the connect tile two tall, and at 768 px two columns', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'bento-grid--mini-ui-tiles', WINDOWS[3])

  // Act
  const wide = await page.evaluate(readBentoGrid)
  await page.setViewportSize(WINDOWS[2])
  const narrow = await page.evaluate(readBentoGrid)

  // Assert
  const [diffWidth = 0, , previewWidth = 0, , , logWidth = 0] = wide.widths
  const [, connectHeight = 0, previewHeight = 0] = wide.heights
  expect(wide.columns).toBe(3)
  expect(diffWidth).toBeGreaterThan(previewWidth * 1.9)
  expect(logWidth).toBeGreaterThan(previewWidth * 1.9)
  expect(connectHeight).toBeGreaterThan(previewHeight * 1.9)
  expect(narrow.columns).toBe(2)
})

test('at 390 px the bento tiles stack in one column in the order of the markup, none cut off at the side', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'bento-grid--mini-ui-tiles', WINDOWS[1])

  // Act
  const column = await page.evaluate(readBentoGrid)

  // Assert
  expect(column.columns).toBe(1)
  expect(column.tops).toEqual([...column.tops].sort((a, b) => a - b))
  expect(new Set(column.tops).size).toBe(6)
  expect(new Set(column.lefts).size).toBe(1)
  expect(Math.max(...column.rights)).toBeLessThanOrEqual(column.windowWidth)
})

// Each window gets a test of its own
for (const size of WINDOWS) {
  test(`the pictures of the bento tiles at ${String(size.width)} px lose no character at their panel's edge and are never cut through the letters of a row by the tile's foot`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'bento-grid--mini-ui-tiles', size)

    // Act
    const cuts = await page.evaluate(readPictureCuts)

    // Assert
    expect(cuts).toEqual([])
  })
}

test('the key of the bento grid shows a picture cropped by the tile in the Rest and Hover samples, as its words say', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'bento-grid--mini-ui-tiles', WINDOWS[3])

  // Act
  const samples = await page.evaluate(readSamplePictures)

  // Assert
  expect(samples.pictureHeights).toHaveLength(2)
  expect(samples.pictureHeights.every((height) => height >= 36)).toBe(true)
  expect(samples.lines).toEqual([3, 3])
  expect(samples.standsOnTheFoot).toEqual([true, true])
})

// FB5: no control of the bar breaks its words over two lines
for (const width of [342, 390, 768, 816, 1280]) {
  test(`no control of the inset bar breaks its words over two lines at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'floating-navbar--inset-blurred-bar', {
      width,
      height: 900,
    })

    // Act
    const bar = await page.evaluate(readBarControls)

    // Assert
    expect(bar.drawn).toBeGreaterThanOrEqual(2)
    expect(bar.broken).toEqual([])
    expect(bar.overflow).toBeLessThanOrEqual(0)
  })
}

/**
 * The durations, in milliseconds, that the specimen's own style declares for the fold of an older release: the grid track
 * of its body (`::details-content`) and the arrow's turn, read from the rules that stand under no-preference.
 *
 * It exists because the fold's transition is on no list of the page's animations in any of the three engines (probed in
 * Chromium, Firefox and WebKit: `document.getAnimations()` holds the arrow's `rotate` and not the track), so it cannot be
 * held and read on its timeline, and the declaration is the one place that says its length.
 *
 * @param page - The page that has the release notes open.
 * @returns The track's and the arrow's declared durations; `NaN` for one that no rule declares.
 */
async function declaredFoldDurationsOf(
  page: Page,
): Promise<{ track: number; arrow: number }> {
  return page.evaluate(() => {
    const declared: { selector: string; transition: string }[] = []
    /** Gathers the style rules of a list of rules, those inside a media rule too. */
    const gather = (rules: CSSRuleList): void => {
      // Each rule of the list
      for (const rule of rules) {
        // A style rule says its selector and its transition; a media rule holds more rules
        if (rule instanceof CSSStyleRule) {
          declared.push({
            selector: rule.selectorText,
            transition: rule.style.getPropertyValue('transition'),
          })
        } else if (rule instanceof CSSGroupingRule) {
          gather(rule.cssRules)
        }
      }
    }
    // Each style sheet of the page
    for (const sheet of document.styleSheets) {
      gather(sheet.cssRules)
    }
    const lengthOf = (selector: string, property: string): number => {
      const found = declared.find(
        (rule) =>
          rule.selector.includes(selector) &&
          !rule.selector.includes('[open]') &&
          rule.transition.includes(property),
      )
      const match = new RegExp(`${property}\\s+([\\d.]+)ms`, 'u').exec(
        found?.transition ?? '',
      )
      return Number(match?.[1] ?? Number.NaN)
    }
    return {
      track: lengthOf('.rn-older::details-content', 'grid-template-rows'),
      arrow: lengthOf('.rn-fold', 'rotate'),
    }
  })
}

// FB6: an older release folds as a transition, over the time its arrow turns
test('an older release opens over 200 ms: the track and the arrow declare that one length, and slowed down its height, the rows below it and its arrow stand between their closed and open places', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(
    page,
    'timeline--release-notes-by-kind',
    { width: 1280, height: 900 },
    'no-preference',
  )
  await page.waitForTimeout(300)
  const declared = await declaredFoldDurationsOf(page)
  const release = page.locator('#rn-3-1')
  const below = page.locator('#rn-3-0')
  const arrow = release.locator('.rn-fold')
  const readFold = async (): Promise<{
    height: number
    below: number
    arrow: string
  }> => ({
    height: (await release.boundingBox())?.height ?? 0,
    below: (await below.boundingBox())?.y ?? 0,
    arrow: await arrow.evaluate((element) => getComputedStyle(element).rotate),
  })
  const closed = await readFold()
  // The fold is slowed to 3 s, the track and the arrow alike, so that a machine that stalls for a second around the press
  // still reads it part way: a fold of 200 ms is over before a loaded runner has drawn its second frame, and a count of the
  // frames it drew is a count of the stall
  await page.addStyleTag({
    content: `@media (prefers-reduced-motion: no-preference) {
      .rn-older::details-content { transition: grid-template-rows 3s linear, content-visibility 3s allow-discrete !important; }
      .rn-fold { transition: rotate 3s linear !important; }
    }`,
  })

  // Act
  await release.locator('summary').click()
  await page.waitForTimeout(700)
  const partway = await readFold()
  await page.waitForTimeout(3_000)
  const open = await readFold()

  // Assert
  // The specimen declares one length for the track and the arrow, and it is 200 ms
  expect(declared).toEqual({ track: 200, arrow: 200 })
  expect(closed.height).toBeLessThan(80)
  expect(open.height).toBeGreaterThan(150)
  expect(open.arrow).toBe('90deg')
  // Part way through, the height, the row below it and the arrow are between their closed and their open places: the fold
  // is a run of places, not a jump from one to the other
  expect(partway.height).toBeGreaterThan(closed.height + 4)
  expect(partway.height).toBeLessThan(open.height - 4)
  expect(partway.below).toBeGreaterThan(closed.below + 4)
  expect(partway.below).toBeLessThan(open.below - 4)
  expect(Number.parseFloat(partway.arrow)).toBeGreaterThan(5)
  expect(Number.parseFloat(partway.arrow)).toBeLessThan(85)
})

test('a reader who asked for less motion has an older release open in one step', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'timeline--release-notes-by-kind', {
    width: 1280,
    height: 900,
  })
  const closed = await page
    .locator('#rn-3-1')
    .evaluate((release) => release.getBoundingClientRect().height)

  // Act
  await page.locator('#rn-3-1 summary').click()
  const heights = await page.evaluate(async () => {
    const release = document.querySelector('#rn-3-1')
    const samples: number[] = []
    await new Promise<void>((resolve) => {
      let frames = 0
      const read = (): void => {
        samples.push(release?.getBoundingClientRect().height ?? 0)
        frames += 1
        // Six frames are read
        if (frames < 6) {
          requestAnimationFrame(read)
        } else {
          resolve()
        }
      }
      requestAnimationFrame(read)
    })
    return samples
  })

  // Assert
  expect(closed).toBeLessThan(80)
  expect(new Set(heights.map((height) => Math.round(height))).size).toBe(1)
  expect(heights[0]).toBeGreaterThan(150)
})

// FB7: no chip of a group of choices is alone on a row
for (const size of WINDOWS) {
  test(`at ${String(size.width)} px each group of choices of the translucent rail keeps its two chips on one row`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'visual-effect-material--translucent-rail', size)

    // Act
    const rows = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.vm-set')).map((group) => ({
        chips: group.querySelectorAll('.vm-opt').length,
        rows: new Set(
          Array.from(group.querySelectorAll('.vm-opt')).map((chip) =>
            Math.round(chip.getBoundingClientRect().top),
          ),
        ).size,
      })),
    )

    // Assert
    expect(rows).toEqual([
      { chips: 2, rows: 1 },
      { chips: 2, rows: 1 },
    ])
  })
}

// FB8: nested surfaces round concentrically
/** A holder and what it holds, in one specimen: the selectors of the two surfaces. */
interface SurfacePair {
  readonly variantId: string
  readonly holder: string
  readonly held: string
  readonly name: string
}

/** The pairs the review named. */
const SURFACE_PAIRS: readonly SurfacePair[] = [
  {
    variantId: 'floating-navbar--inset-blurred-bar',
    holder: '.overflow-hidden.rounded-\\[20px\\]',
    held: '.overflow-hidden.rounded-\\[20px\\] > .backdrop-blur-xl',
    name: 'the key sample strip and its bar',
  },
  {
    variantId: 'visual-effect-material--translucent-rail',
    holder: '.vm-strip',
    held: '.vm-strip .vm-sheet',
    name: 'the key strip and its sheet',
  },
  {
    variantId: 'hero--poster-cards',
    holder: '.wp-sample',
    held: '.wp-sample .wp-card',
    name: 'the key sample and its card',
  },
  {
    variantId: 'cookie-consent-banner--three-button-card',
    holder: '.rounded-\\[14px\\]',
    held: '.rounded-\\[14px\\] .rounded-md',
    name: 'the key ground and its button',
  },
]

// Each named pair gets a test of its own
for (const pair of SURFACE_PAIRS) {
  test(`${pair.name} of ${pair.variantId} have concentric corners: the held surface is less round than its holder, by the gap where the gap is narrower than the holder's radius`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, pair.variantId, WINDOWS[3])

    // Act
    const measure = await page.evaluate(readSurfacePair, {
      holder: pair.holder,
      held: pair.held,
    })

    // Assert
    expect(measure.heldRadius).toBeLessThan(measure.holderRadius)
    // Where the gap is narrower than the holder's radius the corners are concentric
    if (measure.gap < measure.holderRadius) {
      expect(measure.heldRadius).toBeLessThanOrEqual(
        measure.holderRadius - measure.gap + 0.5,
      )
    }
  })
}
