import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/** The pages that draw a section track at every width: the three exhibitions and the eight systems. */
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

/** The decision pages: their contents stand as a section track below 64rem, and as a column from it. */
const DECISION_ADDRESSES = [
  '/decisions/contents-beside-or-sections-folded',
  '/decisions/drawer-over-or-beside',
  '/decisions/skeleton-or-spinner',
] as const

/** A phone's width, pressed by a finger; a tablet's and a laptop's, pressed by a mouse. */
const PRESSES = [
  { width: 390, by: 'finger' },
  { width: 768, by: 'mouse' },
  { width: 1024, by: 'mouse' },
] as const

/** The widest window at which a decision page draws its contents as a track. */
const WIDEST_DECISION_TRACK_PX = 1023

/**
 * Opens a page in a window of a width, a touch screen for a finger.
 *
 * @param browser - The project's browser.
 * @param width - The window's width.
 * @param by - What presses: a finger on a touch screen, or a mouse.
 * @returns A page in a new context, which the test closes when it ends.
 */
async function pageAt(
  browser: Browser,
  width: number,
  by: 'finger' | 'mouse',
): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    hasTouch: by === 'finger',
  })
  return context.newPage()
}

/** The pill nearest the track's end that shows enough of itself to aim at, and where a press aims. */
interface AimedPill {
  readonly href: string
  readonly x: number
  readonly y: number
}

/**
 * Brings the page's section track into the window and aims at the last pill of which 24px or more show inside the
 * track: on a track that holds more than it shows, the pill under its end fade, cut by its edge. It also notes the
 * track's scroll at the press's `pointerdown` and at its `click`, which {@link rowMovesOfThePress} reads.
 *
 * @param page - The page, with a track on it.
 * @returns The pill and the middle of its part in view.
 */
async function aimAtThePillByTheEnd(page: Page): Promise<AimedPill> {
  const track = page.locator('.section-track').first()
  await track.evaluate((element) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
  return track.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const innerLeft = box.left + element.clientLeft
    const innerRight = innerLeft + element.clientWidth
    const inView = [...element.querySelectorAll('a.pill')]
      .map((pill) => {
        const pillBox = pill.getBoundingClientRect()
        const left = Math.max(pillBox.left, innerLeft)
        const right = Math.min(pillBox.right, innerRight)
        return {
          href: pill.getAttribute('href') ?? '',
          x: (left + right) / 2,
          y: pillBox.top + pillBox.height / 2,
          shown: right - left,
        }
      })
      .filter(({ shown }) => shown >= 24)
    const moves: number[] = []
    // The track's scroll where the press begins and where its click lands
    for (const type of ['pointerdown', 'click']) {
      document.addEventListener(
        type,
        () => {
          moves.push(element.scrollLeft)
          document.documentElement.dataset.trackScrolls = moves.join(' ')
        },
        { capture: true },
      )
    }
    const last = inView.at(-1)
    return { href: last?.href ?? '', x: last?.x ?? 0, y: last?.y ?? 0 }
  })
}

/**
 * Reads the track's scroll at the press's `pointerdown` and at its `click`.
 *
 * @param page - The page, pressed once since {@link aimAtThePillByTheEnd}.
 * @returns The two scroll positions, in px.
 */
async function rowMovesOfThePress(page: Page): Promise<number[]> {
  const scrolls =
    (await page.locator('html').getAttribute('data-track-scrolls')) ?? ''
  return scrolls.split(' ').map(Number)
}

/**
 * Says whether the part that a link leads to stands in the window: its heading between the window's top and its foot
 * (a short last part stands lower than the top half, where the page ends).
 *
 * @param page - The page.
 * @param href - The link's fragment, `#id`.
 * @returns Whether the part's heading stands in the window.
 */
async function isThePartInView(page: Page, href: string): Promise<boolean> {
  return page.evaluate((id) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top ?? -1
    return top >= 0 && top < innerHeight
  }, href.slice(1))
}

// Each window and each page is a test of its own: a decision page draws its track below 64rem only
for (const { width, by } of PRESSES) {
  const addresses = [
    ...DECISION_ADDRESSES.filter(() => width <= WIDEST_DECISION_TRACK_PX),
    ...PAGES_WITH_A_TRACK,
  ]
  // Each page that draws a track at this width
  for (const address of addresses) {
    // protects=a press on a pill of a section track goes to that pill's part wherever on the pill it lands (#989, the
    // reviews' v1-wd-400: at 390px in Chromium and Firefox a tap on "Sections folded" at x 318 gave its click to the list,
    // and the page stayed where it was); fails_when=the pill's focus at the press slides the track before the press ends,
    // and the click lands on the next pill or the list; no_claim=the keyboard's focus, which frame-fit.spec.ts brings
    // clear of the fades
    test(`a ${by}'s press on the pill under the end fade of the section track goes to its part, and the track holds still until the click: ${address} at ${String(width)}px (#989)`, async ({
      browser,
    }) => {
      const page = await pageAt(browser, width, by)
      // The page's context closes with the test, passed or failed
      try {
        // Arrange
        await page.goto(address)
        await page.evaluate(async () => document.fonts.ready)
        await waitForArrivalToEnd(page)
        const pill = await aimAtThePillByTheEnd(page)

        // Act
        // A finger taps on a touch screen; a mouse clicks
        await (by === 'finger'
          ? page.touchscreen.tap(pill.x, pill.y)
          : page.mouse.click(pill.x, pill.y))
        await expect.poll(() => new URL(page.url()).hash).toBe(pill.href)
        await expect
          .poll(async () => isThePartInView(page, pill.href))
          .toBe(true)
        const [atThePointerDown, atTheClick] = await rowMovesOfThePress(page)

        // Assert
        expect(atTheClick).toBe(atThePointerDown)
      } finally {
        await page.context().close()
      }
    })
  }
}
