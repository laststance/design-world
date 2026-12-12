import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

/** The pages with a section track: the three exhibitions and the eight systems. */
const PAGES_WITH_A_TRACK = [
  '/exhibitions/easing-twelve-curves',
  '/exhibitions/five-ways-to-wait',
  '/exhibitions/liquid-glass-layer-by-layer',
  '/systems/airbnb',
  '/systems/apple-hig',
  '/systems/astryx',
  '/systems/atlassian-design-system',
  '/systems/bootstrap',
  '/systems/liquid-glass',
  '/systems/material-design',
  '/systems/primer',
] as const

/** The widths the track is read at: two phones, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/** The widest window that is a phone's, a touch screen: the track stands there as a finger meets it. */
const WIDEST_PHONE_PX = 390

/**
 * Opens a page in a window of a width: a touch screen at a phone's width, a desktop window otherwise.
 *
 * @param browser - The project's browser.
 * @param width - The window's width.
 * @returns A page in a new context, which the caller closes with its context.
 */
async function pageAt(browser: Browser, width: number): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    hasTouch: width <= WIDEST_PHONE_PX,
  })
  return context.newPage()
}

/** What a track shows at rest at its end: whether it holds more, its end fade and where each pill's words stand. */
interface TrackAtRest {
  /** Whether pills lie past the track's end. */
  readonly holdsMore: boolean
  /** The end fade's gradient, as the browser computes it. */
  readonly endFade: string
  /** The end fade's width, in px. */
  readonly fadeWidth: number
  /** The end fade's opacity: 1 where it is drawn, 0 where the track holds nothing past its end. */
  readonly fadeOpacity: number
  /** Each pill's words: how far their start and their end stand in from the track's inner end, in px (past it, below 0). */
  readonly words: readonly {
    readonly text: string
    readonly start: number
    readonly end: number
  }[]
}

/**
 * Reads a page's track at rest, once its fades follow its scroll and its type is loaded.
 *
 * @param page - The page, with a track on it.
 * @returns The track at rest.
 */
async function trackAtRest(page: Page): Promise<TrackAtRest> {
  const track = page.locator('.section-track')
  // The end fade's opacity follows the track's scroll timeline once the track is laid out
  await expect
    .poll(async () =>
      track.evaluate((element) => {
        const holdsMore = element.scrollWidth > element.clientWidth + 1
        return (
          getComputedStyle(element, '::after').opacity ===
          (holdsMore ? '1' : '0')
        )
      }),
    )
    .toBe(true)
  return track.evaluate(async (element) => {
    await document.fonts.ready
    const innerEnd =
      element.getBoundingClientRect().left +
      element.clientLeft +
      element.clientWidth
    const fade = getComputedStyle(element, '::after')
    return {
      holdsMore: element.scrollWidth > element.clientWidth + 1,
      endFade: fade.backgroundImage,
      fadeWidth: Number.parseFloat(fade.width),
      fadeOpacity: Number(fade.opacity),
      words: [...element.querySelectorAll('a.pill')].map((pill) => {
        const range = document.createRange()
        range.selectNodeContents(pill)
        const box = range.getBoundingClientRect()
        return {
          text: pill.textContent.trim(),
          start: innerEnd - box.left,
          end: innerEnd - box.right,
        }
      }),
    }
  })
}

/**
 * The pages whose track holds pills past its end at rest at each width, at the least, so that no width's read is of
 * fades alone where a track holds more: a phone's track on every page, the tablet's on the two exhibitions whose
 * sections' names are longest, the laptop's on none (measured in all five projects, 2026-12-12).
 */
const TRACKS_THAT_HOLD_MORE_AT: Readonly<
  Record<(typeof WIDTHS)[number], readonly string[]>
> = {
  342: PAGES_WITH_A_TRACK,
  390: PAGES_WITH_A_TRACK,
  768: [
    '/exhibitions/easing-twelve-curves',
    '/exhibitions/liquid-glass-layer-by-layer',
  ],
  1280: [],
}

// One test for each width: the eleven pages at all four widths in one test loaded 44 pages, and on the runner's iPhone
// (WebKit at a pixel ratio of 3, some 0.7s a page) the test ran out of its 30s at the 43rd (#870)
for (const width of WIDTHS) {
  // protects=a section track that holds pills past its end says so at rest with a pill its end cuts through its words, so
  // a reader of a phone knows the page has more sections (#811: at 390px Five ways to wait showed two pills and an empty
  // band, the third pill's words starting in the fade's solid 24px; #844: at 342px it ended on a whole pill, "What each
  // one promises", and no letter of the four after it); fails_when=the fade gets a solid part again, or the track's end
  // falls between two pills' words, so that every pill in view is whole; no_claim=how the fade follows a scroll, which
  // tests/site/frame-fit.spec.ts reads
  test(`at rest at ${String(width)}px the end of every section track that holds more cuts a pill through its words, a fifth of the fade of them or more in view (#844)`, async ({
    browser,
  }) => {
    // Arrange
    const faults: string[] = []
    const tracksThatHoldMore: string[] = []
    const page = await pageAt(browser, width)

    // Act
    // Each page with a track
    for (const address of PAGES_WITH_A_TRACK) {
      await page.goto(address)
      const track = await trackAtRest(page)
      // A fade of the capsule's own ground shows only through letters: a solid part would hide a pill's words whole
      if (
        /\d(?:px|%)/u.test(track.endFade) ||
        !track.endFade.startsWith('linear-gradient(to left,')
      ) {
        faults.push(
          `${address}: the end fade ${track.endFade} has a solid part`,
        )
      }
      // Only a track that holds pills past its end draws its end fade
      if (!track.holdsMore) {
        continue
      }
      tracksThatHoldMore.push(address)
      // A pill the end cuts: its words start a fifth of the fade or more inside the end, where the fade covers them by
      // four fifths at most, and run on past it
      const cut = track.words.filter(
        ({ start, end }) => start >= 0.2 * track.fadeWidth && end < 0,
      )
      // A track that holds more and ends on whole pills looks as if it ended
      if (track.fadeOpacity !== 1 || track.fadeWidth < 64 || cut.length === 0) {
        faults.push(
          `${address}: fade ${track.fadeWidth}px at ${track.fadeOpacity}, no pill cut by the end (${JSON.stringify(track.words)})`,
        )
      }
    }
    await page.context().close()

    // Assert
    expect(tracksThatHoldMore).toEqual(
      expect.arrayContaining([...TRACKS_THAT_HOLD_MORE_AT[width]]),
    )
    expect(faults).toEqual([])
  })
}

// protects=a phone of any width shows that Five ways to wait has more sections (#844: at 342px the track's end fell
// between two pills' words, and every width from 320 to 389px is some phone's); fails_when=the track's pills keep one
// padding whatever the window, or its script does not fit them again when the window changes size;
// no_claim=the other pages with a track, which the test above reads at 342 and 390px
test('at every width from 320 to 389px the end of the section track of Five ways to wait cuts a pill through its words, as the window changes size (#844)', async ({
  browser,
}) => {
  // Arrange
  const page = await pageAt(browser, 389)
  await page.goto('/exhibitions/five-ways-to-wait')
  const uncut: string[] = []

  // Act
  // Each width a phone has, narrowest first, in one page whose window changes size
  for (let width = 320; width <= 389; width += 1) {
    await page.setViewportSize({ width, height: 844 })
    const words = await page
      .locator('.section-track')
      .evaluate(async (element) => {
        // The track's script fits it in the frame after the window changes size: two frames later it stands
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        )
        const innerEnd =
          element.getBoundingClientRect().left +
          element.clientLeft +
          element.clientWidth
        return [...element.querySelectorAll('a.pill')].map((pill) => {
          const range = document.createRange()
          range.selectNodeContents(pill)
          const box = range.getBoundingClientRect()
          return { start: innerEnd - box.left, end: innerEnd - box.right }
        })
      })
    // The fade is 64px: a fifth of it is 12.8px
    if (!words.some(({ start, end }) => start >= 12.8 && end < 0)) {
      uncut.push(`${String(width)}px: ${JSON.stringify(words)}`)
    }
  }
  await page.context().close()

  // Assert
  expect(uncut).toEqual([])
})
