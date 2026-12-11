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

// protects=a section track that holds pills past its end says so at rest with letters seen through its end fade, so a
// reader of a phone knows the page has more sections (#811: at 390px Five ways to wait showed two pills and an empty band,
// the third pill's words starting in the fade's solid 24px, in three engines); fails_when=the fade gets a solid part
// again, or is so narrow that the 34px between two pills' words can fall where no letter is half seen;
// no_claim=how the fade follows a scroll, which tests/site/frame-fit.spec.ts reads
test('at rest every section track that holds more shows letters through its end fade, half seen and never hidden whole, at 342, 390, 768 and 1280px', async ({
  browser,
}) => {
  // Arrange
  const faults: string[] = []
  const tracksThatHoldMore: string[] = []

  // Act
  for (const width of WIDTHS) {
    const page = await pageAt(browser, width)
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
          `${address} at ${width}px: the end fade ${track.endFade} has a solid part`,
        )
      }
      // Only a track that holds pills past its end draws its end fade
      if (!track.holdsMore) {
        continue
      }
      tracksThatHoldMore.push(`${address} at ${width}px`)
      // Between a fifth and four fifths of the way in from the end, the fade covers its letters by that share
      const halfSeen = track.words.filter(
        ({ start, end }) =>
          start > 0.2 * track.fadeWidth && end < 0.8 * track.fadeWidth,
      )
      // A track that holds more and shows no letter half seen under its fade looks as if it ended
      if (
        track.fadeOpacity !== 1 ||
        track.fadeWidth < 64 ||
        halfSeen.length === 0
      ) {
        faults.push(
          `${address} at ${width}px: fade ${track.fadeWidth}px at ${track.fadeOpacity}, no letters half seen (${JSON.stringify(track.words)})`,
        )
      }
    }
    await page.context().close()
  }

  // Assert
  // The phones' tracks hold more on every page, the tablet's on two exhibitions
  expect(tracksThatHoldMore).toContain(
    '/exhibitions/five-ways-to-wait at 390px',
  )
  expect(tracksThatHoldMore.length).toBeGreaterThanOrEqual(22)
  expect(faults).toEqual([])
})
