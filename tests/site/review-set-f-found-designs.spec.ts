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

/** What a read of the opening fold holds: a sample for each frame, and the longest time between two frames. */
interface FoldReading {
  readonly samples: {
    readonly milliseconds: number
    readonly height: number
    readonly below: number
    readonly arrow: string
  }[]
  readonly widestGapMs: number
}

/** The longest time between two frames that a reading of the fold may hold: a stall of the machine is no reading of the page. */
const MOST_STALL_MS = 50

/** How many times the fold is read before a machine that keeps stalling is said to be too loaded to read it. */
const FOLD_READINGS = 5

/**
 * Opens the older release and reads its height, the row below it and its arrow on every frame for half a second.
 *
 * @param page - The page that has the release notes open, with the release closed.
 * @returns The samples, and the widest gap between two of their frames.
 */
async function readOpeningFold(page: Page): Promise<FoldReading> {
  return page.evaluate(async () => {
    const release = document.querySelector('#rn-3-1')
    const below = document.querySelector('#rn-3-0')
    const arrow = release?.querySelector('.rn-fold')
    const summary = release?.querySelector('summary')
    const samples: {
      milliseconds: number
      height: number
      below: number
      arrow: string
    }[] = []
    // A page without the release has nothing to open
    if (
      !(release instanceof HTMLElement) ||
      !(summary instanceof HTMLElement) ||
      below === null ||
      arrow === null ||
      arrow === undefined
    ) {
      return { samples, widestGapMs: 0 }
    }
    const start = performance.now()
    summary.click()
    await new Promise<void>((resolve) => {
      const read = (now: number): void => {
        samples.push({
          milliseconds: now - start,
          height: release.getBoundingClientRect().height,
          below: below.getBoundingClientRect().top,
          arrow: getComputedStyle(arrow).rotate,
        })
        // Frames are read for half a second after the press
        if (now - start < 500) {
          requestAnimationFrame(read)
        } else {
          resolve()
        }
      }
      requestAnimationFrame(read)
    })
    const gaps = samples
      .slice(1)
      .map(
        (sample, index) =>
          sample.milliseconds - (samples[index]?.milliseconds ?? 0),
      )
    return { samples, widestGapMs: Math.max(0, ...gaps) }
  })
}

// FB6: an older release folds as a transition, over the time its arrow turns
test('an older release opens over 200 ms: its height rises through more than two frames, the rows below move with it and the arrow turns over the same time', async ({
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

  // Act
  // The fold's own transition is not on the list of the page's animations in any of the three engines, so it cannot be held
  // and read on its timeline: it is read on the frames the machine draws, and a reading in which the machine itself stalled
  // (a gap of more than 50 ms between two frames) says nothing of the page, and is made again with the release closed
  let reading = await readOpeningFold(page)
  // Another reading, with the release closed again, for as long as the last one has a stall in it
  for (
    let attempt = 1;
    attempt < FOLD_READINGS && reading.widestGapMs > MOST_STALL_MS;
    attempt += 1
  ) {
    await page.evaluate(() => {
      document.querySelector('#rn-3-1')?.removeAttribute('open')
    })
    await page.waitForTimeout(500)
    reading = await readOpeningFold(page)
  }
  const frames = reading.samples

  // Assert
  const first = frames[0]
  const last = frames.at(-1)
  const between = frames.filter(
    (frame) =>
      first !== undefined &&
      last !== undefined &&
      frame.height > first.height + 4 &&
      frame.height < last.height - 4,
  )
  expect(first?.height).toBeLessThan(80)
  expect(last?.height).toBeGreaterThan(150)
  expect(between.length).toBeGreaterThanOrEqual(3)
  expect(
    new Set(between.map((frame) => Math.round(frame.below))).size,
  ).toBeGreaterThanOrEqual(3)
  expect(last?.arrow).toBe('90deg')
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
